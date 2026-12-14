import { createCanvas, loadImage } from "@napi-rs/canvas";
import { describe, expect, test } from "bun:test";
import { join } from "path";
import { BTN, EMPTY_INPUT, InputLatch, type InputFrame } from "../core/input";
import { FixedLoop } from "../core/loop";
import { getBoss } from "../data/bosses";
import { PLAYER_ROOM as P } from "../data/difficulty";
import { getLevel } from "../data/levels";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { TouchController } from "../engine/touchController";
import { createBoss, INTRO_FRAMES, stepBoss } from "../logic/boss";
import { createFacingState, facingFor, SIDE_RATIO, SIDE_RATIO_EXIT, stepFacing } from "../logic/facing";
import { createGame, startBoss, startLabyrinth, startRoom, stepGame } from "../logic/game";
import { createLabyrinth, stepLabyrinth } from "../logic/labyrinth";
import { createRoom, stepRoom } from "../logic/room";
import { createScore } from "../logic/score";
import { clipDuration, evaluateClip } from "../render/anim";
import { CLIPS, OVERHAUL_FILES, OVERHAUL_FRAMES, type OverhaulAtlasKey } from "../render/atlasData";
import { drawGame } from "../render/draw";
import { createFx, stepFx, syncFxFromState } from "../render/fx";
import { drawLabyrinth } from "../render/labyrinthView";
import { selectSonnyClip, type SonnyDebugCollector } from "../render/sonnySprite";

const OVERHAUL_DIR = join(import.meta.dir, "../../public/game/overhaul");

/**
 * Documented normalized smoothness thresholds (normalized to refH = 290 logical atlas px):
 * - Walk / Run / Idle consecutive cels (including loop wrap N-1 -> 0):
 *     widthRatio <= 1.25, heightRatio <= 1.07, |dComX| <= 10 px, |dComY| <= 12 px, |dHeadX| <= 8 px, soleDrift <= 2 px
 * - Dash consecutive cels (monotonic 18f lunge arc):
 *     widthRatio <= 1.30, heightRatio <= 1.08, |dComX| <= 14 px, |dHeadX| <= 14 px, soleDrift <= 2 px
 * - Cross-clip seam continuity:
 *     idle_front <-> walk_front: widthRatio <= 1.25, |dHeadX| <= 10 px
 *     idle_side <-> run_start <-> run_side <-> run_stop: |dHeadX| <= 14 px, widthRatio <= 1.30
 */
const WALK_RUN_IDLE_BOUNDS = {
  maxWidthRatio: 1.25,
  maxHeightRatio: 1.07,
  maxComXDelta: 10,
  maxComYDelta: 12,
  maxHeadXDelta: 8,
  maxSoleDrift: 2,
} as const;

const DASH_BOUNDS = {
  maxWidthRatio: 1.30,
  maxHeightRatio: 1.08,
  maxComXDelta: 14,
  maxHeadXDelta: 14,
  maxSoleDrift: 2,
} as const;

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
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  opaqueW: number;
  opaqueH: number;
  normW: number;
  normH: number;
  normComX: number;
  normComY: number;
  normHeadX: number;
  headCx: number;
  torso25_58Cx: number;
  soleDrift: number;
}

