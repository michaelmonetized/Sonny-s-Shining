/**
 * Room mode: straight-on front-facing playfield (GDD §4.1 "Diner Dash perspective").
 * Generalized over LevelDef for all 8 levels. DOM-free and deterministic.
 */
import { emit, type GameEvent } from "../core/events";
import { BTN, has, type InputFrame } from "../core/input";
import { approach, circleRect, clamp, dist } from "../core/math";
import { nextRandom, randInt } from "../core/rng";
import {
  DMG_MINOR,
  HEAL_HOTDOG,
  HEAL_PIE,
  HURT_IFRAMES,
  LAUNCHER,
  PLAYER_ROOM as P,
  RETURN_MULT,
  TOWEL,
} from "../data/difficulty";
import { ENEMIES } from "../data/enemies";
import { PROJECTILES } from "../data/projectiles";
import type { BossId, EnemyKind, HazardKind, LevelDef, Obstacle, ProjKind } from "../data/types";
import { aimVector, createFacingState, facingFor, stepFacing, type Facing, type FacingState } from "./facing";
import { createHealth, damage, heal, isDead, type Health } from "./health";
import { addLauncherCharge, canFireLauncher, type LauncherState } from "./launcher";
import { buildGrid, isReachable, type NavGrid } from "./pathfind";
import { FLOOR_SY } from "./projection";
import { addFlat, addHit, breakCombo, type ScoreState } from "./score";
import { clearHeld, createTowel, resolveCatch, stepTowel, tryCatch, type TowelState } from "./towel";

export const VIEW_W = 1920;
export const VIEW_H = 1080;

export type PlayerState = "idle" | "walk" | "light" | "heavy" | "dodge" | "hurt" | "throw";
export type EnemyState = "approach" | "windup" | "swing" | "recover" | "throwWind" | "hurt" | "ko";

/** Deterministic 8-direction probe unit vectors (no Math.sin/cos in sim state). */
const PROBE_DIRS: readonly [number, number][] = [
  [1, 0],
  [0.7071, 0.7071],
  [0, 1],
  [-0.7071, 0.7071],
  [-1, 0],
  [-0.7071, -0.7071],
  [0, -1],
  [0.7071, -0.7071],
];
const PROBE_RADII = [320, 260, 225] as const;

/** Deterministic 32-entry periodic yacht sway lookup (-1..1). */
const SWAY_LUT: readonly number[] = [
  0, 0.195, 0.383, 0.556, 0.707, 0.831, 0.924, 0.981,
  1, 0.981, 0.924, 0.831, 0.707, 0.556, 0.383, 0.195,
  0, -0.195, -0.383, -0.556, -0.707, -0.831, -0.924, -0.981,
  -1, -0.981, -0.924, -0.831, -0.707, -0.556, -0.383, -0.195,
];

export type { LauncherState };

export const LOCO_GRACE_TICKS = 3;

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  facingState: FacingState;
  locoGrace: number;
  aimX: number;
  aimY: number;
  state: PlayerState;
  sf: number;
  invuln: number;
  dodgeCool: number;
  hitIds: number[];
  hp: Health;
  onPuddle: boolean;
  walkT: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  state: EnemyState;
  sf: number;
  hp: Health;
  throwCool: number;
  throwFirst: boolean;
  stuck: number;
  detour: number;
  detourDir: number;
  lastX: number;
  lastY: number;
  walkT: number;
  hitFlash: number;
  far?: number;
  /** frames of non-attacking entry grace after soft-lock relocation */
  enterGrace?: number;
}

export interface Projectile {
  id: number;
  kind: ProjKind;
  owner: "enemy" | "player";
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  dmg: number;
  catchable: boolean;
  pierce?: boolean;
  hitIds?: number[];
  grace: number;
  life: number;
  spin: number;
  tutorial: boolean;
  inside?: number;
}

export interface Hazard {
  kind: HazardKind;
  x: number;
  y: number;
  r: number;
  /** -1 = permanent */
  life: number;
  period?: number;
  phase?: number;
}

export interface Pickup {
  id: number;
  kind: "hotdog" | "pie";
  x: number;
  y: number;
  life: number;
}

export interface RoomState {
  levelId: BossId;
  frame: number;
  player: Player;
  towel: TowelState;
  enemies: Enemy[];
  projectiles: Projectile[];
  hazards: Hazard[];
  pickups: Pickup[];
  dancerPhase: number[];
  wavesSpawned: boolean[];
  lobCool: number;
  lobWind: number;
  cam: { x: number; y: number };
  hitstop: number;
  tutorial: "pending" | "active" | "done";
  tutorialFrames: number;
  message: { text: string; frames: number } | null;
  done: boolean;
  dead: boolean;
  nextId: number;
  kills: number;
  catches: number;
  perfects: number;
}

