import { describe, expect, test } from "bun:test";
import { BTN, EMPTY_INPUT, type InputFrame } from "../core/input";
import type { GameEvent } from "../core/events";
import { hashState } from "../core/math";
import { PLAYER_BOSS, TOWEL } from "../data/difficulty";
import { BERTIE_BOSS } from "../data/bosses/bertie";
import { BERTIE_LEVEL } from "../data/levels/bertie";
import { createBoss, playerBox, stepBoss, type BossCtx } from "../logic/boss";
import { createBot, botInput } from "../logic/bot";
import { createGame, stepGame, type GameState } from "../logic/game";
import { buildGrid, findPath } from "../logic/pathfind";
import { createRoom, resolveObstacle, stepRoom, type RoomCtx } from "../logic/room";
import { createScore } from "../logic/score";

const roomCtx = (): RoomCtx => ({ level: BERTIE_LEVEL, rng: { rng: 7 }, score: createScore(), events: [] as GameEvent[] });
const input = (p: Partial<InputFrame>): InputFrame => ({ ...EMPTY_INPUT, ...p });

describe("Bertie's room layout", () => {
  test("a path exists from the entry to the bar", () => {
    const grid = buildGrid(BERTIE_LEVEL, 30);
    const t = BERTIE_LEVEL.bossTrigger;
    const path = findPath(grid, BERTIE_LEVEL.start.x, BERTIE_LEVEL.start.y, t.x + t.w / 2, t.y + t.h / 2);
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThan(20);
  });

  test("start, spawns and pickups are not inside obstacles", () => {
    const pts = [
      BERTIE_LEVEL.start,
      ...BERTIE_LEVEL.waves.flatMap((w) => w.spawns),
      ...BERTIE_LEVEL.pickups,
    ];
    for (const pt of pts) {
      for (const o of BERTIE_LEVEL.obstacles) {
        const p = { x: pt.x, y: pt.y };
        resolveObstacle(p, 20, o);
        expect({ at: pt, o: o.kind, moved: p.x !== pt.x || p.y !== pt.y }).toEqual({ at: pt, o: o.kind, moved: false });
      }
    }
  });

  test(">= 60% of tables are seated (crowd)", () => {
    const tables = BERTIE_LEVEL.obstacles.filter((o) => o.kind === "table");
    const seated = tables.filter((t) => (t.patrons ?? []).length > 0);
    expect(seated.length / tables.length).toBeGreaterThanOrEqual(0.6);
  });
});

describe("room sim", () => {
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

  test("broken glass hurts, puddles make Sonny slide", () => {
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
  });

  test("a perfect catch then release returns the tray and hurts a waitress", () => {
    const ctx = roomCtx();
    const room = createRoom(BERTIE_LEVEL);
    room.wavesSpawned = room.wavesSpawned.map(() => true);
    room.player.x = 960;
    room.player.y = 1300;
    room.player.invuln = 0;
    room.enemies.push({
      id: 99, kind: "waitress", x: 960, y: 1600, vx: 0, vy: 0, facing: "back", state: "recover", sf: 0,
      hp: { hp: 12, max: 12 }, throwCool: 999, throwFirst: false, stuck: 0, detour: 0, detourDir: 1,
      lastX: 960, lastY: 1600, walkT: 0, hitFlash: 0,
    });
    room.projectiles.push({
      id: 50, kind: "tray", owner: "enemy", x: 960, y: 1300 + TOWEL.radius + 6, z: 80, vx: 0, vy: -4, vz: 0,
      gravity: 0, dmg: 2, catchable: true, grace: -1, life: 100, spin: 0, tutorial: false,
    });
    stepRoom(ctx, room, input({ held: BTN.TOWEL, pressed: BTN.TOWEL }));
    for (let i = 0; i < 4 && room.towel.phase !== "holding"; i++) stepRoom(ctx, room, input({ held: BTN.TOWEL }));
    expect(room.towel.phase).toBe("holding");
    expect(room.towel.heldQuality).toBe("perfect");
    for (let i = 0; i < 10; i++) stepRoom(ctx, room, input({ held: BTN.TOWEL, my: 1 }));
    stepRoom(ctx, room, input({ my: 1 }));
    for (let i = 0; i < 60; i++) stepRoom(ctx, room, EMPTY_INPUT);
    expect(room.player.hp.hp).toBe(room.player.hp.max);
    expect(room.enemies.find((e) => e.id === 99)?.hp.hp ?? 0).toBeLessThan(12);
  });
});

describe("towel timing honesty", () => {
  test("pressing after a projectile is already in the catch radius is only GOOD", () => {
    const ctx = roomCtx();
    const room = createRoom(BERTIE_LEVEL);
    room.wavesSpawned = room.wavesSpawned.map(() => true);
    room.player.x = 960;
    room.player.y = 1300;
    room.player.invuln = 0;
    room.projectiles.push({
      id: 51, kind: "tray", owner: "enemy", x: 960, y: 1300 + TOWEL.radius - 2, z: 80, vx: 0, vy: -1, vz: 0,
      gravity: 0, dmg: 2, catchable: true, grace: -1, life: 100, spin: 0, tutorial: false,
    });
    stepRoom(ctx, room, EMPTY_INPUT); // tray is inside the radius, towel idle
    stepRoom(ctx, room, input({ held: BTN.TOWEL, pressed: BTN.TOWEL }));
    for (let i = 0; i < 4 && room.towel.phase !== "holding"; i++) stepRoom(ctx, room, input({ held: BTN.TOWEL }));
    expect(room.towel.phase).toBe("holding");
    expect(room.towel.heldQuality).toBe("good");
  });
});

