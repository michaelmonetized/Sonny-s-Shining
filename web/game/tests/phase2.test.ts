import { createCanvas } from "@napi-rs/canvas";
import { describe, expect, test } from "bun:test";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import type { GameEvent } from "../core/events";
import { BTN, EMPTY_INPUT, type InputFrame } from "../core/input";
import { ALL_BOSSES, getBoss } from "../data/bosses";
import { CAMPAIGN } from "../data/campaign";
import { CHASE, LAUNCHER } from "../data/difficulty";
import { ALL_LEVELS } from "../data/levels";
import {
  ALL_ASSET_IDS,
  CORE_ASSETS,
  STAGE_ASSETS,
  createAssetLoader,
  type Assets,
  type ImageLike,
} from "../engine/assets";
import { createBoss, stepBoss, type BossCtx } from "../logic/boss";
import { createChase, laneX, nearestLane, stepChase, type ChaseCtx } from "../logic/chase";
import { createGame, startBoss, startChase, startLabyrinth, startRoom, stepGame } from "../logic/game";
import { createLabyrinth, LABYRINTH_ROOMS, LABYRINTH_SPEED, stepLabyrinth } from "../logic/labyrinth";
import { createRoom, stepRoom, type LauncherState, type RoomCtx } from "../logic/room";
import { createScore } from "../logic/score";
import { drawGame } from "../render/draw";
import { createFx } from "../render/fx";
import { drawGate, drawStageLoading } from "../render/screens";

const input = (p: Partial<InputFrame>): InputFrame => ({ ...EMPTY_INPUT, ...p });

describe("Bonus Chase mode", () => {
  test("curb clamping, ram i-frames < cooldown, and <= 2-lane reachable open lane on every traffic wave", () => {
    const ctx: ChaseCtx = { score: createScore(), events: [] as GameEvent[] };
    const s = createChase(42, 0);

    // Curb clamping
    for (let i = 0; i < 60; i++) stepChase(ctx, s, input({ held: BTN.LEFT, mx: -1 }));
    expect(s.playerX).toBeGreaterThanOrEqual(CHASE.roadLeft + 50);
    for (let i = 0; i < 120; i++) stepChase(ctx, s, input({ held: BTN.RIGHT, mx: 1 }));
    expect(s.playerX).toBeLessThanOrEqual(CHASE.roadRight - 50);

    // Ram i-frames strictly shorter than cooldown
    expect(CHASE.ramFrames).toBeLessThan(CHASE.ramCooldown);
    const sRam = createChase(7, 0);
    stepChase(ctx, sRam, input({ pressed: BTN.DODGE, held: BTN.DODGE }));
    expect(sRam.ramFrames).toBe(CHASE.ramFrames);
    expect(sRam.ramCool).toBe(CHASE.ramCooldown);

    // Every traffic wave leaves an open lane within <= 2 lanes of Sonny's lane (reachable within 45f warning)
    const sWave = createChase(99, 0);
    sWave.invuln = 99999;
    let prevCount = 0;
    let wavesChecked = 0;
    for (let f = 0; f < 1000; f++) {
      stepChase(ctx, sWave, EMPTY_INPUT);
      if (sWave.cars.length > prevCount) {
        const fresh = sWave.cars.slice(prevCount);
        const blocked = new Set(fresh.map((c) => c.lane));
        const pLane = nearestLane(sWave.playerX);
        const openReachable = [0, 1, 2, 3].some((l) => !blocked.has(l) && Math.abs(l - pLane) <= 2);
        expect(openReachable).toBe(true);
        wavesChecked++;
      }
      prevCount = sWave.cars.length;
    }
    expect(wavesChecked).toBeGreaterThan(5);
    // Verify 2-lane travel time < 45f headlight warning
    const twoLanePx = Math.abs(laneX(2) - laneX(0));
    expect(Math.ceil(twoLanePx / CHASE.steerSpeed)).toBeLessThan(CHASE.telegraphFrames);
  });

  test("checkpoint-seeded traffic is deterministic and scripted Tow Truck crash is invulnerable & ignores input", () => {
    const a = createChase(55, 1);
    const b = createChase(55, 1);
    expect(a.dist).toBe(b.dist);
    expect(a.checkpoint).toBe(1);

    const ctx: ChaseCtx = { score: createScore(), events: [] as GameEvent[] };
    const s = createChase(55, 2);
    s.dist = CHASE.totalDist - 10;
    const hpBefore = s.hp.hp;
    for (let i = 0; i < CHASE.crashFrames + 15; i++) {
      stepChase(ctx, s, input({ held: BTN.LEFT | BTN.DODGE, pressed: BTN.DODGE, mx: -1 }));
      if (s.phase === "crash") {
        expect(s.hp.hp).toBe(hpBefore);
        expect(s.invuln).toBeGreaterThan(0);
      }
      if (s.done) break;
    }
    expect(s.done).toBe(true);
    expect(s.hp.hp).toBe(hpBefore);
  });
});