export interface RoomCtx {
  level: LevelDef;
  rng: { rng: number };
  score: ScoreState;
  events: GameEvent[];
  launcher?: LauncherState;
}

const navCache = new Map<string, NavGrid>();
function navFor(level: LevelDef, radius: number): NavGrid {
  const key = `${level.id}:${radius}`;
  let g = navCache.get(key);
  if (!g) {
    g = buildGrid(level, radius);
    navCache.set(key, g);
  }
  return g;
}

export function isSteamActive(h: Hazard, frame: number): boolean {
  if (h.kind !== "steam") return false;
  const period = h.period ?? 180;
  const t = (frame + (h.phase ?? 0)) % period;
  return t >= period - 50;
}

export function isSteamWarning(h: Hazard, frame: number): boolean {
  if (h.kind !== "steam") return false;
  const period = h.period ?? 180;
  const t = (frame + (h.phase ?? 0)) % period;
  return t >= period - 80 && t < period - 50;
}

export { addLauncherCharge };

export function createRoom(level: LevelDef, hp?: Health): RoomState {
  const player: Player = {
    x: level.start.x,
    y: level.start.y,
    vx: 0,
    vy: 0,
    facing: "back",
    facingState: createFacingState("back"),
    locoGrace: 0,
    aimX: 0,
    aimY: -1,
    state: "idle",
    sf: 0,
    invuln: 90,
    dodgeCool: 0,
    hitIds: [],
    hp: hp ?? createHealth(),
    onPuddle: false,
    walkT: 0,
  };
  const hasTutorial = level.waves.some((w) => w.spawns.some((s) => s.throwFirst));
  const room: RoomState = {
    levelId: level.id,
    frame: 0,
    player,
    towel: createTowel(),
    enemies: [],
    projectiles: [],
    hazards: level.hazards.map((h) => ({ ...h, life: -1 })),
    pickups: level.pickups.map((p, i) => ({ id: 1000 + i, ...p, life: -1 })),
    dancerPhase: level.dancers.map((d) => d.phase),
    wavesSpawned: level.waves.map(() => false),
    lobCool: 90,
    lobWind: 0,
    cam: { x: 0, y: 0 },
    hitstop: 0,
    tutorial: hasTutorial ? "pending" : "done",
    tutorialFrames: 0,
    message: null,
    done: false,
    dead: false,
    nextId: 1,
    kills: 0,
    catches: 0,
    perfects: 0,
  };
  room.cam.y = cameraTarget(level, room);
  return room;
}

export function maxCamY(level: LevelDef) {
  return Math.max(0, level.wallBase + level.depth * FLOOR_SY - VIEW_H);
}

function cameraTarget(level: LevelDef, room: RoomState) {
  const p = room.player;
  const sy = level.wallBase + p.y * FLOOR_SY + p.vy * FLOOR_SY * 18;
  return clamp(sy - VIEW_H * 0.58, 0, maxCamY(level));
}

/** Dancer world positions for this frame (also used by the renderer). */
export function dancerPositions(level: LevelDef, room: RoomState) {
  return level.dancers.map((d, i) => ({
    x: d.cx + Math.cos(room.dancerPhase[i]) * d.rx,
    y: d.cy + Math.sin(room.dancerPhase[i]) * d.ry,
    phase: room.dancerPhase[i],
  }));
}

function pushOut(level: LevelDef, room: RoomState, a: { x: number; y: number }, r: number) {
  for (const o of level.obstacles) resolveObstacle(a, r, o);
  for (const d of dancerPositions(level, room)) {
    const dd = dist(a.x, a.y, d.x, d.y);
    const min = r + 40;
    if (dd < min && dd > 0.001) {
      a.x = d.x + ((a.x - d.x) / dd) * min;
      a.y = d.y + ((a.y - d.y) / dd) * min;
    }
  }
  a.x = clamp(a.x, r, level.width - r);
  a.y = clamp(a.y, r + 4, level.depth - r);
}

export function resolveObstacle(a: { x: number; y: number }, r: number, o: Obstacle) {
  if (o.shape === "circle") {
    const rr = (o.r ?? 0) + r;
    const dx = a.x - o.x;
    const dy = a.y - o.y;
    const d = Math.hypot(dx, dy);
    if (d < rr) {
      if (d < 0.001) {
        a.y = o.y + rr;
      } else {
        a.x = o.x + (dx / d) * rr;
        a.y = o.y + (dy / d) * rr;
      }
    }
    return;
  }
  const push = circleRect(a.x, a.y, r, o.x, o.y, o.w ?? 0, o.h ?? 0);
  if (push) {
    a.x += push.x;
    a.y += push.y;
  }
}