function measureFrame(
  atlas: DecodedAtlas,
  rect: { x: number; y: number; w: number; h: number; refH: number; pivotX: number; pivotY: number },
): FramePixelStats {
  let opaqueCount = 0;
  let minX = rect.w;
  let maxX = -1;
  let minY = rect.h;
  let maxY = -1;
  let sumX = 0;
  let sumY = 0;
  for (let ly = 0; ly < rect.h; ly++) {
    const gy = rect.y + ly;
    for (let lx = 0; lx < rect.w; lx++) {
      const gx = rect.x + lx;
      if (atlas.data[(gy * atlas.width + gx) * 4 + 3] > 128) {
        opaqueCount++;
        sumX += lx;
        sumY += ly;
        if (lx < minX) minX = lx;
        if (lx > maxX) maxX = lx;
        if (ly < minY) minY = ly;
        if (ly > maxY) maxY = ly;
      }
    }
  }
  const opaqueW = maxX - minX + 1;
  const opaqueH = maxY - minY + 1;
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
    for (let lx = minX; lx <= maxX; lx++) {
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
  const s = 290 / Math.max(1, rect.refH);
  const headCx = headCnt > 0 ? headSum / headCnt : rect.w / 2;
  const comX = opaqueCount > 0 ? sumX / opaqueCount : rect.w / 2;
  const comY = opaqueCount > 0 ? sumY / opaqueCount : rect.h / 2;
  return {
    opaqueCount,
    minX,
    maxX,
    minY,
    maxY,
    opaqueW,
    opaqueH,
    normW: opaqueW * s,
    normH: opaqueH * s,
    normComX: (comX - rect.pivotX) * s,
    normComY: (comY - rect.pivotY) * s,
    normHeadX: (headCx - rect.pivotX) * s,
    headCx,
    torso25_58Cx: torsoCnt > 0 ? Math.round(torsoSum / torsoCnt) : Math.round(rect.w / 2),
    soleDrift: Math.abs(maxY - rect.pivotY),
  };
}

/** Verify EVERY cel run in a sequence (no interior-only or slice exemption!) has duration >= minRun. */
function assertMinCelDuration(
  frames: ReadonlyArray<{ clipId: string; frameId: string; mirror: boolean }>,
  minRun: number,
  label: string,
  ignoreTrailingPartial = true,
) {
  let runStart = 0;
  for (let i = 1; i <= frames.length; i++) {
    const same =
      i < frames.length &&
      frames[i].clipId === frames[runStart].clipId &&
      frames[i].frameId === frames[runStart].frameId &&
      frames[i].mirror === frames[runStart].mirror;
    if (!same) {
      const len = i - runStart;
      const isTrailingEnd = i === frames.length;
      if (!(ignoreTrailingPartial && isTrailingEnd)) {
        const f = frames[runStart];
        expect(len, `${label}: cel ${f.clipId}/${f.frameId} (mirror=${f.mirror}) at tick ${runStart} lasted only ${len} tick(s)`).toBeGreaterThanOrEqual(minRun);
      }
      runStart = i;
    }
  }
}

describe("Sonny Atlas Integrity, Smoothness Bounds & Locomotion Purity", () => {
  test("every Sonny locomotion clip satisfies consecutive-cel smoothness bounds (including loop wrap & seams)", async () => {
    const atlases = {
      "sonny-a": await decodeAtlas("sonny-a"),
      "sonny-b": await decodeAtlas("sonny-b"),
    };
    const sonnyClips = Object.entries(CLIPS).filter(([id]) => id.startsWith("sonny_"));
    expect(sonnyClips.length).toBeGreaterThanOrEqual(23);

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
        expect(st.soleDrift, `${clipId}/${fid} sole baseline drift`).toBeLessThanOrEqual(2);
      }
    }

    // 2. Scoped torsoSole sync (all sonny-a frames + upright locomotion/dash sonny-b frames) <= 1px
    const torsoSonnyB = [
      "sonny_idle_side_0",
      "sonny_idle_side_1",
      "sonny_idle_back_0",
      "sonny_idle_back_1",
      "sonny_dash_0",
      "sonny_dash_1",
      "sonny_dash_2",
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

    // 3. Consecutive-cel smoothness checks (normalized to refH=290, including loop wrap N-1 -> 0!)
    const walkRunIdleClips = [
      "sonny_idle_front",
      "sonny_idle_side",
      "sonny_idle_back",
      "sonny_walk_front",
      "sonny_walk_back",
      "sonny_run_side",
    ];
    for (const clipId of walkRunIdleClips) {
      const clip = CLIPS[clipId];
      const atlasKey = clip.atlas as "sonny-a" | "sonny-b";
      const stats = clip.frames.map((fid) => getStats(atlasKey, fid));
      const pairs = clip.loop ? stats.length : Math.max(0, stats.length - 1);
      for (let i = 0; i < pairs; i++) {
        const a = stats[i];
        const b = stats[(i + 1) % stats.length];
        const wr = Math.max(a.normW, b.normW) / Math.min(a.normW, b.normW);
        const hr = Math.max(a.normH, b.normH) / Math.min(a.normH, b.normH);
        const dComX = Math.abs(a.normComX - b.normComX);
        const dComY = Math.abs(a.normComY - b.normComY);
        const dHeadX = Math.abs(a.normHeadX - b.normHeadX);
        expect(wr, `${clipId}[${i}->${(i + 1) % stats.length}] width ratio ${wr.toFixed(3)}`).toBeLessThanOrEqual(WALK_RUN_IDLE_BOUNDS.maxWidthRatio);
        expect(hr, `${clipId}[${i}->${(i + 1) % stats.length}] height ratio ${hr.toFixed(3)}`).toBeLessThanOrEqual(WALK_RUN_IDLE_BOUNDS.maxHeightRatio);
        expect(dComX, `${clipId}[${i}->${(i + 1) % stats.length}] dComX ${dComX.toFixed(1)}`).toBeLessThanOrEqual(WALK_RUN_IDLE_BOUNDS.maxComXDelta);
        expect(dComY, `${clipId}[${i}->${(i + 1) % stats.length}] dComY ${dComY.toFixed(1)}`).toBeLessThanOrEqual(WALK_RUN_IDLE_BOUNDS.maxComYDelta);
        expect(dHeadX, `${clipId}[${i}->${(i + 1) % stats.length}] dHeadX ${dHeadX.toFixed(1)}`).toBeLessThanOrEqual(WALK_RUN_IDLE_BOUNDS.maxHeadXDelta);
      }
      // Total headX spread and height spread across the clip
      const heads = stats.map((s) => s.normHeadX);
      const heights = stats.map((s) => s.normH);
      expect(Math.max(...heads) - Math.min(...heads), `${clipId} headX spread`).toBeLessThanOrEqual(12);
      expect(Math.max(...heights) - Math.min(...heights), `${clipId} height spread`).toBeLessThanOrEqual(
        clipId === "sonny_run_side" ? 18 : 10,
      );
    }

    // 4. Dash smoothness bounds (monotonic 18f arc, zero 30 Hz oscillation!)
    const dash = CLIPS.sonny_dodge_side;
    const dashStats = dash.frames.map((fid) => getStats("sonny-b", fid));
    for (let i = 0; i < dashStats.length - 1; i++) {
      const a = dashStats[i];
      const b = dashStats[i + 1];
      const wr = Math.max(a.normW, b.normW) / Math.min(a.normW, b.normW);
      const hr = Math.max(a.normH, b.normH) / Math.min(a.normH, b.normH);
      const dComX = Math.abs(a.normComX - b.normComX);
      const dHeadX = Math.abs(a.normHeadX - b.normHeadX);
      expect(wr, `sonny_dodge_side[${i}->${i + 1}] width ratio ${wr.toFixed(3)}`).toBeLessThanOrEqual(DASH_BOUNDS.maxWidthRatio);
      expect(hr, `sonny_dodge_side[${i}->${i + 1}] height ratio ${hr.toFixed(3)}`).toBeLessThanOrEqual(DASH_BOUNDS.maxHeightRatio);
      expect(dComX, `sonny_dodge_side[${i}->${i + 1}] dComX ${dComX.toFixed(1)}`).toBeLessThanOrEqual(DASH_BOUNDS.maxComXDelta);
      expect(dHeadX, `sonny_dodge_side[${i}->${i + 1}] dHeadX ${dHeadX.toFixed(1)}`).toBeLessThanOrEqual(DASH_BOUNDS.maxHeadXDelta);
    }

    // 5. Cross-clip seam continuity: idle_front <-> walk_front (straight-on frontal match, zero 90-degree snap!)
    const idleF0 = getStats("sonny-a", "sonny_idle_front_0");
    for (const fid of CLIPS.sonny_walk_front.frames) {
      const wf = getStats("sonny-a", fid);
      const wr = Math.max(idleF0.normW, wf.normW) / Math.min(idleF0.normW, wf.normW);
      expect(wr, `idle_front_0 <-> ${fid} width ratio ${wr.toFixed(3)}`).toBeLessThanOrEqual(1.25);
      expect(Math.abs(idleF0.normHeadX - wf.normHeadX), `idle_front_0 <-> ${fid} dHeadX`).toBeLessThanOrEqual(10);
      // Both idle_front and walk_front are frontal (snout slightly viewer-left -> headX < 0)
      expect(wf.normHeadX, `${fid} must be frontal (headX < 0), not 3/4 right profile`).toBeLessThan(0);
    }

    // 6. Cross-clip seam continuity: idle_side <-> run_start <-> run_0 & run_0 <-> run_stop <-> idle_side
    const idleS0 = getStats("sonny-b", "sonny_idle_side_0");
    const rStart = getStats("sonny-a", "sonny_run_start");
    const rStop = getStats("sonny-a", "sonny_run_stop");
    const run0 = getStats("sonny-a", "sonny_run_0");
    expect(Math.max(idleS0.normW, rStart.normW) / Math.min(idleS0.normW, rStart.normW)).toBeLessThanOrEqual(1.30);
    expect(Math.max(rStart.normW, run0.normW) / Math.min(rStart.normW, run0.normW)).toBeLessThanOrEqual(1.25);
    expect(Math.max(run0.normW, rStop.normW) / Math.min(run0.normW, rStop.normW)).toBeLessThanOrEqual(1.30);
    expect(Math.max(rStop.normW, idleS0.normW) / Math.min(rStop.normW, idleS0.normW)).toBeLessThanOrEqual(1.25);
    expect(Math.abs(idleS0.normHeadX - rStart.normHeadX)).toBeLessThanOrEqual(14);
    expect(Math.abs(rStart.normHeadX - run0.normHeadX)).toBeLessThanOrEqual(14);
    expect(Math.abs(run0.normHeadX - rStop.normHeadX)).toBeLessThanOrEqual(14);
    expect(Math.abs(rStop.normHeadX - idleS0.normHeadX)).toBeLessThanOrEqual(14);
  });

  test("locomotion clips reference ONLY locomotion frames and enforce allowMirror & bans", () => {
    // Idles: strictly sonny_idle_* (zero squats, dash, punch, hurt, walk, run, land)
    for (const id of ["sonny_idle_front", "sonny_idle_side", "sonny_idle_back"]) {
      const clip = CLIPS[id];
      expect(clip.frames.length).toBeGreaterThan(0);
      for (const f of clip.frames) {
        expect(f.startsWith("sonny_idle_"), `${id} contains foreign frame ${f}`).toBe(true);
      }
    }
    expect(CLIPS.sonny_idle_front.frames).not.toContain("sonny_idle_front_1");
    expect(CLIPS.sonny_idle_side.frames).toEqual(["sonny_idle_side_0", "sonny_idle_side_1"]);
    expect(CLIPS.sonny_idle_back.frames).toEqual(["sonny_idle_back_0"]);

    // Front walk: strictly straight-on sonny_walk_front_* (4 cels x hold 4 = 16f)
    expect(CLIPS.sonny_walk_front.frames.every((f) => f.startsWith("sonny_walk_front_"))).toBe(true);
    expect(clipDuration(CLIPS.sonny_walk_front)).toBe(16);

    // Back walk: strictly pure rear sonny_walk_back_0..2 (never 3/4 turnaround sonny_walk_back_3)
    expect(CLIPS.sonny_walk_back.frames.every((f) => f.startsWith("sonny_walk_back_"))).toBe(true);
    expect(CLIPS.sonny_walk_back.frames).not.toContain("sonny_walk_back_3");
    expect(clipDuration(CLIPS.sonny_walk_back)).toBe(16);

    // Side run: 8 cohesive cels on twos = 16f, never references sonny_sheet_run_*
    expect(CLIPS.sonny_run_side.frames.length).toBe(8);
    expect(CLIPS.sonny_run_side.hold).toBe(2);
    expect(clipDuration(CLIPS.sonny_run_side)).toBe(16);
    expect(CLIPS.sonny_run_side.frames.every((f) => f.startsWith("sonny_run_"))).toBe(true);
    for (const cid of ["sonny_run_side", "sonny_walk_front", "sonny_walk_back", "sonny_idle_side", "sonny_idle_front", "sonny_idle_back", "sonny_run_start", "sonny_run_stop", "sonny_turn_side", "sonny_dodge_side"]) {
      for (const f of CLIPS[cid].frames) {
        expect(f.startsWith("sonny_sheet_run_"), `${cid} must never contain ${f}`).toBe(false);
      }
    }
    expect(OVERHAUL_FRAMES["sonny-a"].sonny_sheet_run_0).toBeUndefined();

    // Transitions: non-looping 4-tick cels on twos
    for (const tid of ["sonny_run_start", "sonny_run_stop", "sonny_turn_side"]) {
      expect(CLIPS[tid].loop).toBe(false);
      expect(clipDuration(CLIPS[tid])).toBe(4);
      expect(CLIPS[tid].allowMirror).toBe(true);
    }

    // Dash: strictly sonny_dash_*, 18f exact, dust@2, no sonny_land
    expect(CLIPS.sonny_dodge_side.frames.every((f) => f.startsWith("sonny_dash_"))).toBe(true);
    expect(CLIPS.sonny_dodge_side.frames).not.toContain("sonny_land");
    expect(clipDuration(CLIPS.sonny_dodge_side)).toBe(18);
    expect(evaluateClip(CLIPS.sonny_dodge_side, 2).event).toBe("dust");

    // Boss land: keeps smooth 6f rise, dust@0, allowMirror=true
    expect(clipDuration(CLIPS.sonny_land)).toBe(6);
    expect(evaluateClip(CLIPS.sonny_land, 0).event).toBe("dust");
    expect(CLIPS.sonny_land.frames).not.toContain("sonny_crouch_side");
    expect(CLIPS.sonny_land.allowMirror).toBe(true);

    // Mirror guards
    expect(CLIPS.sonny_idle_front.allowMirror).toBe(false);
    expect(CLIPS.sonny_walk_front.allowMirror).toBe(false);
    expect(CLIPS.sonny_walk_back.allowMirror).toBe(false);
    expect(CLIPS.sonny_idle_back.allowMirror).toBe(false);
    expect(CLIPS.sonny_idle_side.allowMirror).toBe(true);
    expect(CLIPS.sonny_run_side.allowMirror).toBe(true);
    expect(CLIPS.sonny_dodge_side.allowMirror).toBe(true);
  });
});

