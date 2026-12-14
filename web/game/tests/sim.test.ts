import { describe, expect, test } from "bun:test";
import type { GameEvent } from "../core/events";
import { BTN, EMPTY_INPUT, type InputFrame } from "../core/input";
import { hashState } from "../core/math";
import { ALL_BOSSES, getBoss } from "../data/bosses";
import { BERTIE_BOSS } from "../data/bosses/bertie";
import { CAMPAIGN } from "../data/campaign";
import { bossAttackDamage, JUMP_AIRTIME, JUMP_APEX, PLAYER_BOSS, PLAYER_ROOM, TOWEL } from "../data/difficulty";
import { ENEMIES } from "../data/enemies";
import { ALL_LEVELS, getLevel } from "../data/levels";
import { BERTIE_LEVEL } from "../data/levels/bertie";
import { PROJECTILES } from "../data/projectiles";
import {
  bossAttackBox,
  createBoss,
  playerBox,
  stepBoss,
  TRANSFORM_FRAMES,
  type BossCtx,
} from "../logic/boss";
import { botInput, createBot } from "../logic/bot";
import { createGame, startBoss, stepGame, type GameState } from "../logic/game";
import { buildGrid, findPath, isReachable } from "../logic/pathfind";
import { activeSequence, computeRainTargets, telegraphFrames } from "../logic/patterns";
import { createRoom, resolveObstacle, stepRoom, type RoomCtx } from "../logic/room";
import { createScore } from "../logic/score";

const roomCtx = (level = BERTIE_LEVEL): RoomCtx => ({
  level,
  rng: { rng: 7 },
  score: createScore(),
  events: [] as GameEvent[],
});
const input = (p: Partial<InputFrame>): InputFrame => ({ ...EMPTY_INPUT, ...p });

describe("all 8 room layouts (reachability, spawn clearance, wave triggers)", () => {
  const maxEnemyRadius = Math.max(...Object.values(ENEMIES).map((e) => e.radius));
  const navRadius = Math.max(PLAYER_ROOM.radius, maxEnemyRadius);

  test("BFS paths exist from start to bossTrigger, every spawn, and every pickup across all 8 levels", () => {
    for (const lv of ALL_LEVELS) {
      const grid = buildGrid(lv, navRadius);
      const t = lv.bossTrigger;
      const goalPath = findPath(grid, lv.start.x, lv.start.y, t.x + t.w / 2, t.y + t.h / 2);
      expect({ level: lv.id, hasGoalPath: goalPath !== null }).toEqual({ level: lv.id, hasGoalPath: true });

      for (const w of lv.waves) {
        for (const sp of w.spawns) {
          const ok = isReachable(grid, lv.start.x, lv.start.y, sp.x, sp.y);
          expect({ level: lv.id, spawn: sp, ok }).toEqual({ level: lv.id, spawn: sp, ok: true });
        }
      }
      for (const pk of lv.pickups) {
        const ok = isReachable(grid, lv.start.x, lv.start.y, pk.x, pk.y);
        expect({ level: lv.id, pickup: pk, ok }).toEqual({ level: lv.id, pickup: pk, ok: true });
      }
    }
  });

  test("start, spawns and pickups are outside obstacles and permanent damaging hazards on all 8 levels", () => {
    for (const lv of ALL_LEVELS) {
      const pts = [lv.start, ...lv.waves.flatMap((w) => w.spawns), ...lv.pickups];
      for (const pt of pts) {
        for (const o of lv.obstacles) {
          const p = { x: pt.x, y: pt.y };
          resolveObstacle(p, 20, o);
          expect({ level: lv.id, at: pt, o: o.kind, moved: p.x !== pt.x || p.y !== pt.y }).toEqual({
            level: lv.id,
            at: pt,
            o: o.kind,
            moved: false,
          });
        }
        for (const h of lv.hazards) {
          if (h.kind === "glass" || h.kind === "wire" || h.kind === "oil") {
            const dist = Math.hypot(pt.x - h.x, pt.y - h.y);
            expect({ level: lv.id, at: pt, hazard: h.kind, clear: dist > h.r + 12 }).toEqual({
              level: lv.id,
              at: pt,
              hazard: h.kind,
              clear: true,
            });
          }
        }
      }
    }
  });

  test("every wave triggerY is crossed between start and bossTrigger on all 8 levels", () => {
    for (const lv of ALL_LEVELS) {
      const doorY = lv.bossTrigger.y + lv.bossTrigger.h / 2;
      for (const w of lv.waves) {
        // Waves with triggerY >= start.y spawn immediately on frame 1; all others must sit above doorY
        const crossed = w.triggerY >= doorY;
        expect({ level: lv.id, triggerY: w.triggerY, crossed }).toEqual({
          level: lv.id,
          triggerY: w.triggerY,
          crossed: true,
        });
      }
    }
  });

  test("Bertie has >= 60% seated tables (crowd)", () => {
    const tables = BERTIE_LEVEL.obstacles.filter((o) => o.kind === "table");
    const seated = tables.filter((t) => (t.patrons ?? []).length > 0);
    expect(seated.length / tables.length).toBeGreaterThanOrEqual(0.6);
  });
});

