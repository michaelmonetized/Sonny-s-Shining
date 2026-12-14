import { createCanvas, loadImage } from "@napi-rs/canvas";
import { describe, expect, test } from "bun:test";
import { join } from "path";
import { BTN, EMPTY_INPUT, type InputFrame } from "../core/input";
import { FixedLoop } from "../core/loop";
import { getBoss } from "../data/bosses";
import { PLAYER_BOSS as PB, PLAYER_ROOM as P } from "../data/difficulty";
import { getLevel } from "../data/levels";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { createBoss, INTRO_FRAMES, stepBoss } from "../logic/boss";
import { facingFor, SIDE_RATIO, SIDE_RATIO_EXIT } from "../logic/facing";
import { createGame, startBoss, startRoom, stepGame } from "../logic/game";
import { createLabyrinth, stepLabyrinth } from "../logic/labyrinth";
import { createRoom, stepRoom } from "../logic/room";
import { createScore } from "../logic/score";
import { clipDuration, evaluateClip } from "../render/anim";
import { CLIPS, OVERHAUL_FILES, OVERHAUL_FRAMES, type OverhaulAtlasKey } from "../render/atlasData";
import { drawGame } from "../render/draw";
import { createFx, stepFx, syncFxFromState } from "../render/fx";
import { drawLabyrinth } from "../render/labyrinthView";
import { selectSonnyClip } from "../render/sonnySprite";

const OVERHAUL_DIR = join(import.meta.dir, "../../public/game/overhaul");

function makeInput(opts: { mx?: number; my?: number; held?: number; pressed?: number } = {}): InputFrame {
  return {
    mx: opts.mx ?? 0,
    my: opts.my ?? 0,
    held: opts.held ?? 0,
    pressed: opts.pressed ?? 0,
    released: 0,
  };
}

interface DecodedAtlas {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

async function decodeAtlas(key: "sonny-a" | "sonny-b"): Promise<DecodedAtlas> {
  const img = await loadImage(join(OVERHAUL_DIR, OVERHAUL_FILES[key]));
  const cv = createCanvas(img.width, img.height);
  const ctx = cv.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, img.width, img.height);
  return { data: imgData.data, width: imgData.width, height: imgData.height };
}

interface FramePixelStats {
  opaqueCount: number;
  minY: number;
  maxY: number;
  maxX: number;
  opaqueH: number;
  headCx: number;
  torso25_58Cx: number;
}

function measureFrame(atlas: DecodedAtlas, rect: { x: number; y: number; w: number; h: number }): FramePixelStats {
  let opaqueCount = 0;
  let minY = rect.h;
  let maxY = -1;
  let maxX = -1;
  for (let ly = 0; ly < rect.h; ly++) {
    const gy = rect.y + ly;
    for (let lx = 0; lx < rect.w; lx++) {
      const gx = rect.x + lx;
      if (atlas.data[(gy * atlas.width + gx) * 4 + 3] > 128) {
        opaqueCount++;
        if (ly < minY) minY = ly;
        if (ly > maxY) maxY = ly;
        if (lx > maxX) maxX = lx;
      }
    }
  }
  const spanH = Math.max(1, maxY - minY);
  const headEnd = Math.ceil(minY + spanH * 0.30);
  const t0 = Math.floor(minY + spanH * 0.25);
  const t1 = Math.ceil(minY + spanH * 0.58);
  let headSum = 0;
  let headCnt = 0;
  let torsoSum = 0;
  let torsoCnt = 0;
  for (let ly = minY; ly <= maxY; ly++) {
    const gy = rect.y + ly;
    for (let lx = 0; lx < rect.w; lx++) {
      const gx = rect.x + lx;
      if (atlas.data[(gy * atlas.width + gx) * 4 + 3] > 128) {
        if (ly <= headEnd) {
          headSum += lx;
          headCnt++;
        }
        if (ly >= t0 && ly <= t1) {
          torsoSum += lx;
          torsoCnt++;
        }
      }
    }
  }
  return {
    opaqueCount,
    minY,
    maxY,
    maxX,
    opaqueH: maxY - minY + 1,
    headCx: headCnt > 0 ? headSum / headCnt : rect.w / 2,
    torso25_58Cx: torsoCnt > 0 ? Math.round(torsoSum / torsoCnt) : Math.round(rect.w / 2),
  };
}