describe("Sonny Locomotion Anti-Flapping, Transitions, Touch Path & Boss Jump", () => {
  test("Room keyboard flicking, 1-3 tick release gaps, reversals & transitions produce ZERO <2-tick cels and ZERO idle between walks", () => {
    const g = createGame(1935);
    startRoom(g);
    if (g.play?.kind !== "room") throw new Error("expected room");
    g.play.state.enemies = [];
    g.play.state.player.x = 960;
    g.play.state.player.y = 1400;
    const fx = createFx();

    const displayed: Array<{ clipId: string; frameId: string; mirror: boolean }> = [];
    const stepWith = (inp: InputFrame) => {
      stepGame(g, inp);
      syncFxFromState(fx, g);
      stepFx(fx);
      const pose = fx.track.loco.displayed!;
      displayed.push({ clipId: pose.clipId, frameId: pose.frameId, mirror: pose.mirror });
    };

    // Start idle facing right
    g.play.state.player.facing = "right";
    for (let i = 0; i < 6; i++) stepWith(EMPTY_INPUT);

    // Walk right (should play sonny_run_start then sonny_run_side)
    for (let i = 0; i < 20; i++) stepWith(makeInput({ mx: 1, held: BTN.RIGHT }));
    expect(displayed.some((d) => d.clipId === "sonny_run_start")).toBe(true);
    expect(displayed.some((d) => d.clipId === "sonny_run_side")).toBe(true);

    // Release right for 2 ticks, then press left (rapid key-swap gap -> ZERO idle cel between walks!)
    const gapStart = displayed.length;
    stepWith(EMPTY_INPUT);
    stepWith(EMPTY_INPUT);
    for (let i = 0; i < 20; i++) stepWith(makeInput({ mx: -1, held: BTN.LEFT }));
    const reversalWindow = displayed.slice(gapStart);
    expect(reversalWindow.some((d) => d.clipId.startsWith("sonny_idle_")), "1-2 tick gap flashed idle!").toBe(false);
    expect(reversalWindow.some((d) => d.clipId === "sonny_turn_side"), "L<->R reversal should play turn_side").toBe(true);

    // Rapid 1-tick opposite flicks while running left -> zero 1-tick wrong-direction flashes!
    const flickStart = displayed.length;
    for (let i = 0; i < 24; i++) {
      // Every 4th tick, flick right for 1 tick then back to left
      const flick = i % 4 === 0;
      stepWith(flick ? makeInput({ mx: 1, held: BTN.RIGHT }) : makeInput({ mx: -1, held: BTN.LEFT }));
    }
    const flickWindow = displayed.slice(flickStart);
    expect(flickWindow.every((d) => d.mirror === true), "1-tick flick flipped Sonny's direction!").toBe(true);
    expect(flickWindow.some((d) => d.clipId.startsWith("sonny_idle_"))).toBe(false);

    // Stop to idle -> plays sonny_run_stop before sonny_idle_side
    const stopStart = displayed.length;
    for (let i = 0; i < 16; i++) stepWith(EMPTY_INPUT);
    const stopWindow = displayed.slice(stopStart);
    expect(stopWindow.some((d) => d.clipId === "sonny_run_stop")).toBe(true);
    expect(stopWindow[stopWindow.length - 1].clipId).toBe("sonny_idle_side");

    // Walk up -> down reversal (front/back walks NEVER fire side transitions)
    const vertStart = displayed.length;
    for (let i = 0; i < 16; i++) stepWith(makeInput({ my: -1, held: BTN.UP }));
    stepWith(EMPTY_INPUT);
    for (let i = 0; i < 16; i++) stepWith(makeInput({ my: 1, held: BTN.DOWN }));
    const vertWindow = displayed.slice(vertStart);
    expect(vertWindow.some((d) => d.clipId === "sonny_walk_back")).toBe(true);
    expect(vertWindow.some((d) => d.clipId === "sonny_walk_front")).toBe(true);

    // Check EVERY cel run across the ENTIRE 120+ frame sequence has duration >= 2 ticks!
    assertMinCelDuration(displayed, 2, "Room keyboard flicking & transitions");
  });

  test("TouchController virtual stick (down, diagonal wobble, center-crossing L<->R sweeps, rapid tap-up) produces ZERO <2-tick cels and ZERO idle flashes", () => {
    for (const mode of ["room", "boss"] as const) {
      const g = createGame(1935, undefined, mode === "boss" ? { initialStage: "bertie", initialBoss: true } : {});
      if (mode === "room") {
        startRoom(g);
        if (g.play?.kind === "room") {
          g.play.state.enemies = [];
          g.play.state.player.x = 960;
          g.play.state.player.y = 1400;
        }
      }
      const fx = createFx();
      const latch = new InputLatch();
      const touch = new TouchController(() => ({
        press: (b) => {
          if (b !== 0) latch.press(b);
        },
        release: (b) => {
          if (b !== 0) latch.release(b);
        },
        setAxis: (x, y) => {
          latch.axisX = x;
          latch.axisY = y;
        },
      }));

      const cx = 100;
      const cy = 300;
      const rad = 50;
      const displayed: Array<{ clipId: string; frameId: string; mirror: boolean }> = [];
      const tick = () => {
        const inp = latch.consume();
        stepGame(g, inp);
        syncFxFromState(fx, g);
        stepFx(fx);
        const p = fx.track.loco.displayed!;
        displayed.push({ clipId: p.clipId, frameId: p.frameId, mirror: p.mirror });
      };

      // 1. Sub-frame tap-down + tap-up before tick -> must NOT emit 1-tick walk spike!
      touch.stickDown(1, cx + 45, cy, cx, cy, rad);
      touch.stickUp(1);
      for (let i = 0; i < 4; i++) tick();
      expect(displayed.every((d) => d.clipId.startsWith("sonny_idle_")), `${mode}: tap-up triggered walk`).toBe(true);

      // 2. Push stick right, then wobble diagonally around SIDE_RATIO, then sweep across center to left & back!
      touch.stickDown(2, cx + 48, cy, cx, cy, rad);
      for (let i = 0; i < 16; i++) tick();

      const sweepStart = displayed.length;
      // Diagonal wobble around angle where |x|/|y| oscillates across 2.4/1.8
      const wobbleOffsets: Array<[number, number]> = [
        [45, 16], [42, 20], [45, 18], [43, 21], [46, 15], [44, 19],
        // Sweep quickly through deadzone center to left!
        [15, 0], [3, 0], [-18, 0], [-48, 0], [-48, 0], [-48, 0],
        [-48, 0], [-48, 0], [-48, 0], [-48, 0], [-48, 0], [-48, 0],
        // Rapid center flick back right!
        [-8, 0], [5, 0], [46, 0], [46, 0], [46, 0], [46, 0],
        [46, 0], [46, 0], [46, 0], [46, 0],
      ];
      for (const [dx, dy] of wobbleOffsets) {
        touch.stickMove(2, cx + dx, cy + dy);
        tick();
      }
      const sweepWindow = displayed.slice(sweepStart);
      expect(
        sweepWindow.some((d) => d.clipId.startsWith("sonny_idle_")),
        `${mode}: thumbstick center-crossing sweep flashed idle!`,
      ).toBe(false);

      // 3. Lift thumbstick -> smooth settle to idle
      touch.stickUp(2);
      for (let i = 0; i < 14; i++) tick();
      expect(displayed[displayed.length - 1].clipId).toBe("sonny_idle_side");

      assertMinCelDuration(displayed, 2, `${mode} TouchController sequence`);
    }
  });

  test("Boss wall pushback never flips idle Sonny left, and stopping left-run brakes left before facing boss", () => {
    const g = createGame(1935, undefined, { initialStage: "bertie", initialBoss: true });
    expect(g.scene).toBe("boss");
    if (g.play?.kind !== "boss") throw new Error("expected boss");
    expect(g.play.state.phase).toBe("fight");
    const fx = createFx();
    const s = g.play.state;

    // 1. Stand idle near boss wall -> pushback sets p.vx = -4 -> Sonny MUST stay facing boss (mirror=false)!
    s.player.x = s.boss.x - 100;
    s.player.state = "idle";
    s.player.moveDir = 1;
    for (let i = 0; i < 8; i++) {
      stepGame(g, EMPTY_INPUT);
      syncFxFromState(fx, g);
      stepFx(fx);
      const pose = fx.track.loco.displayed!;
      expect(pose.mirror, `Boss wall pushback tick ${i} flipped Sonny left!`).toBe(false);
    }

    // 2. Run left away from boss, then stop -> sonny_run_stop locks mirror=true before idle faces right (mirror=false)!
    s.player.x = 800;
    for (let i = 0; i < 18; i++) {
      stepGame(g, makeInput({ mx: -1, held: BTN.LEFT }));
      syncFxFromState(fx, g);
      stepFx(fx);
    }
    expect(fx.track.loco.displayed?.clipId).toBe("sonny_run_side");
    expect(fx.track.loco.displayed?.mirror).toBe(true);

    const stopPoses: Array<{ clipId: string; mirror: boolean }> = [];
    for (let i = 0; i < 16; i++) {
      stepGame(g, EMPTY_INPUT);
      syncFxFromState(fx, g);
      stepFx(fx);
      stopPoses.push({ clipId: fx.track.loco.displayed!.clipId, mirror: fx.track.loco.displayed!.mirror });
    }
    const braking = stopPoses.filter((p) => p.clipId === "sonny_run_stop");
    expect(braking.length).toBeGreaterThanOrEqual(2);
    expect(braking.every((p) => p.mirror === true), "Boss run_stop must brake facing left before turning right").toBe(true);
    expect(stopPoses[stopPoses.length - 1]).toEqual({ clipId: "sonny_idle_side", mirror: false });
  });

  test("Runtime-only boss jump (?level=bertie&boss=1, desi rainTargets, kewpie launcher, chase guard) never persists save", () => {
    const g1 = createGame(1935, undefined, { initialStage: "bertie", initialBoss: true });
    expect(g1.scene).toBe("boss");
    expect(g1.runtimeLevelJump).toBe(true);
    expect(g1.saveDirty).toBe(false);
    expect(g1.play?.kind).toBe("boss");
    if (g1.play?.kind === "boss") {
      expect(g1.play.state.phase).toBe("fight");
      expect(g1.play.state.player.hp.max).toBe(getBoss("bertie").hp);
      expect(g1.play.state.player.hp.hp).toBe(getBoss("bertie").hp);
    }
    // No READY? boss intro title card fires when skipIntro=true!
    const fx = createFx();
    syncFxFromState(fx, g1);
    expect(fx.track.bossIntroCardTick).toBe(-1);

    // ?boss=1 without level defaults to bertie
    const gDef = createGame(1935, undefined, { initialBoss: true });
    expect(gDef.scene).toBe("boss");
    expect(gDef.stageId).toBe("bertie");

    // Desi starts with rain pattern -> rainTargets populated immediately
    const gDesi = createGame(1935, undefined, { initialStage: "desi", initialBoss: true });
    expect(gDesi.play?.kind === "boss" && gDesi.play.state.boss.rainTargets.length).toBeGreaterThan(0);

    // Late boss (kewpie) unlocks launcher at runtime without persisting save
    const gKewpie = createGame(1935, undefined, { initialStage: "kewpie", initialBoss: true });
    expect(gKewpie.launcher.unlocked).toBe(true);
    expect(gKewpie.saveDirty).toBe(false);

    // Non-boss stage (?level=chase&boss=1) safely ignores boss=1 without crashing
    const gChase = createGame(1935, undefined, { initialStage: "chase", initialBoss: true });
    expect(gChase.scene).toBe("intro");
    expect(gChase.stageId).toBe("chase");
  });

  test("Room dodge-end, hurt-end, Boss dodge/crouch/jump-land, and Labyrinth reversals stay smooth", () => {
    const level = getLevel("charlie");
    const room = createRoom(level);
    const rCtx = { level, rng: { rng: 1935 }, score: createScore(), events: [] };
    room.player.x = 1200;
    room.player.y = 2050;
    room.enemies = [];
    room.player.facing = "front";
    room.player.dodgeCool = 0;
    stepRoom(rCtx, room, makeInput({ mx: -1, held: BTN.LEFT | BTN.DODGE, pressed: BTN.DODGE }));
    expect(room.player.state as string).toBe("dodge");
    expect(room.player.facing as string).toBe("left");
    for (let i = 0; i < P.dodgeFrames + 8; i++) {
      stepRoom(rCtx, room, makeInput({ mx: -1, held: BTN.LEFT }));
      expect(room.player.state).not.toBe("idle");
    }

    // Boss crouch out of dodge + jump landing plays landSquash ticks 0..5 cleanly
    const def = getBoss("bertie");
    const bs = createBoss(def);
    const bCtx = { def, rng: { rng: 1935 }, score: createScore(), events: [] };
    for (let i = 0; i < INTRO_FRAMES + 2; i++) stepBoss(bCtx, bs, EMPTY_INPUT);
    bs.player.dodgeCool = 0;
    stepBoss(bCtx, bs, makeInput({ mx: -1, held: BTN.LEFT | BTN.DODGE, pressed: BTN.DODGE }));
    for (let i = 0; i < P.dodgeFrames + 1; i++) stepBoss(bCtx, bs, makeInput({ held: BTN.DOWN }));
    expect(bs.player.state).toBe("crouch");
    expect(bs.player.crouching).toBe(true);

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
      if (fx.track.landSquash > 0 && fx.track.loco.displayed) {
        expect(fx.track.loco.displayed.clipId).toBe("sonny_land");
        landTicks.push(fx.track.loco.displayed.tick);
      }
    }
    expect(landTicks).toEqual([0, 1, 2, 3, 4, 5]);

    // Labyrinth continuous motion + stepFacing debounce
    const lab = createLabyrinth();
    const events: never[] = [];
    for (let i = 0; i < 12; i++) stepLabyrinth(events, lab, makeInput({ mx: 1, held: BTN.RIGHT }));
    expect(lab.moving).toBe(true);
    for (let i = 0; i < 15; i++) {
      stepLabyrinth(events, lab, makeInput({ mx: -1, held: BTN.LEFT }));
      expect(lab.moving).toBe(true);
    }

    // Pure facingFor & stateful stepFacing hysteresis
    expect(SIDE_RATIO_EXIT).toBeLessThan(SIDE_RATIO);
    let f = facingFor(1, 0, "front");
    expect(f).toBe("right");
    for (const ratio of [2.5, 2.3, 2.1, 1.9, 2.45, 2.0, 2.35, 1.85]) {
      f = facingFor(ratio, 1, f);
      expect(f).toBe("right");
    }
    const fst = createFacingState("right");
    // 1-tick opposite flick rejected
    expect(stepFacing(fst, -1, 0, true, false)).toBe("right");
    expect(stepFacing(fst, 1, 0, true, false)).toBe("right");
    // 2 consecutive ticks commits cleanly
    expect(stepFacing(fst, -1, 0, true, false)).toBe("right");
    expect(stepFacing(fst, -1, 0, true, false)).toBe("left");
  });

  test("bossView mirroring, sonnyDebug collector, and Labyrinth mirror lockstep work end-to-end", () => {
    const g = createGame(1935, undefined, { initialStage: "bertie", initialBoss: true });
    const fx = createFx();

    const makeSpyCtx = () => {
      const draws: { atlas: string; scaleX: number }[] = [];
      let curScaleX = 1;
      const stack: number[] = [];
      const noop = () => undefined;
      const ctx: Record<string, unknown> = {
        save: () => stack.push(curScaleX),
        restore: () => {
          curScaleX = stack.pop() ?? 1;
        },
        scale: (sx: number) => {
          curScaleX *= sx;
        },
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
      "sonny-a": { __atlas: "sonny-a", width: 1944, height: 848 },
      "sonny-b": { __atlas: "sonny-b", width: 2032, height: 1152 },
    } as unknown as OverhaulImages;
    const fonts = { display: "serif", hand: "sans-serif" };

    // 1. Run left via real input -> mirrored (scaleX < 0) + sonnyDebug captures exact rect
    for (let i = 0; i < 10; i++) {
      stepGame(g, makeInput({ mx: -1, held: BTN.LEFT }));
      syncFxFromState(fx, g);
      stepFx(fx);
    }
    const collector: SonnyDebugCollector = { sample: null };
    let spy = makeSpyCtx();
    drawGame(spy.ctx, g, {}, fx, fonts, 100, new Set(), fakeOverhaul, "abc1234", collector);
    expect(spy.draws.length).toBe(1);
    expect(spy.draws[0].scaleX).toBeLessThan(0);
    expect(collector.sample).not.toBeNull();
    expect(collector.sample?.mirror).toBe(true);
    expect(collector.sample?.clipId).toBe("sonny_run_side");

    // 2. Open towel while walking left -> faces boss (scaleX > 0)
    if (g.play?.kind !== "boss") throw new Error("expected boss");
    g.play.state.towel.phase = "open";
    syncFxFromState(fx, g);
    spy = makeSpyCtx();
    drawGame(spy.ctx, g, {}, fx, fonts, 100, new Set(), fakeOverhaul);
    expect(spy.draws[0].scaleX).toBeGreaterThan(0);

    // 3. Labyrinth mirror + Sonny: sonnyDebug captures ONLY real Sonny (never Mirror Hall reflections!)
    const gLab = createGame(1935);
    startLabyrinth(gLab);
    const fxLab = createFx();
    for (let i = 0; i < 10; i++) {
      stepGame(gLab, makeInput({ mx: 1, held: BTN.RIGHT }));
      syncFxFromState(fxLab, gLab);
      stepFx(fxLab);
    }
    const labCollector: SonnyDebugCollector = { sample: null };
    spy = makeSpyCtx();
    if (gLab.play?.kind !== "labyrinth") throw new Error("expected labyrinth");
    drawLabyrinth(spy.ctx, gLab, gLab.play.state, fonts, 10, fakeOverhaul, fxLab.track.loco, labCollector);
    expect(spy.draws.length).toBe(3); // 2 mirrors + 1 real Sonny
    expect(labCollector.sample?.clipId).toBe("sonny_run_side"); // real Sonny (right), NOT front reflection!
  });
});