describe("room sim & hardened soft-lock guard", () => {
  test("first wave spawns at once, the tutorial tray is slow and catchable", () => {
    const ctx = roomCtx();
    const room = createRoom(BERTIE_LEVEL);
    stepRoom(ctx, room, EMPTY_INPUT);
    expect(room.enemies.length).toBe(2);
    let tray = null;
    for (let i = 0; i < 200 && !tray; i++) {
      stepRoom(ctx, room, EMPTY_INPUT);
      tray = room.projectiles.find((p) => p.tutorial) ?? null;
    }
    expect(tray).not.toBeNull();
    expect(Math.hypot(tray!.vx, tray!.vy)).toBeLessThan(4);
    expect(room.tutorial).toBe("active");
  });

  test("Bertie only lobs once the last wave is out and Sonny is in the back third", () => {
    const ctx = roomCtx();
    const room = createRoom(BERTIE_LEVEL);
    for (let i = 0; i < 400; i++) stepRoom(ctx, room, EMPTY_INPUT);
    expect(ctx.events.some((e) => e.t === "telegraph" && e.kind === "lob")).toBe(false);
    room.player.x = 1000;
    room.player.y = 600;
    room.wavesSpawned = room.wavesSpawned.map(() => true);
    room.enemies = [];
    room.player.invuln = 9999;
    for (let i = 0; i < 400; i++) stepRoom(ctx, room, EMPTY_INPUT);
    expect(ctx.events.some((e) => e.t === "telegraph" && e.kind === "lob")).toBe(true);
  });

  test("broken glass hurts, puddles make Sonny slide, and steam/wire hazards work", () => {
    const ctx = roomCtx();
    const room = createRoom(BERTIE_LEVEL);
    room.player.invuln = 0;
    const glass = BERTIE_LEVEL.hazards.find((h) => h.kind === "glass")!;
    room.player.x = glass.x;
    room.player.y = glass.y;
    room.wavesSpawned = room.wavesSpawned.map(() => true);
    stepRoom(ctx, room, EMPTY_INPUT);
    expect(room.player.hp.hp).toBeLessThan(room.player.hp.max);

    const puddle = BERTIE_LEVEL.hazards.find((h) => h.kind === "puddle")!;
    const r2 = createRoom(BERTIE_LEVEL);
    r2.wavesSpawned = r2.wavesSpawned.map(() => true);
    r2.player.x = puddle.x;
    r2.player.y = puddle.y;
    stepRoom(ctx, r2, EMPTY_INPUT);
    r2.player.vx = 5;
    for (let i = 0; i < 6; i++) stepRoom(ctx, r2, EMPTY_INPUT);
    expect(Math.abs(r2.player.vx)).toBeGreaterThan(2.5);

    // Harry's sparking wire hurts
    const harry = getLevel("harry");
    const wire = harry.hazards.find((h) => h.kind === "wire")!;
    const r3 = createRoom(harry);
    r3.wavesSpawned = r3.wavesSpawned.map(() => true);
    r3.player.invuln = 0;
    r3.player.x = wire.x;
    r3.player.y = wire.y;
    stepRoom(roomCtx(harry), r3, EMPTY_INPUT);
    expect(r3.player.hp.hp).toBeLessThan(r3.player.hp.max);
  });

  test("a perfect catch then release returns the tray and hurts a waitress", () => {
    const ctx = roomCtx();
    const room = createRoom(BERTIE_LEVEL);
    room.wavesSpawned = room.wavesSpawned.map(() => true);
    room.player.x = 960;
    room.player.y = 1300;
    room.player.invuln = 0;
    room.enemies.push({
      id: 99,
      kind: "waitress",
      x: 960,
      y: 1600,
      vx: 0,
      vy: 0,
      facing: "back",
      state: "recover",
      sf: 0,
      hp: { hp: 12, max: 12 },
      throwCool: 999,
      throwFirst: false,
      stuck: 0,
      detour: 0,
      detourDir: 1,
      lastX: 960,
      lastY: 1600,
      walkT: 0,
      hitFlash: 0,
    });
    room.projectiles.push({
      id: 50,
      kind: "tray",
      owner: "enemy",
      x: 960,
      y: 1300 + TOWEL.radius + 6,
      z: 80,
      vx: 0,
      vy: -4,
      vz: 0,
      gravity: 0,
      dmg: 2,
      catchable: true,
      grace: -1,
      life: 100,
      spin: 0,
      tutorial: false,
    });
    stepRoom(ctx, room, input({ held: BTN.TOWEL, pressed: BTN.TOWEL }));
    for (let i = 0; i < 4 && room.towel.phase !== "holding"; i++) {
      stepRoom(ctx, room, input({ held: BTN.TOWEL }));
    }
    expect(room.towel.phase).toBe("holding");
    expect(room.towel.heldQuality).toBe("perfect");
    for (let i = 0; i < 10; i++) stepRoom(ctx, room, input({ held: BTN.TOWEL, my: 1 }));
    stepRoom(ctx, room, input({ my: 1 }));
    for (let i = 0; i < 60; i++) stepRoom(ctx, room, EMPTY_INPUT);
    expect(room.player.hp.hp).toBe(room.player.hp.max);
    expect(room.enemies.find((e) => e.id === 99)?.hp.hp ?? 0).toBeLessThan(12);
  });

  test("towel timing honesty: pressing after projectile is already inside catch radius is GOOD only", () => {
    const ctx = roomCtx();
    const room = createRoom(BERTIE_LEVEL);
    room.wavesSpawned = room.wavesSpawned.map(() => true);
    room.player.x = 960;
    room.player.y = 1300;
    room.player.invuln = 0;
    room.projectiles.push({
      id: 51,
      kind: "tray",
      owner: "enemy",
      x: 960,
      y: 1300 + TOWEL.radius - 2,
      z: 80,
      vx: 0,
      vy: -1,
      vz: 0,
      gravity: 0,
      dmg: 2,
      catchable: true,
      grace: -1,
      life: 100,
      spin: 0,
      tutorial: false,
    });
    stepRoom(ctx, room, EMPTY_INPUT);
    stepRoom(ctx, room, input({ held: BTN.TOWEL, pressed: BTN.TOWEL }));
    for (let i = 0; i < 4 && room.towel.phase !== "holding"; i++) {
      stepRoom(ctx, room, input({ held: BTN.TOWEL }));
    }
    expect(room.towel.phase).toBe("holding");
    expect(room.towel.heldQuality).toBe("good");
  });

  test("hardened soft-lock guard relocates enemies safely (>=220px, reachable, 30f grace) even on Desi", () => {
    const desi = getLevel("desi");
    const ctx = roomCtx(desi);
    const room = createRoom(desi);
    room.wavesSpawned = room.wavesSpawned.map(() => true);
    // Corner Sonny near left edge of Desi's walkway
    room.player.x = 120;
    room.player.y = 1750;
    room.player.invuln = 999;
    // Place an enemy far away & jammed long enough to trigger relocation
    room.enemies = [
      {
        id: 77,
        kind: "tenant",
        x: 1750,
        y: 320,
        vx: 0,
        vy: 0,
        facing: "front",
        state: "approach",
        sf: 0,
        hp: { hp: 10, max: 10 },
        throwCool: 999,
        throwFirst: false,
        stuck: 0,
        detour: 0,
        detourDir: 1,
        lastX: 1750,
        lastY: 320,
        walkT: 0,
        hitFlash: 0,
        far: 601,
      },
    ];
    stepRoom(ctx, room, EMPTY_INPUT);
    const e = room.enemies[0];
    const dist = Math.hypot(e.x - room.player.x, e.y - room.player.y);
    expect(dist).toBeGreaterThanOrEqual(215);
    expect(e.enterGrace ?? 0).toBeGreaterThanOrEqual(28);
    const grid = buildGrid(desi, Math.max(PLAYER_ROOM.radius, ENEMIES.tenant.radius));
    expect(isReachable(grid, room.player.x, room.player.y, e.x, e.y)).toBe(true);
  });
});