function spawnWave(ctx: RoomCtx, room: RoomState, i: number) {
  room.wavesSpawned[i] = true;
  for (const s of ctx.level.waves[i].spawns) {
    const def = ENEMIES[s.enemy];
    const th = def.throw;
    room.enemies.push({
      id: room.nextId++,
      kind: s.enemy,
      x: s.x,
      y: s.y,
      vx: 0,
      vy: 0,
      facing: "front",
      state: "approach",
      sf: 0,
      hp: createHealth(1, def.hp),
      throwCool: th ? (s.throwFirst ? 30 : randInt(ctx.rng, 60, th.cooldown)) : 999999,
      throwFirst: !!s.throwFirst,
      stuck: 0,
      detour: 0,
      detourDir: 1,
      lastX: s.x,
      lastY: s.y,
      walkT: 0,
      hitFlash: 0,
    });
  }
  if (i > 0) emit(ctx, { t: "announce", text: i === ctx.level.waves.length - 1 ? "LAST ROUND!" : "HERE THEY COME!" });
}

function hurtPlayer(ctx: RoomCtx, room: RoomState, amount: number, fromX: number, fromY: number) {
  const p = room.player;
  if (p.invuln > 0) return;
  if (p.state === "dodge" && p.sf >= P.dodgeIframes[0] && p.sf <= P.dodgeIframes[1]) return;
  damage(p.hp, amount);
  p.invuln = HURT_IFRAMES;
  p.state = "hurt";
  p.sf = 0;
  p.locoGrace = 0;
  const d = Math.max(1, dist(p.x, p.y, fromX, fromY));
  p.vx = ((p.x - fromX) / d) * 7;
  p.vy = ((p.y - fromY) / d) * 7;
  if (room.towel.phase === "holding") clearHeld(room.towel);
  room.towel.phase = "idle";
  breakCombo(ctx.score);
  room.hitstop = 5;
  emit(ctx, { t: "hurt", x: p.x, y: p.y });
  if (isDead(p.hp)) room.dead = true;
}

function hitEnemy(
  ctx: RoomCtx,
  room: RoomState,
  e: Enemy,
  amount: number,
  dx: number,
  dy: number,
  power: number,
  grantLauncherCharge = true,
) {
  if (e.state === "ko") return;
  damage(e.hp, amount);
  e.hitFlash = 6;
  const m = Math.max(0.001, Math.hypot(dx, dy));
  e.vx = (dx / m) * (6 + power * 4);
  e.vy = (dy / m) * (6 + power * 4);
  addHit(ctx.score, 50 + power * 50);
  if (grantLauncherCharge) addLauncherCharge(ctx, LAUNCHER.chargeRoomHit);
  emit(ctx, { t: "hit", x: e.x, y: e.y, power });
  room.hitstop = Math.max(room.hitstop, P.hitstop + power * 2);
  if (isDead(e.hp)) {
    e.state = "ko";
    e.sf = 0;
    room.kills++;
    addFlat(ctx.score, ENEMIES[e.kind].score);
    emit(ctx, { t: "ko", x: e.x, y: e.y });
    if (nextRandom(ctx.rng) < ENEMIES[e.kind].dropChance) {
      room.pickups.push({
        id: room.nextId++,
        kind: nextRandom(ctx.rng) < 0.7 ? "hotdog" : "pie",
        x: e.x,
        y: e.y,
        life: 900,
      });
    }
  } else {
    e.state = "hurt";
    e.sf = 0;
  }
}