describe("Post-Kewpie Labyrinth & Dawn Ending", () => {
  test("4 non-combat rooms at 0.72x walk speed, combat buttons no-op, stern door leads to ending -> title", () => {
    const s = createLabyrinth();
    const events: GameEvent[] = [];
    expect(LABYRINTH_ROOMS.length).toBe(4);
    for (let i = 0; i < 8; i++) {
      stepLabyrinth(events, s, input({ held: BTN.UP | BTN.LIGHT | BTN.HEAVY | BTN.TOWEL | BTN.SPECIAL, my: -1 }));
    }
    const y0 = s.y;
    stepLabyrinth(events, s, input({ held: BTN.UP | BTN.LIGHT | BTN.HEAVY | BTN.TOWEL | BTN.SPECIAL, my: -1 }));
    // Combat emits zero hit/swing/launcher events and steady-state speed matches 0.72x walk
    expect(events.length).toBe(0);
    expect(y0 - s.y).toBeCloseTo(LABYRINTH_SPEED, 2);

    // Full transition through all 4 rooms via GameState (campaign completion saves cleanly)
    const g = createGame(19);
    g.stageIndex = 9;
    g.stageId = "labyrinth";
    startLabyrinth(g);
    const roomsSeen = new Set<number>();
    for (let i = 0; i < 3000 && g.scene === "labyrinth"; i++) {
      if (g.play?.kind === "labyrinth") roomsSeen.add(g.play.state.roomIndex);
      stepGame(g, input({ held: BTN.UP, my: -1 }));
    }
    expect(roomsSeen.size).toBe(4);
    expect(g.scene).toBe("ending");
    expect(g.save.completedCampaign).toBe(true);
    // Confirm after brief guard skips ending back to title
    for (let i = 0; i < 95; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("title");
    expect(g.save.currentStage).toBe(0);
  });
});

describe("Ball Launcher (charge honesty, anti-cheese, room pierce & boss damage)", () => {
  test("locked before Tippi, unlocks after Tippi, NO charge from boss meleeChip or bowling ball hits", () => {
    const g = createGame(12);
    expect(g.launcher.unlocked).toBe(false);

    // Boss meleeChip (off-taunt melee) grants ZERO launcher charge
    const bertie = getBoss("bertie");
    const launcher: LauncherState = { unlocked: true, charge: 0, shots: 0, cooldown: 0 };
    const ctx: BossCtx = { def: bertie, rng: { rng: 3 }, score: createScore(), events: [], launcher };
    const bs = createBoss(bertie);
    bs.phase = "fight";
    bs.boss.phase = "active"; // NOT taunt -> chip melee only
    bs.player.x = bs.boss.x - 160;
    for (let i = 0; i < 20; i++) {
      stepBoss(ctx, bs, input({ pressed: i === 0 ? BTN.LIGHT : 0, held: BTN.LIGHT }));
    }
    expect(launcher.charge).toBe(0);

    // Firing bowling ball at boss deals LAUNCHER.bossDamage (24) and grants ZERO charge (no infinite loop)
    launcher.shots = 2;
    launcher.charge = 0;
    bs.player.x = bs.boss.x - 240;
    const hpBefore = bs.boss.hp.hp;
    stepBoss(ctx, bs, input({ pressed: BTN.SPECIAL, held: BTN.SPECIAL }));
    expect(launcher.shots).toBe(1);
    for (let i = 0; i < 40; i++) stepBoss(ctx, bs, EMPTY_INPUT);
    expect(hpBefore - bs.boss.hp.hp).toBe(LAUNCHER.bossDamage);
    expect(launcher.charge).toBe(0);
  });

  test("bowling ball pierces multiple enemies in a room without self-charging", () => {
    const lv = ALL_LEVELS[4]; // Bessie
    const launcher: LauncherState = { unlocked: true, charge: 0, shots: 1, cooldown: 0 };
    const ctx: RoomCtx = { level: lv, rng: { rng: 8 }, score: createScore(), events: [], launcher };
    const r = createRoom(lv);
    r.wavesSpawned = r.wavesSpawned.map(() => true);
    r.player.x = 600;
    r.player.y = 1400;
    r.player.facing = "right";
    r.enemies = [
      {
        id: 1,
        kind: "patron",
        x: 780,
        y: 1400,
        vx: 0,
        vy: 0,
        facing: "left",
        state: "recover",
        sf: 0,
        hp: { hp: 30, max: 30 },
        throwCool: 999,
        throwFirst: false,
        stuck: 0,
        detour: 0,
        detourDir: 1,
        lastX: 780,
        lastY: 1400,
        walkT: 0,
        hitFlash: 0,
      },
      {
        id: 2,
        kind: "patron",
        x: 920,
        y: 1400,
        vx: 0,
        vy: 0,
        facing: "left",
        state: "recover",
        sf: 0,
        hp: { hp: 30, max: 30 },
        throwCool: 999,
        throwFirst: false,
        stuck: 0,
        detour: 0,
        detourDir: 1,
        lastX: 920,
        lastY: 1400,
        walkT: 0,
        hitFlash: 0,
      },
    ];
    stepRoom(ctx, r, input({ pressed: BTN.SPECIAL, held: BTN.SPECIAL, mx: 1 }));
    for (let i = 0; i < 40; i++) stepRoom(ctx, r, EMPTY_INPUT);
    expect(r.enemies[0].hp.hp).toBe(30 - LAUNCHER.roomDamage);
    expect(r.enemies[1].hp.hp).toBe(30 - LAUNCHER.roomDamage);
    expect(launcher.charge).toBe(0);
  });
});

describe("lazy AssetLoader (isolation, dedup, partial failure, timeout, dispose)", () => {
  test("loads ONLY CORE_ASSETS at boot, lazy-loads per stage, deduplicates, never deadlocks on fail/timeout", async () => {
    const requested: string[] = [];
    const created: Array<ImageLike & { _src: string }> = [];
    let erroredImg: (ImageLike & { _src: string }) | undefined;
    const hungImgs: Array<ImageLike & { _src: string }> = [];

    const loader = createAssetLoader({
      timeoutMs: 25,
      createImage: () => {
        const img = {
          decoding: "",
          _src: "",
          naturalWidth: 0,
          onload: null as (() => void) | null,
          onerror: null as (() => void) | null,
          get src() {
            return this._src;
          },
          set src(v: string) {
            this._src = v;
            if (!v) return;
            requested.push(v);
            // Simulate: "prop-bottle.png" errors & "prop-shaker.png" hangs inside multi-asset bertie (sibling survival!); "letter-ivy.png" hangs on single-asset ivy
            if (v.endsWith("prop-bottle.png")) {
              erroredImg = img;
              queueMicrotask(() => img.onerror?.());
            } else if (v.endsWith("prop-shaker.png") || v.endsWith("letter-ivy.png")) {
              hungImgs.push(img);
              // Hang intentionally -> should be aborted by 25ms timeout
            } else {
              queueMicrotask(() => {
                img.naturalWidth = 64;
                img.onload?.();
              });
            }
          },
        };
        created.push(img);
        return img;
      },
    });

    await loader.loadCore();
    expect(requested.length).toBe(CORE_ASSETS.length);
    expect(requested.every((u) => CORE_ASSETS.some((id) => u.endsWith(id)))).toBe(true);
    expect(loader.isStageSettled("kewpie")).toBe(false);

    // Concurrent ensureStage("bertie") deduplicates every Bertie request, survives partial error + timeout & preserves siblings!
    const beforeBertie = requested.length;
    await Promise.all([loader.ensureStage("bertie"), loader.ensureStage("bertie")]);
    expect(requested.length - beforeBertie).toBe(STAGE_ASSETS.bertie.length);
    expect(loader.isStageSettled("bertie")).toBe(true);
    expect(loader.assets["prop-bottle.png"]).toBeUndefined();
    expect(loader.assets["prop-shaker.png"]).toBeUndefined();
    expect(loader.assets["prop-martini.png"]).toBeDefined();
    expect(loader.assets["letter-bertie.png"]).toBeDefined();
    expect(loader.assets["letter-berties.png"]).toBeDefined();
    expect(erroredImg).toBeDefined();
    expect(erroredImg?._src).toBe("");
    expect(hungImgs.length).toBe(1);
    expect(hungImgs[0]._src).toBe("");
    expect(loader.isStageSettled("ivy")).toBe(false);

    // Single-asset stage timeout (ivy) never deadlocks and clears src on timed-out image
    await loader.ensureStage("ivy");
    expect(loader.isStageSettled("ivy")).toBe(true);
    expect(loader.assets["letter-ivy.png"]).toBeUndefined();
    expect(hungImgs.length).toBe(2);
    expect(hungImgs[1]._src).toBe("");

    // Empty stage bundles settle immediately
    expect(loader.isStageSettled("chase")).toBe(true);
    expect(loader.isStageSettled("labyrinth")).toBe(true);

    // Dispose cleans up safely
    loader.prefetchStage("kewpie");
    loader.dispose();
  });
});

describe("canonical asset manifest & headless empty-assets render smoke", () => {
  test("all ALL_ASSET_IDS exist non-empty, keyart-wallsrc.jpg is deleted, and bundle weights stay lean", () => {
    const dir = join(import.meta.dir, "..", "..", "public", "game", "canon");
    let totalBytes = 0;
    let coreBytes = 0;
    for (const id of ALL_ASSET_IDS) {
      const p = join(dir, id);
      expect({ id, exists: existsSync(p) }).toEqual({ id, exists: true });
      const sz = statSync(p).size;
      expect(sz).toBeGreaterThan(200);
      totalBytes += sz;
      if ((CORE_ASSETS as readonly string[]).includes(id)) coreBytes += sz;
    }
    expect(existsSync(join(dir, "keyart-wallsrc.jpg"))).toBe(false);
    expect(coreBytes).toBeLessThan(350_000); // ~278 KB gate bundle
    expect(totalBytes).toBeLessThan(3_000_000); // ~2.4 MB total across all 10 stages
  });

  test("drawGame, drawGate & drawStageLoading render every scene and stage cleanly with empty assets = {}", () => {
    const canvas = createCanvas(1920, 1080);
    const ctx = canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
    const emptyA: Assets = {};
    const fx = createFx();
    const F = { display: "serif", hand: "sans-serif" };
    const dbg = new Set<string>();

    expect(() => drawGate(ctx, emptyA, F, 1, 2, 10)).not.toThrow();
    expect(() => drawGate(ctx, emptyA, F, 2, 2, 20)).not.toThrow();
    expect(() => drawStageLoading(ctx, F, "KEWPIE'S KICKING KLIPPER", 2, 4)).not.toThrow();

    const g = createGame(1935, undefined, { unlockAll: true });
    // Title, Controls, Settings, Level Select, Map
    for (const scene of ["title", "levelSelect", "map", "results", "gameover", "ending"] as const) {
      g.scene = scene;
      g.sf = 40;
      expect(() => drawGame(ctx, g, emptyA, fx, F, 40, dbg)).not.toThrow();
    }
    g.scene = "title";
    g.panel = "controls";
    expect(() => drawGame(ctx, g, emptyA, fx, F, 45, dbg)).not.toThrow();
    g.panel = "settings";
    expect(() => drawGame(ctx, g, emptyA, fx, F, 50, dbg)).not.toThrow();
    g.panel = null;

    // All 8 levels (intro, room, bossCard, boss, finisher, paused, down)
    for (const boss of ALL_BOSSES) {
      const entry = CAMPAIGN.find((c) => c.id === boss.id)!;
      g.stageIndex = entry.index;
      g.stageId = entry.id;
      g.lastBossId = boss.id;
      g.result = "fatal";

      g.scene = "intro";
      expect(() => drawGame(ctx, g, emptyA, fx, F, 60, dbg)).not.toThrow();

      startRoom(g);
      expect(() => drawGame(ctx, g, emptyA, fx, F, 70, dbg)).not.toThrow();
      g.paused = true;
      expect(() => drawGame(ctx, g, emptyA, fx, F, 72, dbg)).not.toThrow();
      g.paused = false;

      g.scene = "bossCard";
      expect(() => drawGame(ctx, g, emptyA, fx, F, 80, dbg)).not.toThrow();

      startBoss(g);
      expect(() => drawGame(ctx, g, emptyA, fx, F, 90, dbg)).not.toThrow();

      g.scene = "finisher";
      g.sf = 150;
      expect(() => drawGame(ctx, g, emptyA, fx, F, 150, dbg)).not.toThrow();
    }

    // Chase + down overlay
    g.stageIndex = 5;
    g.stageId = "chase";
    startChase(g, 0);
    expect(() => drawGame(ctx, g, emptyA, fx, F, 100, dbg)).not.toThrow();
    g.scene = "down";
    expect(() => drawGame(ctx, g, emptyA, fx, F, 105, dbg)).not.toThrow();

    // All 4 Labyrinth rooms
    g.stageIndex = 9;
    g.stageId = "labyrinth";
    startLabyrinth(g);
    for (let r = 0; r < LABYRINTH_ROOMS.length; r++) {
      if (g.play?.kind === "labyrinth") g.play.state.roomIndex = r;
      expect(() => drawGame(ctx, g, emptyA, fx, F, 110 + r, dbg)).not.toThrow();
    }
  });
});