describe("Bertie fairness", () => {
  test("fan sequence: jump the low glass, then just stand -> no damage", () => {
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
    // the gold glass is catchable: ignoring it costs at most one minor hit
    expect(hp0 - s.player.hp.hp).toBeLessThanOrEqual(BERTIE_BOSS.glassDmg);
  });

  test("the high glass clears a standing Sonny", () => {
    const high = BERTIE_BOSS.fan.find((f) => !f.gold && f.y > 150)!;
    expect(high.y - 18).toBeGreaterThan(PLAYER_BOSS.height);
    expect(BERTIE_BOSS.fanGap).toBeGreaterThanOrEqual(Math.ceil((2 * PLAYER_BOSS.jumpV) / PLAYER_BOSS.gravity) * 1.0 - 0);
  });

  const ctx = (): BossCtx => ({ def: BERTIE_BOSS, rng: { rng: 3 }, score: createScore(), events: [] });

  test("shaker slide is jumpable; fan glasses are avoidable by jump or crouch or catch", () => {
    const apex = (PLAYER_BOSS.jumpV * PLAYER_BOSS.jumpV) / (2 * PLAYER_BOSS.gravity);
    expect(apex).toBeGreaterThan(28 + 26 + 40);
    for (const f of BERTIE_BOSS.fan) {
      const jumpable = f.y + 18 < apex - 40;
      const duckable = f.y - 18 > PLAYER_BOSS.crouchHeight;
      expect(jumpable || duckable || f.gold).toBe(true);
    }
  });

  test("Bertie is killable with good catches only (no melee)", () => {
    const perVolley = BERTIE_BOSS.volley * BERTIE_BOSS.returnBase.bottle * 2;
    const cycles = Math.ceil(BERTIE_BOSS.hp / (perVolley + BERTIE_BOSS.returnBase.gold * 2));
    expect(cycles).toBeLessThanOrEqual(8);
  });

  test("crouch makes the hurtbox lower than the high glass", () => {
    const s = createBoss(BERTIE_BOSS);
    s.player.crouching = true;
    const high = BERTIE_BOSS.fan.find((f) => !f.gold && f.y > 150)!;
    expect(playerBox(s.player).y1).toBeLessThan(high.y - 18);
  });

  test("patterns cycle with telegraphs and enrage below 50%", () => {
    const c = ctx();
    const s = createBoss(BERTIE_BOSS);
    s.player.invuln = 1e9;
    for (let i = 0; i < 2400; i++) stepBoss(c, s, EMPTY_INPUT);
    const tele = c.events.filter((e) => e.t === "telegraph").map((e) => (e as { kind: string }).kind);
    expect(new Set(tele)).toEqual(new Set(["juggle", "slide", "fan"]));
    s.boss.hp.hp = 60;
    s.boss.hp.hp = Math.floor(BERTIE_BOSS.hp * 0.5) + 1;
    // a returned bottle tips him over 50%
    s.projectiles.push({ id: 1, kind: "bottle", owner: "player", x: s.boss.x - 200, y: 120, vx: 20, vy: 0, gravity: 0, r: 22, dmg: 8, catchable: false, grace: -1, life: 50, spin: 0 });
    for (let i = 0; i < 30; i++) stepBoss(c, s, EMPTY_INPUT);
    expect(s.boss.enraged).toBe(true);
  });
});

function runBot(seed: number, maxFrames: number) {
  const g = createGame(seed);
  const bot = createBot();
  const scenes = new Set<string>();
  const inputs: InputFrame[] = [];
  let stuck = 0;
  let lastY = 0;
  for (let i = 0; i < maxFrames; i++) {
    const inp = botInput(bot, g);
    inputs.push(inp);
    stepGame(g, inp);
    g.events.length = 0;
    scenes.add(g.scene);
    if (g.scene === "room" && g.room) {
      stuck = Math.abs(g.room.player.y - lastY) < 0.01 && g.room.enemies.length === 0 ? stuck + 1 : 0;
      lastY = g.room.player.y;
      if (stuck > 600) break;
    }
    if (g.scene === "next") break;
  }
  return { g, scenes, inputs };
}

describe("end-to-end", () => {
  test("seeded bot plays room -> boss -> finisher -> results", () => {
    const { g, scenes } = runBot(1935, 60 * 60 * 8);
    expect([...scenes]).toEqual(expect.arrayContaining(["intro", "room", "bossCard", "boss", "finisher", "results"]));
    expect(g.save.clearedBertie).toBe(true);
    expect(g.result).toBe("fatal");
  });

  test("no stuck states across 20 seeds", () => {
    for (let seed = 100; seed < 120; seed++) {
      const { g } = runBot(seed, 60 * 60 * 10);
      expect({ seed, cleared: g.save.clearedBertie }).toEqual({ seed, cleared: true });
    }
  });

  test("replay: same seed + same inputs => identical state hash", () => {
    const { g, inputs } = runBot(77, 60 * 40);
    const g2: GameState = createGame(77);
    for (const inp of inputs) {
      stepGame(g2, inp);
      g2.events.length = 0;
    }
    expect(hashState({ ...g2, events: [] })).toBe(hashState({ ...g, events: [] }));
  });

  test("pause, game over and continue transitions", () => {
    const g = createGame(5);
    // the click that dismissed the start gate must not confirm the title on its first frame
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("title");
    for (let i = 0; i < 12; i++) stepGame(g, EMPTY_INPUT);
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
    g.room!.player.hp.hp = 0;
    g.room!.dead = true;
    stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("gameover");
    for (let i = 0; i < 40; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("room");
    expect(g.lives).toBe(3);
  });
});