function stepPlayer(ctx: RoomCtx, room: RoomState, input: InputFrame) {
  const p = room.player;
  p.sf++;
  if (p.invuln > 0) p.invuln--;
  if (p.dodgeCool > 0) p.dodgeCool--;
  if (ctx.launcher && ctx.launcher.cooldown > 0) ctx.launcher.cooldown--;

  let mx = input.mx;
  let my = input.my;
  const m = Math.hypot(mx, my);
  if (m > 1) {
    mx /= m;
    my /= m;
  }
  if (m > 0.2) {
    p.aimX = mx;
    p.aimY = my;
  }

  const busy = p.state === "light" || p.state === "heavy" || p.state === "dodge" || p.state === "hurt" || p.state === "throw";
  const towelHeld = has(input.held, BTN.TOWEL);
  const towelPressed = has(input.pressed, BTN.TOWEL);
  const throwNow = stepTowel(room.towel, towelHeld, towelPressed && p.state !== "hurt");
  if (throwNow && room.towel.heldKind) {
    const aim = aimVector(p.aimX, p.aimY, p.facing);
    const q = room.towel.heldQuality ?? "good";
    room.projectiles.push({
      id: room.nextId++,
      kind: room.towel.heldKind as ProjKind,
      owner: "player",
      x: p.x + aim.x * 30,
      y: p.y + aim.y * 30,
      z: 70,
      vx: aim.x * TOWEL.throwSpeed,
      vy: aim.y * TOWEL.throwSpeed,
      vz: 0,
      gravity: 0,
      dmg: room.towel.heldDamage * RETURN_MULT[q],
      catchable: false,
      grace: -1,
      life: 80,
      spin: 0,
      tutorial: false,
    });
    clearHeld(room.towel);
    p.state = "throw";
    p.sf = 0;
    p.locoGrace = 0;
    emit(ctx, { t: "throw", x: p.x, y: p.y });
  }

  // Ball Launcher firing (unlocked after Level 4 Tippi)
  if (!busy && has(input.pressed, BTN.SPECIAL) && canFireLauncher(ctx.launcher)) {
    const aim = aimVector(p.aimX, p.aimY, p.facing);
    ctx.launcher.shots--;
    ctx.launcher.cooldown = LAUNCHER.cooldown;
    room.projectiles.push({
      id: room.nextId++,
      kind: "bowling",
      owner: "player",
      x: p.x + aim.x * 34,
      y: p.y + aim.y * 34,
      z: 60,
      vx: aim.x * LAUNCHER.speed,
      vy: aim.y * LAUNCHER.speed,
      vz: 0,
      gravity: 0,
      dmg: LAUNCHER.roomDamage,
      catchable: false,
      pierce: true,
      hitIds: [],
      grace: -1,
      life: 70,
      spin: 0,
      tutorial: false,
    });
    p.state = "throw";
    p.sf = 0;
    p.locoGrace = 0;
    emit(ctx, { t: "launcher", x: p.x, y: p.y });
  }

  if (p.facingState.facing !== p.facing) {
    p.facingState.facing = p.facing;
    p.facingState.pending = null;
    p.facingState.pendingTicks = 0;
  }

  if (!busy) {
    if (has(input.pressed, BTN.DODGE) && p.dodgeCool === 0) {
      p.state = "dodge";
      p.sf = 0;
      p.locoGrace = 0;
      p.dodgeCool = P.dodgeCooldown;
      const aim = aimVector(m > 0.2 ? mx : p.aimX, m > 0.2 ? my : p.aimY, p.facing);
      p.facing = stepFacing(p.facingState, aim.x, aim.y, true, true);
      p.vx = aim.x * P.dodgeSpeed;
      p.vy = aim.y * P.dodgeSpeed;
      emit(ctx, { t: "dodge" });
    } else if (has(input.pressed, BTN.LIGHT) && room.towel.phase !== "holding") {
      p.state = "light";
      p.sf = 0;
      p.locoGrace = 0;
      p.hitIds = [];
      emit(ctx, { t: "swing", heavy: false });
    } else if (has(input.pressed, BTN.HEAVY) && room.towel.phase !== "holding") {
      p.state = "heavy";
      p.sf = 0;
      p.locoGrace = 0;
      p.hitIds = [];
      emit(ctx, { t: "swing", heavy: true });
    }
  }

  // movement (parallel locoGrace covers 1-3 tick key-swap / center-cross gaps without stacking after stop)
  const accel = p.onPuddle ? P.slipAccel : P.accel;
  const moveIntent = m > 0.2;
  let grace = false;
  if (p.state === "idle" || p.state === "walk") {
    if (moveIntent) {
      p.locoGrace = LOCO_GRACE_TICKS;
    } else if (p.locoGrace > 0) {
      grace = true;
      p.locoGrace--;
    }
  } else {
    p.locoGrace = 0;
  }
  const resolveRoomMove = (wasWalking: boolean): "walk" | "idle" => {
    const speed = Math.hypot(p.vx, p.vy);
    return wasWalking
      ? moveIntent || grace || speed > 0.4
        ? "walk"
        : "idle"
      : moveIntent || speed > 0.8
        ? "walk"
        : "idle";
  };
  let exitedAction = false;
  if (p.state === "dodge") {
    if (p.sf >= P.dodgeFrames) {
      p.state = resolveRoomMove(true);
      exitedAction = true;
    }
  } else if (p.state === "hurt") {
    p.vx *= 0.85;
    p.vy *= 0.85;
    if (p.sf >= 16) {
      p.state = resolveRoomMove(false);
      exitedAction = true;
    }
  } else {
    const slow = p.state === "light" ? 0.35 : p.state === "heavy" ? 0.15 : room.towel.phase === "holding" ? 0.8 : 1;
    p.vx = approach(p.vx, mx * P.speed * slow, P.speed * accel);
    p.vy = approach(p.vy, my * P.speed * slow, P.speed * accel);
    if (p.state === "light" && p.sf >= P.lightFrames) {
      p.state = resolveRoomMove(false);
      exitedAction = true;
    }
    if (p.state === "heavy" && p.sf >= P.heavyFrames) {
      p.state = resolveRoomMove(false);
      exitedAction = true;
    }
    if (p.state === "throw" && p.sf >= 12) {
      p.state = resolveRoomMove(false);
      exitedAction = true;
    }
    if (p.state === "idle" || p.state === "walk") {
      if (exitedAction && moveIntent) p.locoGrace = LOCO_GRACE_TICKS;
      p.state = resolveRoomMove(p.state === "walk");
    }
  }
  if (p.state === "walk" || p.state === "idle") {
    p.facing = stepFacing(p.facingState, mx, my, moveIntent, exitedAction);
  }

  // Subtle deterministic deck sway on Kewpie's Kicking Klipper (pure integer LUT of room.frame)
  const sway = ctx.level.swayAmp ? SWAY_LUT[Math.floor(room.frame / 8) % SWAY_LUT.length] * ctx.level.swayAmp : 0;
  p.x += p.vx + sway;
  p.y += p.vy;
  if (p.state === "walk") p.walkT += Math.min(P.speed, Math.hypot(p.vx, p.vy));
  pushOut(ctx.level, room, p, P.radius);

  // melee hits
  const isLight = p.state === "light";
  const isHeavy = p.state === "heavy";
  if (isLight || isHeavy) {
    const [a, b] = isLight ? P.lightActive : P.heavyActive;
    if (p.sf >= a && p.sf <= b) {
      const range = isLight ? P.lightRange : P.heavyRange;
      const aim = aimVector(p.aimX, p.aimY, p.facing);
      for (const e of room.enemies) {
        if (e.state === "ko" || p.hitIds.includes(e.id)) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > range + ENEMIES[e.kind].radius) continue;
        if (d > 30 && (dx * aim.x + dy * aim.y) / d < 0.25) continue;
        p.hitIds.push(e.id);
        hitEnemy(ctx, room, e, isLight ? P.lightDamage : P.heavyDamage, dx, dy, isLight ? 0 : 1, true);
      }
    }
  }

  // hazards
  let onPuddle = false;
  for (const h of room.hazards) {
    if (dist(p.x, p.y, h.x, h.y) > h.r) continue;
    if (h.kind === "puddle" || h.kind === "oil") {
      onPuddle = true;
    } else if (h.kind === "steam") {
      if (isSteamActive(h, room.frame) && p.state !== "dodge") hurtPlayer(ctx, room, DMG_MINOR, h.x, h.y);
    } else if (p.state !== "dodge") {
      hurtPlayer(ctx, room, DMG_MINOR, h.x, h.y);
    }
  }
  if (onPuddle && !p.onPuddle) emit(ctx, { t: "slip" });
  p.onPuddle = onPuddle;

  // pickups
  for (const k of room.pickups) {
    if (k.life === 0 || dist(p.x, p.y, k.x, k.y) > 50) continue;
    if (p.hp.hp >= p.hp.max) continue;
    heal(p.hp, k.kind === "pie" ? HEAL_PIE : HEAL_HOTDOG);
    k.life = 0;
    addFlat(ctx.score, 50);
    emit(ctx, { t: "pickup", x: k.x, y: k.y });
  }
  room.pickups = room.pickups.filter((k) => k.life !== 0);
}