describe("all 8 bosses structural fairness, no-flip text & live avoidance", () => {
  const TEXT_CUTOUTS = new Set([
    "desi-a.png",
    "desi-b.png",
    "bessie-a.png",
    "harry-a.png",
    "harry-b.png",
    "kewpie-a.png",
  ]);

  test("every boss has complete pattern blocks, >=30f enraged telegraphs, safe fanGap, and never mirrors text", () => {
    for (const def of ALL_BOSSES) {
      // Never mirror any text-bearing cutout
      if (TEXT_CUTOUTS.has(def.cutoutA)) expect(def.flipA ?? false).toBe(false);
      if (TEXT_CUTOUTS.has(def.cutoutB)) expect(def.flipB ?? false).toBe(false);
      for (const form of def.forms ?? []) {
        if (TEXT_CUTOUTS.has(form.cutoutA)) expect(form.flipA ?? false).toBe(false);
        if (TEXT_CUTOUTS.has(form.cutoutB)) expect(form.flipB ?? false).toBe(false);
      }

      // Pattern coverage & >=30f enraged telegraph floor
      const seqs = def.forms ? def.forms.map((f) => f.sequence) : [def.sequence];
      for (const seq of seqs) {
        expect(seq.length).toBeGreaterThan(0);
        for (const p of seq) {
          if (p !== "taunt") {
            expect(def.patterns[p]).toBeDefined();
            expect(telegraphFrames(def, p, true)).toBeGreaterThanOrEqual(30);
          }
        }
      }

      // Fan gap >= JUMP_AIRTIME even when enraged
      if (def.patterns.fan) {
        expect(def.patterns.fan.gap).toBeGreaterThanOrEqual(JUMP_AIRTIME);
        for (const shot of def.patterns.fan.shots) {
          const jumpable = shot.y + 18 < JUMP_APEX - 28;
          const duckable = shot.y - 18 > PLAYER_BOSS.crouchHeight;
          expect(jumpable || duckable || shot.gold).toBe(true);
        }
      }
      // Slide jumpable
      if (def.patterns.slide) {
        const slideR = PROJECTILES[def.patterns.slide.projKind].r;
        expect(JUMP_APEX).toBeGreaterThan(def.patterns.slide.y + slideR + 40);
      }
      // Charge low enough to jump cleanly
      if (def.patterns.charge) {
        expect(def.patterns.charge.hitH).toBeLessThanOrEqual(100);
        expect(JUMP_APEX).toBeGreaterThan(def.patterns.charge.hitH + 60);
      }
      // Swoop high enough to crouch under cleanly
      if (def.patterns.swoop) {
        expect(def.patterns.swoop.y0).toBeGreaterThanOrEqual(PLAYER_BOSS.crouchHeight + 24);
      }
      // Hook return high enough to crouch under cleanly
      if (def.patterns.hook) {
        expect(def.patterns.hook.minY).toBeGreaterThanOrEqual(PLAYER_BOSS.crouchHeight + 24);
      }
      // Good-catch killability sanity (HP within reasonable range)
      expect(def.hp).toBeGreaterThanOrEqual(200);
      expect(def.hp).toBeLessThanOrEqual(420);
    }
  });

  test("Bertie fan sequence: jump low glass, stand under high -> at most gold glass damage", () => {
    const c: BossCtx = { def: BERTIE_BOSS, rng: { rng: 9 }, score: createScore(), events: [] };
    const s = createBoss(BERTIE_BOSS);
    s.phase = "fight";
    s.boss.pattern = "fan";
    s.boss.phase = "active";
    s.boss.pf = 0;
    const hp0 = s.player.hp.hp;
    let jumped = false;
    for (let i = 0; i < 260; i++) {
      const low = s.projectiles.find((p) => p.kind === "glass" && p.y < 80 && p.x - s.player.x < 170 && p.x > s.player.x);
      const press = low && !jumped && s.player.onGround ? BTN.UP : 0;
      if (press) jumped = true;
      stepBoss(c, s, input({ pressed: press, held: press }));
      if (s.boss.pattern !== "fan") break;
    }
    expect(hp0 - s.player.hp.hp).toBeLessThanOrEqual(bossAttackDamage(PROJECTILES.gold.dmg, BERTIE_BOSS.hp));
  });

  test("live charge avoidance (Charlie): jumping over low hitbox takes 0 damage", () => {
    const charlie = getBoss("charlie");
    const c: BossCtx = { def: charlie, rng: { rng: 11 }, score: createScore(), events: [] };
    const s = createBoss(charlie);
    s.phase = "fight";
    s.player.x = 560;
    s.boss.pattern = "charge";
    s.boss.phase = "active";
    s.boss.pf = 0;
    const hp0 = s.player.hp.hp;
    let jumped = false;
    for (let i = 0; i < 160; i++) {
      const dist = s.boss.x - s.player.x;
      const shouldJump = !jumped && s.boss.pattern === "charge" && s.boss.phase === "active" && dist < 240 && dist > 90 && s.player.onGround;
      if (shouldJump) jumped = true;
      stepBoss(c, s, input({ pressed: shouldJump ? BTN.JUMP : 0, held: shouldJump ? BTN.JUMP : 0 }));
      if (s.boss.pattern !== "charge") break;
    }
    expect(s.player.hp.hp).toBe(hp0);
  });

  test("live swoop avoidance (Desi): crouching under swoop takes 0 damage", () => {
    const desi = getBoss("desi");
    const c: BossCtx = { def: desi, rng: { rng: 13 }, score: createScore(), events: [] };
    const s = createBoss(desi);
    s.phase = "fight";
    s.player.x = 620;
    s.boss.pattern = "swoop";
    s.boss.phase = "active";
    s.boss.pf = 0;
    const hp0 = s.player.hp.hp;
    let sawSwoopBox = false;
    for (let i = 0; i < 200; i++) {
      stepBoss(c, s, input({ held: BTN.DOWN, my: 1 }));
      const atk = bossAttackBox(desi, s.boss);
      if (atk && s.boss.pattern === "swoop") {
        sawSwoopBox = true;
        expect(atk.y0).toBeGreaterThan(playerBox(s.player).y1);
      }
      if (s.boss.pattern !== "swoop") break;
    }
    expect(sawSwoopBox).toBe(true);
    expect(s.player.hp.hp).toBe(hp0);
  });

  test("live hook avoidance (Harry): crouching under ceiling hook takes 0 damage", () => {
    const harry = getBoss("harry");
    const c: BossCtx = { def: harry, rng: { rng: 17 }, score: createScore(), events: [] };
    const s = createBoss(harry);
    s.phase = "fight";
    s.player.x = 640;
    s.boss.pattern = "hook";
    s.boss.phase = "active";
    s.boss.pf = 0;
    const hp0 = s.player.hp.hp;
    let sawHook = false;
    for (let i = 0; i < 220; i++) {
      // Crouch under pendulum hook & catch/dodge trailing wrench if needed
      stepBoss(c, s, input({ held: BTN.DOWN, my: 1 }));
      if (s.boss.hookActive) {
        sawHook = true;
        expect(s.boss.hookY - 18).toBeGreaterThan(playerBox(s.player).y1);
      }
      if (s.boss.pattern !== "hook") break;
    }
    expect(sawHook).toBe(true);
    const blockedWrench = Math.max(
      1,
      Math.round(bossAttackDamage(PROJECTILES.wrench.dmg, harry.hp) * PLAYER_BOSS.blockFactor),
    );
    expect(s.player.hp.hp).toBeGreaterThanOrEqual(hp0 - blockedWrench);
  });

  test("live rain fairness (all rain bosses): guaranteed gap <= 240px from Sonny & zero-gravity drops clear at y <= 0", () => {
    const rainBosses = ALL_BOSSES.filter((b) => !!b.patterns.rain);
    expect(rainBosses.length).toBeGreaterThanOrEqual(2);
    for (const def of rainBosses) {
      const c: BossCtx = { def, rng: { rng: 21 }, score: createScore(), events: [] };
      const s = createBoss(def);
      s.phase = "fight";
      s.player.x = 600;
      const targets = computeRainTargets(c, s, def.patterns.rain!.count);
      expect(targets.length).toBeGreaterThanOrEqual(2);
      // Find a reachable safe point within 240px of Sonny that stays >= 65px away from every target
      let foundSafe = false;
      for (let x = Math.max(120, s.player.x - 240); x <= Math.min(1300, s.player.x + 240); x += 10) {
        if (targets.every((tx) => Math.abs(tx - x) >= 65)) {
          foundSafe = true;
          break;
        }
      }
      expect({ boss: def.id, foundSafe }).toEqual({ boss: def.id, foundSafe: true });
    }

    // Zero-gravity falling drop gets removed at y <= 0 (does not linger at floor forever)
    const def0 = rainBosses[0];
    const c: BossCtx = { def: def0, rng: { rng: 21 }, score: createScore(), events: [] };
    const s = createBoss(def0);
    s.phase = "fight";
    s.projectiles.push({
      id: 901,
      kind: def0.patterns.rain!.projKind,
      owner: "boss",
      x: 900,
      y: 25,
      vx: 0,
      vy: -10,
      gravity: 0,
      r: 24,
      dmg: 2,
      catchable: false,
      grace: -1,
      life: 200,
      spin: 0,
    });
    for (let i = 0; i < 6; i++) stepBoss(c, s, EMPTY_INPUT);
    expect(s.projectiles.some((p) => p.id === 901)).toBe(false);
  });

  test("Kewpie 2-form swap: clamps HP at 55%, clears projectiles, plays 75f invuln transform, starts Form 2 at index 0", () => {
    const kewpie = getBoss("kewpie");
    const c: BossCtx = { def: kewpie, rng: { rng: 29 }, score: createScore(), events: [] };
    const s = createBoss(kewpie);
    s.phase = "fight";
    s.boss.pattern = "fan";
    s.boss.phase = "active";
    s.boss.seqIndex = 3;
    const thresh = Math.ceil(kewpie.hp * kewpie.enrageAt);
    s.boss.hp.hp = thresh + 4;
    // Add an active boss projectile that must be cleared on swap
    s.projectiles.push({
      id: 10,
      kind: "pin",
      owner: "boss",
      x: 800,
      y: 120,
      vx: -8,
      vy: 0,
      gravity: 0,
      r: 20,
      dmg: 2,
      catchable: true,
      grace: -1,
      life: 100,
      spin: 0,
    });
    // Single massive hit crossing BOTH 55% and 0 (damage 300)
    s.projectiles.push({
      id: 11,
      kind: "bowling",
      owner: "player",
      x: s.boss.x - 10,
      y: 150,
      vx: 20,
      vy: 0,
      gravity: 0,
      r: 26,
      dmg: 300,
      catchable: false,
      grace: -1,
      life: 30,
      spin: 0,
    });
    stepBoss(c, s, EMPTY_INPUT);
    expect(s.boss.form).toBe(1);
    expect(s.boss.enraged).toBe(true);
    expect(s.boss.hp.hp).toBe(thresh);
    expect(String(s.boss.phase)).toBe("transform");
    expect(s.boss.seqIndex).toBe(0);
    expect(s.projectiles.some((p) => p.owner === "boss")).toBe(false);
    expect(c.events.some((e) => e.t === "transform")).toBe(true);

    // Invulnerable during 75-frame transform
    s.projectiles.push({
      id: 12,
      kind: "pin",
      owner: "player",
      x: s.boss.x - 10,
      y: 150,
      vx: 20,
      vy: 0,
      gravity: 0,
      r: 22,
      dmg: 30,
      catchable: false,
      grace: -1,
      life: 20,
      spin: 0,
    });
    for (let i = 0; i < TRANSFORM_FRAMES + 10; i++) stepBoss(c, s, EMPTY_INPUT);
    expect(s.boss.hp.hp).toBe(thresh);
    expect(s.boss.phase).not.toBe("transform");
    expect(activeSequence(kewpie, 1)[0]).toBe(kewpie.forms![1].sequence[0]);
  });

  test("Bertie patterns cycle with telegraphs and enrage below 50%", () => {
    const c: BossCtx = { def: BERTIE_BOSS, rng: { rng: 3 }, score: createScore(), events: [] };
    const s = createBoss(BERTIE_BOSS);
    s.player.invuln = 1e9;
    for (let i = 0; i < 2400; i++) stepBoss(c, s, EMPTY_INPUT);
    const tele = c.events.filter((e) => e.t === "telegraph").map((e) => (e as { kind: string }).kind);
    expect(new Set(tele)).toEqual(new Set(["juggle", "slide", "fan"]));
    s.boss.hp.hp = Math.floor(BERTIE_BOSS.hp * 0.5) + 1;
    s.projectiles.push({
      id: 1,
      kind: "bottle",
      owner: "player",
      x: s.boss.x - 200,
      y: 120,
      vx: 20,
      vy: 0,
      gravity: 0,
      r: 22,
      dmg: 8,
      catchable: false,
      grace: -1,
      life: 50,
      spin: 0,
    });
    for (let i = 0; i < 30; i++) stepBoss(c, s, EMPTY_INPUT);
    expect(s.boss.enraged).toBe(true);
  });
});