describe("Sonny Atlas Integrity, Anchor Consistency & Locomotion Purity", () => {
  test("every Sonny clip frame exists, is non-empty on disk WebP, has planted sole baseline & stable head/height anchors", async () => {
    const atlases = {
      "sonny-a": await decodeAtlas("sonny-a"),
      "sonny-b": await decodeAtlas("sonny-b"),
    };
    const sonnyClips = Object.entries(CLIPS).filter(([id]) => id.startsWith("sonny_"));
    expect(sonnyClips.length).toBeGreaterThanOrEqual(20);

    const statsCache = new Map<string, FramePixelStats>();
    const getStats = (atlasKey: "sonny-a" | "sonny-b", frameId: string) => {
      const k = `${atlasKey}:${frameId}`;
      let st = statsCache.get(k);
      if (!st) {
        const rect = OVERHAUL_FRAMES[atlasKey][frameId];
        expect(rect, `missing frame ${frameId} in ${atlasKey}`).toBeDefined();
        st = measureFrame(atlases[atlasKey], rect);
        statsCache.set(k, st);
      }
      return st;
    };

    // 1. Every Sonny clip frame exists, has real opaque pixels, and sits on its exact sole baseline
    for (const [clipId, clip] of sonnyClips) {
      const atlasKey = clip.atlas as "sonny-a" | "sonny-b";
      expect(atlasKey === "sonny-a" || atlasKey === "sonny-b").toBe(true);
      for (const fid of clip.frames) {
        const rect = OVERHAUL_FRAMES[atlasKey][fid];
        expect(rect, `${clipId} references missing frame ${fid}`).toBeDefined();
        const st = getStats(atlasKey, fid);
        expect(st.opaqueCount, `${clipId}/${fid} is empty`).toBeGreaterThan(100);
        expect(Math.abs(st.maxY - rect.pivotY), `${clipId}/${fid} sole baseline drift`).toBeLessThanOrEqual(2);
      }
    }

    // 2. Scoped torsoSole sync (all sonny-a frames + 7 upright locomotion sonny-b frames) <= 1px
    const torsoSonnyB = [
      "sonny_idle_side_0",
      "sonny_idle_back_0",
      "sonny_idle_back_1",
      "sonny_dash_0",
      "sonny_dash_3",
      "sonny_jump_rise",
      "sonny_jump_apex",
    ];
    for (const fid of Object.keys(OVERHAUL_FRAMES["sonny-a"])) {
      const rect = OVERHAUL_FRAMES["sonny-a"][fid];
      const st = getStats("sonny-a", fid);
      expect(Math.abs(rect.pivotX - st.torso25_58Cx), `sonny-a/${fid} torsoSole sync`).toBeLessThanOrEqual(1);
    }
    for (const fid of torsoSonnyB) {
      const rect = OVERHAUL_FRAMES["sonny-b"][fid];
      const st = getStats("sonny-b", fid);
      expect(Math.abs(rect.pivotX - st.torso25_58Cx), `sonny-b/${fid} torsoSole sync`).toBeLessThanOrEqual(1);
    }
    // Non-locomotion sonny-b combat/KO frames keep their original non-regressed anchors
    expect(OVERHAUL_FRAMES["sonny-b"].sonny_ko.pivotX).toBe(186);
    expect(OVERHAUL_FRAMES["sonny-b"].sonny_shoot_side.pivotX).toBe(122);
    expect(OVERHAUL_FRAMES["sonny-b"].sonny_heavy_3.pivotX).toBe(95);

    // 3. Independent pixel checks on locomotion clips (head centroid spread & silhouette height spread)
    const checkClipSpread = (clipId: string, maxHeadSpread: number, maxHeightSpread?: number) => {
      const clip = CLIPS[clipId];
      const atlasKey = clip.atlas as "sonny-a" | "sonny-b";
      const uniq = [...new Set(clip.frames)];
      const headOffsets = uniq.map((fid) => getStats(atlasKey, fid).headCx - OVERHAUL_FRAMES[atlasKey][fid].pivotX);
      const heights = uniq.map((fid) => getStats(atlasKey, fid).opaqueH);
      const headSpread = Math.max(...headOffsets) - Math.min(...headOffsets);
      expect(headSpread, `${clipId} head horizontal spread ${headSpread.toFixed(1)}px`).toBeLessThanOrEqual(maxHeadSpread);
      if (maxHeightSpread !== undefined) {
        const heightSpread = Math.max(...heights) - Math.min(...heights);
        expect(heightSpread, `${clipId} height spread ${heightSpread}px`).toBeLessThanOrEqual(maxHeightSpread);
      }
    };

    checkClipSpread("sonny_run_side", 8, 10);
    checkClipSpread("sonny_walk_back", 8, 10);
    checkClipSpread("sonny_idle_front", 8);
    checkClipSpread("sonny_walk_front", 20, 10);

    // 4. Dash smear leading-edge alignment (zero 89px oscillation between sonny_dash_1 and sonny_dash_2!)
    const d1 = OVERHAUL_FRAMES["sonny-b"].sonny_dash_1;
    const d2 = OVERHAUL_FRAMES["sonny-b"].sonny_dash_2;
    const d1St = getStats("sonny-b", "sonny_dash_1");
    const d2St = getStats("sonny-b", "sonny_dash_2");
    const nose1 = d1St.maxX - d1.pivotX;
    const nose2 = d2St.maxX - d2.pivotX;
    expect(Math.abs(nose1 - nose2), `dash_1 vs dash_2 nose alignment drift (${nose1} vs ${nose2})`).toBeLessThanOrEqual(2);
    expect(Math.abs(d1.pivotX - (d1St.maxX - 195))).toBeLessThanOrEqual(1);
    expect(Math.abs(d2.pivotX - (d2St.maxX - 195))).toBeLessThanOrEqual(1);
  });

  test("locomotion clips contain ONLY frames belonging to that locomotion action and enforce allowMirror", () => {
    // Idles: strictly sonny_idle_* (zero dash, punch, hurt, walk, run, land frames!)
    for (const id of ["sonny_idle_front", "sonny_idle_side", "sonny_idle_back"]) {
      const clip = CLIPS[id];
      expect(clip.frames.length).toBeGreaterThan(0);
      for (const f of clip.frames) {
        expect(f.startsWith("sonny_idle_"), `${id} contains foreign frame ${f}`).toBe(true);
      }
    }
    expect(CLIPS.sonny_idle_side.frames).toEqual(["sonny_idle_side_0"]);
    expect(CLIPS.sonny_idle_back.frames).toEqual(["sonny_idle_back_0"]);

    // Front walk: strictly upright sonny_walk_front_* (forbids opposite-facing crouched sonny_walk_front_1)
    expect(CLIPS.sonny_walk_front.frames.every((f) => f.startsWith("sonny_walk_front_"))).toBe(true);
    expect(CLIPS.sonny_walk_front.frames).not.toContain("sonny_walk_front_1");
    expect(clipDuration(CLIPS.sonny_walk_front)).toBe(16);

    // Back walk: strictly pure rear sonny_walk_back_0..2 (forbids 3/4 right turnaround sonny_walk_back_3)
    expect(CLIPS.sonny_walk_back.frames.every((f) => f.startsWith("sonny_walk_back_"))).toBe(true);
    expect(CLIPS.sonny_walk_back.frames).not.toContain("sonny_walk_back_3");
    expect(clipDuration(CLIPS.sonny_walk_back)).toBe(16);

    // Side run: strictly clean stride sonny_run_* (forbids broken squat sonny_run_1 and limp-arms sonny_run_5)
    expect(CLIPS.sonny_run_side.frames.length).toBe(8);
    expect(CLIPS.sonny_run_side.hold).toBe(2);
    expect(clipDuration(CLIPS.sonny_run_side)).toBe(16);
    expect(CLIPS.sonny_run_side.frames.every((f) => f.startsWith("sonny_run_"))).toBe(true);
    expect(CLIPS.sonny_run_side.frames).not.toContain("sonny_run_1");
    expect(CLIPS.sonny_run_side.frames).not.toContain("sonny_run_5");

    // Dash: strictly sonny_dash_* (forbids front-facing jump squat sonny_land)
    expect(CLIPS.sonny_dodge_side.frames.every((f) => f.startsWith("sonny_dash_"))).toBe(true);
    expect(CLIPS.sonny_dodge_side.frames).not.toContain("sonny_land");
    expect(clipDuration(CLIPS.sonny_dodge_side)).toBe(18);
    expect(evaluateClip(CLIPS.sonny_dodge_side, 2).event).toBe("dust");

    // Boss land: keeps smooth 6f rise, dust@0, allowMirror=true, never angry sonny_crouch_side
    expect(clipDuration(CLIPS.sonny_land)).toBe(6);
    expect(evaluateClip(CLIPS.sonny_land, 0).event).toBe("dust");
    expect(CLIPS.sonny_land.frames).not.toContain("sonny_crouch_side");
    expect(CLIPS.sonny_land.allowMirror).toBe(true);

    // Mirror guard invariants
    expect(CLIPS.sonny_idle_front.allowMirror).toBe(false);
    expect(CLIPS.sonny_walk_front.allowMirror).toBe(false);
    expect(CLIPS.sonny_walk_back.allowMirror).toBe(false);
    expect(CLIPS.sonny_idle_back.allowMirror).toBe(false);
    expect(CLIPS.sonny_idle_side.allowMirror).toBe(true);
    expect(CLIPS.sonny_run_side.allowMirror).toBe(true);
    expect(CLIPS.sonny_dodge_side.allowMirror).toBe(true);
  });
});