function relocateStuckEnemy(ctx: RoomCtx, room: RoomState, e: Enemy, radius: number) {
  const p = room.player;
  const grid = navFor(ctx.level, radius);
  const minY = ctx.level.playMinY;
  const maxY = ctx.level.depth - Math.max(40, radius + 12);
  for (const rad of PROBE_RADII) {
    for (let k = 0; k < PROBE_DIRS.length; k++) {
      const [ux, uy] = PROBE_DIRS[k];
      const probe = {
        x: clamp(p.x + ux * rad, radius + 16, ctx.level.width - radius - 16),
        y: clamp(p.y + uy * rad, minY, maxY),
      };
      // Guarantee minimum distance >= 220 px AFTER clamping so enemies never warp onto Sonny near a wall
      if (dist(probe.x, probe.y, p.x, p.y) < 220) continue;
      // Avoid permanent damage hazards
      const inHazard = ctx.level.hazards.some(
        (h) => (h.kind === "glass" || h.kind === "wire" || h.kind === "steam") && dist(probe.x, probe.y, h.x, h.y) < h.r + radius + 8,
      );
      if (inHazard) continue;
      // Avoid overlapping other live enemies
      const nearOther = room.enemies.some((o) => o !== e && o.state !== "ko" && dist(probe.x, probe.y, o.x, o.y) < radius * 2.5);
      if (nearOther) continue;
      const before = { ...probe };
      pushOut(ctx.level, room, probe, radius);
      if (Math.abs(probe.x - before.x) >= 1 || Math.abs(probe.y - before.y) >= 1) continue;
      // Verify probe is in the same reachable component as Sonny (prevents Level 3 fire-escape balcony warps)
      if (!isReachable(grid, p.x, p.y, probe.x, probe.y)) continue;
      e.x = probe.x;
      e.y = probe.y;
      e.far = 0;
      e.stuck = 0;
      e.detour = 0;
      e.state = "recover";
      e.sf = 0;
      e.enterGrace = 30;
      return;
    }
  }
}