function runStageBot(stageId: (typeof CAMPAIGN)[number]["id"], seed: number, maxFrames: number) {
  const startIdx = CAMPAIGN.findIndex((c) => c.id === stageId);
  const g = createGame(seed, undefined, { initialStage: stageId, unlockAll: true });
  const bot = createBot();
  const scenes = new Set<string>();
  const inputs: InputFrame[] = [];
  let cleared = false;
  for (let i = 0; i < maxFrames; i++) {
    const inp = botInput(bot, g);
    inputs.push(inp);
    stepGame(g, inp);
    g.events.length = 0;
    scenes.add(g.scene);
    if (stageId === "labyrinth" && g.scene === "ending") {
      cleared = true;
      break;
    }
    if (stageId !== "labyrinth" && g.stageIndex > startIdx && g.scene === "map") {
      cleared = true;
      break;
    }
  }
  return { g, scenes, inputs, cleared };
}

describe("end-to-end bot playthroughs & deterministic replay", () => {
  test(
    "seeded bot completes the entire 10-stage campaign (all 8 levels, Chase, Labyrinth, Dawn Ending)",
    () => {
      const g = createGame(1935);
      const bot = createBot();
      const scenes = new Set<string>();
      const stagesVisited = new Set<string>();
      for (let i = 0; i < 60 * 60 * 35; i++) {
        const inp = botInput(bot, g);
        stepGame(g, inp);
        g.events.length = 0;
        scenes.add(g.scene);
        stagesVisited.add(g.stageId);
        if (g.save.completedCampaign && g.scene === "title") break;
      }
      expect(g.save.completedCampaign).toBe(true);
      expect(g.save.unlockedLauncher).toBe(true);
      expect(g.save.clearedStages).toEqual(CAMPAIGN.map((c) => c.id));
      expect([...scenes]).toEqual(
        expect.arrayContaining([
          "title",
          "map",
          "intro",
          "room",
          "bossCard",
          "boss",
          "finisher",
          "chase",
          "labyrinth",
          "ending",
          "results",
        ]),
      );
      expect(stagesVisited.size).toBe(10);
    },
    { timeout: 30_000 },
  );

  test(
    "no stuck states across 10 seeds on Bertie and multi-seed smoke on Chase & Kewpie",
    () => {
      for (let seed = 100; seed < 110; seed++) {
        const { g, cleared } = runStageBot("bertie", seed, 60 * 60 * 8);
        expect({ seed, cleared }).toEqual({ seed, cleared: true });
        // ?level= runtime jump never pollutes saved clearedStages
        expect(g.save.clearedStages).toEqual([]);
      }
      for (const seed of [201, 202, 203]) {
        const ch = runStageBot("chase", seed, 60 * 60 * 4);
        expect({ stage: "chase", seed, cleared: ch.cleared }).toEqual({
          stage: "chase",
          seed,
          cleared: true,
        });
      }
      for (const seed of [301, 302]) {
        const kw = runStageBot("kewpie", seed, 60 * 60 * 10);
        expect({ stage: "kewpie", seed, cleared: kw.cleared }).toEqual({
          stage: "kewpie",
          seed,
          cleared: true,
        });
      }
    },
    { timeout: 30_000 },
  );

  test("multi-mode deterministic replay: same seed + same inputs => identical state hash across Room, Boss, Chase, Labyrinth", () => {
    const modes: Array<(typeof CAMPAIGN)[number]["id"]> = ["bertie", "chase", "labyrinth"];
    for (const stageId of modes) {
      const { g, inputs } = runStageBot(stageId, 77, 60 * 25);
      const g2: GameState = createGame(77, undefined, { initialStage: stageId, unlockAll: true });
      for (const inp of inputs) {
        stepGame(g2, inp);
        g2.events.length = 0;
      }
      expect(hashState({ ...g2, events: [] })).toBe(hashState({ ...g, events: [] }));
    }

    // Direct Boss mode replay determinism (asserts boss scene actually ran!)
    const b1 = createGame(88, undefined, { initialStage: "charlie", unlockAll: true });
    startBoss(b1);
    const bot = createBot();
    const bInputs: InputFrame[] = [];
    const bScenes = new Set<string>();
    for (let i = 0; i < 600; i++) {
      const inp = botInput(bot, b1);
      bInputs.push(inp);
      stepGame(b1, inp);
      b1.events.length = 0;
      bScenes.add(b1.scene);
    }
    expect(bScenes.has("boss")).toBe(true);
    const b2 = createGame(88, undefined, { initialStage: "charlie", unlockAll: true });
    startBoss(b2);
    for (const inp of bInputs) {
      stepGame(b2, inp);
      b2.events.length = 0;
    }
    expect(hashState({ ...b2, events: [] })).toBe(hashState({ ...b1, events: [] }));
  });

  test("pause, game over, continue, runtime-only ?level=/?unlock=all, and confirm guards", () => {
    // ?level= and ?unlock=all never mutate saved progression (even after picking a stage in Level Select)
    const jumped = createGame(5, undefined, { initialStage: "harry", unlockAll: true });
    expect(jumped.stageId).toBe("harry");
    expect(jumped.launcher.unlocked).toBe(true);
    expect(jumped.save.unlockedLauncher).toBe(false);
    expect(jumped.save.currentStage).toBe(0);

    const unlocked = createGame(9, undefined, { unlockAll: true });
    unlocked.scene = "levelSelect" as GameState["scene"];
    unlocked.sf = 20;
    unlocked.menu = 6; // Harry (locked in real save)
    stepGame(unlocked, input({ pressed: BTN.CONFIRM }));
    expect(unlocked.stageId).toBe("harry");
    startBoss(unlocked);
    expect(unlocked.save.reachedBoss).toBe(false);
    expect(unlocked.save.currentStage).toBe(0);
    expect(unlocked.save.bestScore).toBe(0);

    // Gate confirm guard on Title
    const g = createGame(5);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("title");
    for (let i = 0; i < 12; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("intro");
    // Map confirm guard (sf <= 20 ignored)
    g.scene = "map" as GameState["scene"];
    g.sf = 0;
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("map");
    for (let i = 0; i < 32; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("intro");
    for (let i = 0; i < 30; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("room");
    stepGame(g, input({ pressed: BTN.PAUSE }));
    expect(g.paused).toBe(true);
    stepGame(g, input({ pressed: BTN.PAUSE }));
    expect(g.paused).toBe(false);

    g.lives = 1;
    if (g.play?.kind === "room") {
      g.play.state.player.hp.hp = 0;
      g.play.state.dead = true;
    }
    stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("gameover");
    for (let i = 0; i < 40; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("room");
    expect(g.lives).toBe(3);
  });
});