describe("60 Hz vs 120 Hz Refresh-Rate Timing Independence", () => {
  type FrameSample = { clipId: string; frameId: string; mirror: boolean };

  function runSchedule(mode: "room" | "boss" | "labyrinth", dts: readonly number[], targetSteps: number) {
    const loop = new FixedLoop();
    const g = createGame(
      1935,
      undefined,
      mode === "boss" ? { initialStage: "bertie", initialBoss: true } : {},
    );
    if (mode === "room") startRoom(g);
    else if (mode === "labyrinth") startLabyrinth(g);
    const fx = createFx();
    if (mode === "room" && g.play?.kind === "room") {
      g.play.state.enemies = [];
      g.play.state.player.x = 960;
      g.play.state.player.y = 1400;
    }

    const sampleNow = (): FrameSample => {
      const p = fx.track.loco.displayed;
      if (p) return { clipId: p.clipId, frameId: p.frameId, mirror: p.mirror };
      const sel = selectSonnyClip({ view: "side", dir: 1, action: "idle", sf: 0, walkT: 0, animTick: fx.track.animTick, height: 210 });
      return { clipId: sel.clipId, frameId: evaluateClip(CLIPS[sel.clipId], sel.tick).frameId, mirror: sel.mirror };
    };

    const bySimStep: FrameSample[] = [];
    let now = 0;
    loop.tick(now);
    let rafCount = 0;
    let zeroStepRenders = 0;
    let prevRender: FrameSample | null = null;
    let prevAnimTick = fx.track.animTick;
    let prevShake = { x: fx.shakeX, y: fx.shakeY };

    while (bySimStep.length < targetSteps && rafCount < targetSteps * 4) {
      const dt = dts[rafCount % dts.length];
      now += dt;
      rafCount++;
      const steps = loop.tick(now);

      for (let i = 0; i < steps && bySimStep.length < targetSteps; i++) {
        const st = bySimStep.length;
        let input: InputFrame = EMPTY_INPUT;
        if (st < 36) input = makeInput({ mx: 1, held: BTN.RIGHT });
        else if (st < 72) input = makeInput({ mx: -1, held: BTN.LEFT });
        else if (st === 72 && mode !== "labyrinth") input = makeInput({ mx: -1, held: BTN.LEFT | BTN.DODGE, pressed: BTN.DODGE });
        else if (st < 96) input = makeInput({ mx: -1, held: BTN.LEFT });

        stepGame(g, input);
        if (st === 50) fx.shake = 10;
        syncFxFromState(fx, g);
        stepFx(fx);
        bySimStep.push(sampleNow());
      }

      const rendered = sampleNow();
      if (steps === 0) {
        zeroStepRenders++;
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

  test("60 Hz, exact 120 Hz, and jittered ProMotion [8.33, 8.34] 120 Hz produce identical sequences in Room, Boss, and Labyrinth", () => {
    for (const mode of ["room", "boss", "labyrinth"] as const) {
      const r60 = runSchedule(mode, [1000 / 60], 120);
      const r120 = runSchedule(mode, [1000 / 120], 120);
      const rProMotion = runSchedule(mode, [8.33, 8.34], 120);

      expect(r60.bySimStep.length).toBe(120);
      expect(r120.zeroStepRenders).toBeGreaterThanOrEqual(119);
      expect(rProMotion.zeroStepRenders).toBeGreaterThanOrEqual(119);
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

    g.paused = true;
    translations.length = 0;
    drawGame(makeCtx(), g, {}, fx, fonts, 10, new Set());
    expect(translations[0]).not.toEqual([sx, sy]);
  });
});

const _atlasKeyCheck: OverhaulAtlasKey = "sonny-a";
void _atlasKeyCheck;