function stepEnemy(ctx: RoomCtx, room: RoomState, e: Enemy) {
  const def = ENEMIES[e.kind];
  const p = room.player;
  e.sf++;
  if (e.hitFlash > 0) e.hitFlash--;
  if (e.throwCool > 0) e.throwCool--;
  if (e.enterGrace && e.enterGrace > 0) e.enterGrace--;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  let tvx = 0;
  let tvy = 0;
  const canAttack = !(e.enterGrace && e.enterGrace > 0);
  switch (e.state) {
    case "ko":
      e.vx *= 0.9;
      e.vy *= 0.9;
      break;
    case "hurt":
      e.vx *= 0.82;
      e.vy *= 0.82;
      if (e.sf >= 18) {
        e.state = "approach";
        e.sf = 0;
      }
      break;
    case "approach": {
      const tutorialHold = room.tutorial === "active";
      const th = def.throw;
      if (canAttack && th && e.throwCool === 0 && d > th.minRange && d < th.maxRange && !tutorialHold) {
        e.state = "throwWind";
        e.sf = 0;
        emit(ctx, { t: "telegraph", kind: th.proj });
        break;
      }
      if (canAttack && d < def.meleeRange) {
        e.state = "windup";
        e.sf = 0;
        emit(ctx, { t: "telegraph", kind: def.kind });
        break;
      }
      tvx = (dx / d) * def.speed;
      tvy = (dy / d) * def.speed;
      if (def.move === "weave" && d > def.meleeRange + 40) {
        const wv = SWAY_LUT[Math.floor((room.frame + e.id * 11) / 3) % SWAY_LUT.length] * 1.4;
        tvx += (-dy / d) * wv;
        tvy += (dx / d) * wv;
      } else if (def.move === "pack" && d > def.meleeRange + 30) {
        const side = e.id % 2 === 0 ? 1 : -1;
        tvx += (-dy / d) * side * 0.9;
        tvy += (dx / d) * side * 0.9;
      }
      if (e.detour > 0) {
        e.detour--;
        const px = -tvy * e.detourDir;
        const py = tvx * e.detourDir;
        tvx = tvx * 0.3 + px;
        tvy = tvy * 0.3 + py;
      }
      // separation
      for (const o of room.enemies) {
        if (o === e || o.state === "ko") continue;
        const sx = e.x - o.x;
        const sy = e.y - o.y;
        const sd = Math.hypot(sx, sy);
        if (sd < 70 && sd > 0.01) {
          tvx += (sx / sd) * 1.4;
          tvy += (sy / sd) * 1.4;
        }
      }
      break;
    }
    case "windup":
      if (e.sf >= def.telegraph) {
        e.state = "swing";
        e.sf = 0;
      }
      break;
    case "swing":
      if (e.sf === 3 && d < def.meleeRange + 16) hurtPlayer(ctx, room, def.meleeDmg, e.x, e.y);
      if (e.sf >= def.swingFrames) {
        e.state = "recover";
        e.sf = 0;
      }
      break;
    case "throwWind":
      if (def.throw && e.sf >= def.throw.windFrames) {
        const th = def.throw;
        const spec = PROJECTILES[th.proj];
        const tutorial = e.throwFirst && room.tutorial === "pending";
        const speed = tutorial ? 3.6 : th.speed;
        room.projectiles.push({
          id: room.nextId++,
          kind: th.proj,
          owner: "enemy",
          x: e.x + (dx / d) * 30,
          y: e.y + (dy / d) * 30,
          z: 80,
          vx: (dx / d) * speed,
          vy: (dy / d) * speed,
          vz: 0,
          gravity: 0,
          dmg: spec.dmg,
          catchable: true,
          grace: -1,
          life: 400,
          spin: 0,
          tutorial,
        });
        if (tutorial) {
          room.tutorial = "active";
          room.tutorialFrames = 0;
        }
        e.throwFirst = false;
        e.throwCool = th.cooldown + randInt(ctx.rng, 0, 90);
        e.state = "recover";
        e.sf = 0;
        emit(ctx, { t: "throw", x: e.x, y: e.y });
      }
      break;
    case "recover":
      if (e.sf >= (e.enterGrace ? 30 : def.recover)) {
        e.state = "approach";
        e.sf = 0;
      }
      break;
  }
  if (e.state === "approach") {
    e.vx = approach(e.vx, tvx, 0.5);
    e.vy = approach(e.vy, tvy, 0.5);
  } else if (e.state !== "hurt" && e.state !== "ko") {
    e.vx *= 0.7;
    e.vy *= 0.7;
  }
  e.x += e.vx;
  e.y += e.vy;
  e.walkT += Math.hypot(e.vx, e.vy);
  if (e.state !== "ko") pushOut(ctx.level, room, e, def.radius);
  e.facing = e.state === "approach" ? facingFor(e.vx, e.vy, e.facing) : facingFor(dx, dy, e.facing);
  // stuck detection -> detour around obstacles
  if (e.state === "approach") {
    const moved = Math.hypot(e.x - e.lastX, e.y - e.lastY);
    e.stuck = moved < def.speed * 0.3 ? e.stuck + 1 : 0;
    if (e.stuck > 12 && e.detour === 0) {
      e.detour = 40;
      e.detourDir = nextRandom(ctx.rng) < 0.5 ? -1 : 1;
      e.stuck = 0;
    }
  }
  e.lastX = e.x;
  e.lastY = e.y;
  // soft-lock guard: wedged far enemy re-enters in same reachable component at >= 220 px with 30f grace
  if (e.state !== "ko") {
    e.far = d > 420 ? (e.far ?? 0) + 1 : 0;
    if ((e.far ?? 0) > 600) relocateStuckEnemy(ctx, room, e, def.radius);
  }
}