describe("Sonny Locomotion Anti-Flapping, Cadence & View Wiring", () => {
  test("Room horizontal/vertical reversals, dodge-end, and hurt-end never flash idle for 1 frame", () => {
    const level = getLevel("charlie");
    const room = createRoom(level);
    const ctx = { level, rng: { rng: 1935 }, score: createScore(), events: [] };
    room.player.x = 1200;
    room.player.y = 2050;
    room.enemies = [];

    // Horizontal Left -> Right reversal
    for (let i = 0; i < 15; i++) stepRoom(ctx, room, makeInput({ mx: -1, held: BTN.LEFT }));
    expect(room.player.state).toBe("walk");
    for (let i = 0; i < 20; i++) {
      stepRoom(ctx, room, makeInput({ mx: 1, held: BTN.RIGHT }));
      expect(room.player.state, `Room L->R reversal tick ${i} flashed idle`).toBe("walk");
    }

    // Vertical Up -> Down reversal
    for (let i = 0; i < 15; i++) stepRoom(ctx, room, makeInput({ my: -1, held: BTN.UP }));
    for (let i = 0; i < 20; i++) {
      stepRoom(ctx, room, makeInput({ my: 1, held: BTN.DOWN }));
      expect(room.player.state, `Room U->D reversal tick ${i} flashed idle`).toBe("walk");
    }

    // Dodge-start updates facing immediately; dodge-end while sliding/moving never flashes idle
    room.player.facing = "front";
    room.player.dodgeCool = 0;
    stepRoom(ctx, room, makeInput({ mx: -1, held: BTN.LEFT | BTN.DODGE, pressed: BTN.DODGE }));
    expect(room.player.state as string).toBe("dodge");
    expect(room.player.facing as string).toBe("left");
    const postDodgeTicks: number[] = [];
    for (let i = 0; i < P.dodgeFrames + 12; i++) {
      stepRoom(ctx, room, makeInput({ mx: -1, held: BTN.LEFT }));
      expect(room.player.state, `Room post-dodge tick ${i} flashed idle`).not.toBe("idle");
      if (room.player.state === "walk") {
        postDodgeTicks.push(selectSonnyClip({ view: "side", dir: -1, action: "walk", sf: room.player.sf, walkT: room.player.walkT, animTick: i, height: 210, stridePxPerTick: P.speed }).tick);
      }
    }
    // Verify post-dodge walkT clamp: strideTick never advances by > 1 in a single 60 Hz frame!
    for (let i = 1; i < postDodgeTicks.length; i++) {
      expect(postDodgeTicks[i] - postDodgeTicks[i - 1], `Room post-dodge strideTick jumped > 1`).toBeLessThanOrEqual(1);
    }

    // Hurt-end while holding move never flashes idle
    room.player.state = "hurt";
    room.player.sf = 0;
    room.player.vx = -6;
    for (let i = 0; i < 20; i++) {
      stepRoom(ctx, room, makeInput({ mx: 1, held: BTN.RIGHT }));
      if (i >= 16) expect(room.player.state as string, `Room hurt-end tick ${i}`).toBe("walk");
    }
  });

  test("Boss reversals, dodge-end/hurt-end/jump-land crouch & walk, stride cadence >= 2f/cel, and landSquash 0..5", () => {
    const def = getBoss("bertie");
    const s = createBoss(def);
    const ctx = { def, rng: { rng: 1935 }, score: createScore(), events: [] };
    for (let i = 0; i < INTRO_FRAMES + 2; i++) stepBoss(ctx, s, EMPTY_INPUT);
    expect(s.phase).toBe("fight");

    // Move right -> reverse left -> reverse right: zero 1-frame idle flashes and >= 2 frames per cel!
    s.player.x = 700;
    const bossFrames: string[] = [];
    for (let i = 0; i < 20; i++) stepBoss(ctx, s, makeInput({ mx: -1, held: BTN.LEFT }));
    for (let i = 0; i < 24; i++) {
      stepBoss(ctx, s, makeInput({ mx: 1, held: BTN.RIGHT }));
      expect(s.player.state, `Boss L->R reversal tick ${i} flashed idle`).toBe("walk");
      const sel = selectSonnyClip({
        view: "side",
        dir: 1,
        action: "walk",
        sf: s.player.sf,
        walkT: s.player.walkT,
        animTick: i,
        height: 248,
        stridePxPerTick: PB.speed,
      });
      bossFrames.push(evaluateClip(CLIPS[sel.clipId], sel.tick).frameId);
    }
    // Check runs inside full-speed tail (indices 6..23): every interior cel run has length >= 2 (zero 1-frame flashes!)
    const fullSpeed = bossFrames.slice(6);
    let runStart = 0;
    for (let i = 1; i <= fullSpeed.length; i++) {
      if (i === fullSpeed.length || fullSpeed[i] !== fullSpeed[runStart]) {
        const isInterior = runStart > 0 && i < fullSpeed.length;
        if (isInterior) {
          expect(i - runStart, `Boss cel ${fullSpeed[runStart]} flashed for only 1 frame`).toBeGreaterThanOrEqual(2);
        }
        runStart = i;
      }
    }

    // Boss dodge -> post-dodge walk: strideTick advances <= 1/tick & zero 1-frame idle flash
    s.player.x = 700;
    s.player.dodgeCool = 0;
    stepBoss(ctx, s, makeInput({ mx: -1, held: BTN.LEFT | BTN.DODGE, pressed: BTN.DODGE }));
    let prevTick = -1;
    for (let i = 0; i < P.dodgeFrames + 12; i++) {
      stepBoss(ctx, s, makeInput({ mx: -1, held: BTN.LEFT }));
      expect(s.player.state).not.toBe("idle");
      if (s.player.state === "walk") {
        const t = selectSonnyClip({
          view: "side",
          dir: -1,
          action: "walk",
          sf: s.player.sf,
          walkT: s.player.walkT,
          animTick: i,
          height: 248,
          stridePxPerTick: PB.speed,
        }).tick;
        if (prevTick >= 0) expect(t - prevTick).toBeLessThanOrEqual(1);
        prevTick = t;
      }
    }

    // Holding DOWN out of Boss dodge transitions directly to crouch with p.crouching === true
    s.player.dodgeCool = 0;
    stepBoss(ctx, s, makeInput({ mx: -1, held: BTN.LEFT | BTN.DODGE, pressed: BTN.DODGE }));
    for (let i = 0; i < P.dodgeFrames + 1; i++) {
      stepBoss(ctx, s, makeInput({ held: BTN.DOWN }));
    }
    expect(s.player.state).toBe("crouch");
    expect(s.player.crouching).toBe(true);

    // Jump landing + fx.track.landSquash plays ticks 0..5 cleanly (no skipped tick 0!)
    const g = createGame(1935);
    startBoss(g);
    const fx = createFx();
    for (let i = 0; i < INTRO_FRAMES + 4; i++) {
      stepGame(g, EMPTY_INPUT);
      syncFxFromState(fx, g);
      stepFx(fx);
    }
    stepGame(g, makeInput({ pressed: BTN.JUMP, held: BTN.JUMP | BTN.LEFT, mx: -1 }));
    syncFxFromState(fx, g);
    stepFx(fx);
    const landTicks: number[] = [];
    for (let i = 0; i < 60; i++) {
      stepGame(g, makeInput({ held: BTN.LEFT, mx: -1 }));
      syncFxFromState(fx, g);
      stepFx(fx);
      if (fx.track.landSquash > 0 && g.play?.kind === "boss") {
        const bp = g.play.state.player;
        expect(bp.state).toBe("walk");
        const sel = selectSonnyClip({
          view: "side",
          dir: 1,
          action: "walk",
          sf: bp.sf,
          walkT: bp.walkT,
          animTick: fx.track.animTick,
          height: 248,
          landSquash: fx.track.landSquash,
          stridePxPerTick: PB.speed,
        });
        expect(sel.clipId).toBe("sonny_land");
        landTicks.push(sel.tick);
      }
    }
    expect(landTicks).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test("Labyrinth reversals keep s.moving continuous and mirror stays in lockstep", () => {
    const s = createLabyrinth();
    const events: never[] = [];
    for (let i = 0; i < 12; i++) stepLabyrinth(events, s, makeInput({ mx: 1, held: BTN.RIGHT }));
    expect(s.moving).toBe(true);
    for (let i = 0; i < 15; i++) {
      stepLabyrinth(events, s, makeInput({ mx: -1, held: BTN.LEFT }));
      expect(s.moving, `Labyrinth L/R reversal tick ${i} flashed idle`).toBe(true);
    }
    for (let i = 0; i < 12; i++) stepLabyrinth(events, s, makeInput({ my: -1, held: BTN.UP }));
    for (let i = 0; i < 15; i++) {
      stepLabyrinth(events, s, makeInput({ my: 1, held: BTN.DOWN }));
      expect(s.moving, `Labyrinth U/D reversal tick ${i} flashed idle`).toBe(true);
    }
  });

  test("facingFor hysteresis prevents diagonal thumbstick jitter around SIDE_RATIO from flapping", () => {
    expect(SIDE_RATIO_EXIT).toBeLessThan(SIDE_RATIO);
    let f = facingFor(1, 0, "front");
    expect(f).toBe("right");
    // Oscillate angle across SIDE_RATIO (2.4) inside hysteresis band [1.85..2.5] -> stays "right"!
    for (const ratio of [2.5, 2.3, 2.1, 1.9, 2.45, 2.0, 2.35, 1.85]) {
      f = facingFor(ratio, 1, f);
      expect(f).toBe("right");
    }
    // Clearly crossing below SIDE_RATIO_EXIT switches to "front"
    f = facingFor(1.5, 1, f);
    expect(f).toBe("front");
    // Oscillating near 2.1 stays "front" until clearly exceeding SIDE_RATIO (2.4)
    for (const ratio of [1.9, 2.2, 2.35, 2.0]) {
      f = facingFor(ratio, 1, f);
      expect(f).toBe("front");
    }
  });

  test("bossView mirrors Sonny only on unimpeded left walk/dodge and keeps dir=1 on towel/land/crouch/idle", () => {
    const g = createGame(1935);
    startBoss(g);
    const fx = createFx();
    for (let i = 0; i < INTRO_FRAMES + 4; i++) {
      stepGame(g, EMPTY_INPUT);
      syncFxFromState(fx, g);
      stepFx(fx);
    }

    // Minimal spy canvas capturing transform scaleX when sonny-a/sonny-b draws
    const makeSpyCtx = () => {
      const draws: { atlas: string; scaleX: number }[] = [];
      let curScaleX = 1;
      const stack: number[] = [];
      const noop = () => undefined;
      const ctx: Record<string, unknown> = {
        save: () => stack.push(curScaleX),
        restore: () => { curScaleX = stack.pop() ?? 1; },
        scale: (sx: number) => { curScaleX *= sx; },
        translate: noop,
        rotate: noop,
        drawImage: (img: { __atlas?: string }) => {
          if (img?.__atlas === "sonny-a" || img?.__atlas === "sonny-b") {
            draws.push({ atlas: img.__atlas, scaleX: curScaleX });
          }
        },
        fillRect: noop,
        strokeRect: noop,
        beginPath: noop,
        closePath: noop,
        moveTo: noop,
        lineTo: noop,
        arc: noop,
        ellipse: noop,
        roundRect: noop,
        rect: noop,
        clip: noop,
        fill: noop,
        stroke: noop,
        fillText: noop,
        strokeText: noop,
        quadraticCurveTo: noop,
        bezierCurveTo: noop,
        setLineDash: noop,
        createLinearGradient: () => ({ addColorStop: noop }),
        createRadialGradient: () => ({ addColorStop: noop }),
        measureText: () => ({ width: 20 }),
        globalAlpha: 1,
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        font: "",
        textAlign: "left",
        textBaseline: "alphabetic",
        lineJoin: "miter",
        lineCap: "butt",
        globalCompositeOperation: "source-over",
      };
      return { ctx: ctx as never, draws };
    };

    const fakeOverhaul = {
      "sonny-a": { __atlas: "sonny-a", width: 1936, height: 856 },
      "sonny-b": { __atlas: "sonny-b", width: 2032, height: 1152 },
    } as unknown as OverhaulImages;
    const fonts = { display: "serif", hand: "sans-serif" };

    if (g.play?.kind !== "boss") throw new Error("expected boss");
    const bp = g.play.state.player;

    // 1. Unimpeded walk left -> mirrored (scaleX < 0)
    bp.state = "walk";
    bp.vx = -7.5;
    bp.crouching = false;
    g.play.state.towel.phase = "idle";
    fx.track.landSquash = 0;
    let spy = makeSpyCtx();
    drawGame(spy.ctx, g, {}, fx, fonts, 100, new Set(), fakeOverhaul);
    expect(spy.draws.length).toBe(1);
    expect(spy.draws[0].scaleX).toBeLessThan(0);

    // 2. Walk left while towel open -> faces boss (scaleX > 0)
    g.play.state.towel.phase = "open";
    spy = makeSpyCtx();
    drawGame(spy.ctx, g, {}, fx, fonts, 100, new Set(), fakeOverhaul);
    expect(spy.draws[0].scaleX).toBeGreaterThan(0);

    // 3. Walk left during landSquash > 0 -> faces boss (scaleX > 0)
    g.play.state.towel.phase = "idle";
    fx.track.landSquash = 4;
    spy = makeSpyCtx();
    drawGame(spy.ctx, g, {}, fx, fonts, 100, new Set(), fakeOverhaul);
    expect(spy.draws[0].scaleX).toBeGreaterThan(0);

    // 4. Labyrinth mirror + Sonny stay in lockstep on drawLabyrinth
    const lab = createLabyrinth();
    lab.moving = true;
    lab.facing = "right";
    lab.walkT = 27;
    spy = makeSpyCtx();
    drawLabyrinth(spy.ctx, g, lab, fonts, 10, fakeOverhaul);
    // 2 mirrors + 1 real Sonny = 3 sonny-a draws
    expect(spy.draws.length).toBe(3);
    expect(spy.draws.every((d) => d.atlas === "sonny-a")).toBe(true);
  });
});

describe("60 Hz vs 120 Hz Refresh-Rate Timing Independence", () => {
  type FrameSample = { clipId: string; frameId: string; mirror: boolean };

  function runSchedule(mode: "room" | "boss", dts: readonly number[], targetSteps: number) {
    const loop = new FixedLoop();
    const g = createGame(1935);
    if (mode === "room") startRoom(g);
    else startBoss(g);
    const fx = createFx();

    if (mode === "boss") {
      for (let i = 0; i < INTRO_FRAMES + 2; i++) {
        stepGame(g, EMPTY_INPUT);
        syncFxFromState(fx, g);
        stepFx(fx);
      }
    } else if (g.play?.kind === "room") {
      g.play.state.enemies = [];
    }

    const sampleNow = (): FrameSample => {
      if (g.play?.kind === "room") {
        const p = g.play.state.player;
        const view = p.facing === "left" || p.facing === "right" ? "side" : p.facing;
        const dir: 1 | -1 = p.facing === "left" ? -1 : 1;
        const act = p.state === "dodge" ? "dodge" : p.state === "walk" ? "walk" : "idle";
        const sel = selectSonnyClip({ view, dir, action: act, sf: p.sf, walkT: p.walkT, animTick: fx.track.animTick, height: 210, stridePxPerTick: P.speed });
        return { clipId: sel.clipId, frameId: evaluateClip(CLIPS[sel.clipId], sel.tick).frameId, mirror: sel.mirror };
      }
      if (g.play?.kind === "boss") {
        const p = g.play.state.player;
        const act = p.state === "dodge" ? "dodge" : p.state === "walk" ? "walk" : "idle";
        const dir: 1 | -1 = (act === "dodge" || (act === "walk" && fx.track.landSquash === 0)) && p.vx < -0.1 ? -1 : 1;
        const sel = selectSonnyClip({ view: "side", dir, action: act, sf: p.sf, walkT: p.walkT, animTick: fx.track.animTick, height: 248, landSquash: fx.track.landSquash, stridePxPerTick: PB.speed });
        return { clipId: sel.clipId, frameId: evaluateClip(CLIPS[sel.clipId], sel.tick).frameId, mirror: sel.mirror };
      }
      throw new Error("unexpected play state");
    };

    const bySimStep: FrameSample[] = [];
    let now = 0;
    loop.tick(now); // prime loop.last = 0
    let rafCount = 0;
    let zeroStepRenders = 0;
    let prevRender: FrameSample | null = null;
    let prevAnimTick = fx.track.animTick;
    let prevShake = { x: fx.shakeX, y: fx.shakeY };

    // Trigger screen shake at step 50 to also verify 120 Hz zero-step render determinism!
    while (bySimStep.length < targetSteps && rafCount < targetSteps * 4) {
      const dt = dts[rafCount % dts.length];
      now += dt;
      rafCount++;
      const steps = loop.tick(now);

      for (let i = 0; i < steps && bySimStep.length < targetSteps; i++) {
        const st = bySimStep.length;
        // Walk right 0..39 -> reverse left 40..79 -> dash at 80 -> stop idle 100..119
        let input: InputFrame = EMPTY_INPUT;
        if (st < 40) input = makeInput({ mx: 1, held: BTN.RIGHT });
        else if (st < 80) input = makeInput({ mx: -1, held: BTN.LEFT });
        else if (st === 80) input = makeInput({ mx: -1, held: BTN.LEFT | BTN.DODGE, pressed: BTN.DODGE });
        else if (st < 100) input = makeInput({ mx: -1, held: BTN.LEFT });

        stepGame(g, input);
        if (st === 50) fx.shake = 10;
        syncFxFromState(fx, g);
        stepFx(fx);
        bySimStep.push(sampleNow());
      }

      const rendered = sampleNow();
      if (steps === 0) {
        zeroStepRenders++;
        // On 0-step 120 Hz intermediate rAF callbacks, zero state mutates and rendered cel & shake match exactly!
        if (prevRender) expect(rendered).toEqual(prevRender);
        expect(fx.track.animTick).toBe(prevAnimTick);
        expect(fx.shakeX).toBe(prevShake.x);
        expect(fx.shakeY).toBe(prevShake.y);
      }
      prevRender = rendered;
      prevAnimTick = fx.track.animTick;
      prevShake = { x: fx.shakeX, y: fx.shakeY };
    }

    return { bySimStep, rafCount, zeroStepRenders };
  }

  test("60 Hz, exact 120 Hz, and jittered ProMotion [8.33, 8.34] 120 Hz produce identical frame sequences in Room and Boss", () => {
    for (const mode of ["room", "boss"] as const) {
      const r60 = runSchedule(mode, [1000 / 60], 120);
      const r120 = runSchedule(mode, [1000 / 120], 120);
      const rProMotion = runSchedule(mode, [8.33, 8.34], 120);

      expect(r60.bySimStep.length).toBe(120);
      expect(r60.rafCount).toBeGreaterThanOrEqual(120);
      expect(r60.rafCount).toBeLessThanOrEqual(121);
      expect(r120.rafCount).toBeGreaterThanOrEqual(240);
      expect(r120.rafCount).toBeLessThanOrEqual(242);
      expect(r120.zeroStepRenders).toBeGreaterThanOrEqual(119);
      expect(rProMotion.zeroStepRenders).toBeGreaterThanOrEqual(119);

      // Exact frame-for-frame equivalence across all 120 sim steps regardless of render callback count!
      expect(r120.bySimStep).toEqual(r60.bySimStep);
      expect(rProMotion.bySimStep).toEqual(r60.bySimStep);
    }
  });

  test("screen shake is deterministic per 60 Hz sim tick and frozen (zero translation) when paused", () => {
    const g = createGame(1935);
    startRoom(g);
    const fx = createFx();
    fx.shake = 12;
    stepFx(fx);
    const sx = fx.shakeX;
    const sy = fx.shakeY;
    expect(Math.abs(sx) + Math.abs(sy)).toBeGreaterThan(0);

    // Calling drawGame repeatedly (like 120 Hz rAF) uses the exact same shakeX/shakeY (zero Math.random per rAF!)
    const translations: [number, number][] = [];
    const makeCtx = () => {
      const noop = () => undefined;
      return {
        save: noop, restore: noop, scale: noop, rotate: noop, drawImage: noop,
        translate: (x: number, y: number) => translations.push([x, y]),
        fillRect: noop, strokeRect: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
        arc: noop, ellipse: noop, roundRect: noop, rect: noop, clip: noop, fill: noop, stroke: noop,
        fillText: noop, strokeText: noop, quadraticCurveTo: noop, bezierCurveTo: noop, setLineDash: noop,
        createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }),
        measureText: () => ({ width: 20 }),
      } as never;
    };
    const fonts = { display: "serif", hand: "sans-serif" };

    drawGame(makeCtx(), g, {}, fx, fonts, 10, new Set());
    const firstShake = translations[0];
    translations.length = 0;
    drawGame(makeCtx(), g, {}, fx, fonts, 10, new Set());
    const secondShake = translations[0];
    expect(firstShake).toEqual([sx, sy]);
    expect(secondShake).toEqual([sx, sy]);

    // When paused, zero shake translation is applied!
    g.paused = true;
    translations.length = 0;
    drawGame(makeCtx(), g, {}, fx, fonts, 10, new Set());
    expect(translations[0]).not.toEqual([sx, sy]);
  });
});

// Keep type reference for OverhaulAtlasKey clean
const _atlasKeyCheck: OverhaulAtlasKey = "sonny-a";
void _atlasKeyCheck;