function stepLobber(ctx: RoomCtx, room: RoomState) {
  const lob = ctx.level.lobber;
  const p = room.player;
  if (!lob || room.done) return;
  const allSpawned = room.wavesSpawned[room.wavesSpawned.length - 1];
  if (!allSpawned || p.y > lob.activeBelowY) {
    room.lobWind = 0;
    return;
  }
  if (room.lobWind > 0) {
    room.lobWind--;
    if (room.lobWind === 0) {
      const T = lob.flight;
      const g = 0.5;
      const z0 = 150;
      const tx = p.x + p.vx * T * 0.5;
      const ty = p.y + p.vy * T * 0.5;
      const spec = PROJECTILES[lob.projKind];
      room.projectiles.push({
        id: room.nextId++,
        kind: lob.projKind,
        owner: "enemy",
        x: lob.x,
        y: lob.y,
        z: z0,
        vx: (tx - lob.x) / T,
        vy: (ty - lob.y) / T,
        vz: (g * T * T * 0.5 - z0) / T,
        gravity: g,
        dmg: spec.dmg,
        catchable: true,
        grace: -1,
        life: T + 30,
        spin: 0,
        tutorial: false,
      });
      emit(ctx, { t: "throw", x: lob.x, y: lob.y });
    }
    return;
  }
  if (room.lobCool > 0) {
    room.lobCool--;
    return;
  }
  room.lobWind = 34;
  room.lobCool = lob.interval + randInt(ctx.rng, -30, 30);
  emit(ctx, { t: "telegraph", kind: "lob" });
}

function stepProjectiles(ctx: RoomCtx, room: RoomState) {
  const p = room.player;
  for (const pr of room.projectiles) {
    if (pr.life <= 0) continue;
    pr.spin += 0.3;
    const spec = PROJECTILES[pr.kind];
    if (pr.owner === "enemy") {
      const d = dist(pr.x, pr.y, p.x, p.y);
      const low = pr.z < 190;
      if (pr.grace >= 0) {
        if (room.towel.phase === "open") {
          const q = tryCatch(room.towel, pr.kind, pr.dmg, true);
          if (q) {
            catchProjectile(ctx, room, pr, q);
            continue;
          }
        }
        if (pr.grace === 0) {
          pr.life = 0;
          hurtPlayer(ctx, room, pr.dmg, pr.x, pr.y);
          if (spec.shatters) emit(ctx, { t: "shatter", x: pr.x, y: pr.y });
          continue;
        }
        pr.grace--;
        continue;
      }
      const q = resolveCatch(room.towel, pr, low && d < TOWEL.radius);
      if (q) {
        catchProjectile(ctx, room, pr, q);
        continue;
      }
      if (low && d < P.radius + spec.r) {
        const iframe = p.invuln > 0 || (p.state === "dodge" && p.sf >= P.dodgeIframes[0] && p.sf <= P.dodgeIframes[1]);
        if (!iframe) {
          if (pr.catchable && room.towel.phase !== "holding") {
            pr.grace = TOWEL.grace;
          } else {
            pr.life = 0;
            hurtPlayer(ctx, room, pr.dmg, pr.x, pr.y);
          }
          continue;
        }
      }
    } else {
      for (const e of room.enemies) {
        if (e.state === "ko") continue;
        if (pr.hitIds?.includes(e.id)) continue;
        if (dist(pr.x, pr.y, e.x, e.y) < ENEMIES[e.kind].radius + spec.r + 4) {
          // Bowling ball launcher shots do NOT recharge the launcher (no self-feeding!)
          const isLauncherBall = pr.kind === "bowling";
          hitEnemy(ctx, room, e, pr.dmg, pr.vx, pr.vy, 1, !isLauncherBall);
          if (pr.pierce) {
            pr.hitIds?.push(e.id);
          } else {
            pr.life = 0;
            emit(ctx, { t: "shatter", x: pr.x, y: pr.y });
            break;
          }
        }
      }
      if (pr.life <= 0) continue;
    }
    pr.x += pr.vx;
    pr.y += pr.vy;
    pr.vz -= pr.gravity;
    pr.z += pr.vz;
    pr.life--;
    if (pr.gravity > 0 && pr.z <= 0) {
      pr.life = 0;
      if (spec.shatters) {
        emit(ctx, { t: "shatter", x: pr.x, y: pr.y });
        room.hazards.push({ kind: "glass", x: pr.x, y: pr.y, r: 38, life: 360 });
      }
    }
    if (pr.gravity === 0) {
      if (pr.x < 0 || pr.x > ctx.level.width || pr.y < 0 || pr.y > ctx.level.depth) pr.life = 0;
      if (!pr.pierce) {
        for (const o of ctx.level.obstacles) {
          if (o.kind === "stool" || o.kind === "plant" || o.kind === "void" || o.kind === "velvetRope") continue;
          const probe = { x: pr.x, y: pr.y };
          resolveObstacle(probe, 4, o);
          if (probe.x !== pr.x || probe.y !== pr.y) {
            pr.life = 0;
            if (pr.owner === "player" || spec.shatters) emit(ctx, { t: "shatter", x: pr.x, y: pr.y });
            break;
          }
        }
      }
    }
  }
  room.projectiles = room.projectiles.filter((pr) => pr.life > 0);
}

function catchProjectile(ctx: RoomCtx, room: RoomState, pr: Projectile, q: "perfect" | "good") {
  pr.life = 0;
  room.catches++;
  if (q === "perfect") {
    room.perfects++;
    room.hitstop = TOWEL.hitstopPerfect;
    addFlat(ctx.score, 200);
    addLauncherCharge(ctx, LAUNCHER.chargePerfectCatch);
  } else {
    addFlat(ctx.score, 75);
    addLauncherCharge(ctx, LAUNCHER.chargeGoodCatch);
  }
  if (room.tutorial === "active") room.tutorial = "done";
  emit(ctx, { t: "catch", q, x: room.player.x, y: room.player.y });
}

export function stepRoom(ctx: RoomCtx, room: RoomState, input: InputFrame) {
  room.frame++;
  if (room.message) {
    room.message.frames--;
    if (room.message.frames <= 0) room.message = null;
  }
  if (room.hitstop > 0) {
    room.hitstop--;
    return;
  }
  const level = ctx.level;
  for (let i = 0; i < room.dancerPhase.length; i++) room.dancerPhase[i] += level.dancers[i].speed;
  if (room.tutorial === "active") {
    room.tutorialFrames++;
    if (room.tutorialFrames > 420) room.tutorial = "done";
  }
  // Steam vent SFX cue on burst start
  for (const h of room.hazards) {
    if (h.kind === "steam") {
      const period = h.period ?? 180;
      if ((room.frame + (h.phase ?? 0)) % period === period - 50) emit(ctx, { t: "steam", x: h.x, y: h.y });
    }
  }

  // waves
  level.waves.forEach((w, i) => {
    if (!room.wavesSpawned[i] && room.player.y < w.triggerY && (i === 0 || room.wavesSpawned[i - 1])) {
      spawnWave(ctx, room, i);
    }
  });

  stepPlayer(ctx, room, input);
  for (const e of room.enemies) stepEnemy(ctx, room, e);
  room.enemies = room.enemies.filter((e) => !(e.state === "ko" && e.sf > 50));
  stepLobber(ctx, room);
  stepProjectiles(ctx, room);
  for (const h of room.hazards) if (h.life > 0) h.life--;
  room.hazards = room.hazards.filter((h) => h.life !== 0);
  for (const k of room.pickups) if (k.life > 0) k.life--;

  // boss door
  const allSpawned = room.wavesSpawned.every(Boolean);
  const clear = allSpawned && room.enemies.length === 0;
  const t = level.bossTrigger;
  const p = room.player;
  const atDoor = p.x > t.x && p.x < t.x + t.w && p.y > t.y && p.y < t.y + t.h;
  if (atDoor && clear) room.done = true;
  else if (atDoor && !clear && !room.message) room.message = { text: "CLEAR THE FLOOR FIRST!", frames: 90 };
  if (clear && allSpawned && !room.done && room.frame % 240 === 0)
    room.message = { text: level.clearPrompt, frames: 120 };

  const target = cameraTarget(level, room);
  room.cam.y += (target - room.cam.y) * 0.12;
}

/** Remaining enemies including those not yet spawned (HUD). */
export function enemiesLeft(level: LevelDef, room: RoomState) {
  let n = room.enemies.filter((e) => e.state !== "ko").length;
  level.waves.forEach((w, i) => {
    if (!room.wavesSpawned[i]) n += w.spawns.length;
  });
  return n;
}
