/**
 * Bonus Chase mode: true 90-degree overhead vertical-scrolling city avenue (GDD §4.1, §4.4).
 * Sonny commandeers a taxi to pursue Kewpie's bowling-pin stretch limo until Harry's Tow Truck T-bone.
 * DOM-free and deterministic.
 */
import { emit, type GameEvent } from "../core/events";
import { BTN, has, type InputFrame } from "../core/input";
import { approach, clamp } from "../core/math";
import { nextRandom, randInt } from "../core/rng";
import { CHASE, DMG_MAJOR, HURT_IFRAMES } from "../data/difficulty";
import { createHealth, damage, isDead, type Health } from "./health";
import { addFlat, breakCombo, type ScoreState } from "./score";

export interface ChaseCar {
  id: number;
  lane: number;
  x: number;
  y: number;
  speed: number;
  /** >0: headlight beam telegraphing at top edge before car enters */
  telegraph: number;
  color: number;
  knocked?: number;
}

export interface ChasePickup {
  id: number;
  kind: "shield" | "nitro";
  lane: number;
  x: number;
  y: number;
}

export interface ChaseState {
  frame: number;
  phase: "drive" | "crash" | "done";
  phaseFrames: number;
  /** deterministic traffic RNG seeded from (runSeed ^ Math.imul(checkpoint, 0x9e3779b1)) */
  rng: number;
  checkpoint: number;
  dist: number;
  speed: number;
  playerX: number;
  playerY: number;
  playerVx: number;
  hp: Health;
  invuln: number;
  shield: number;
  nitroFrames: number;
  ramFrames: number;
  ramCool: number;
  limoX: number;
  limoY: number;
  limoLane: number;
  towX: number;
  towY: number;
  crashed: boolean;
  lastOpenLane: number;
  spawnCool: number;
  cars: ChaseCar[];
  pickups: ChasePickup[];
  nextId: number;
  dead: boolean;
  done: boolean;
}

export interface ChaseCtx {
  score: ScoreState;
  events: GameEvent[];
}

export function laneX(lane: number): number {
  return CHASE.lanes[clamp(lane, 0, CHASE.lanes.length - 1)];
}

export function nearestLane(x: number): number {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < CHASE.lanes.length; i++) {
    const d = Math.abs(x - CHASE.lanes[i]);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

export function createChase(seed: number, checkpoint = 0): ChaseState {
  const cp = clamp(Math.floor(checkpoint), 0, CHASE.checkpoints.length - 1);
  const startDist = Math.round(CHASE.checkpoints[cp] * CHASE.totalDist);
  const seeded = (seed ^ Math.imul(cp + 1, 0x9e3779b1)) | 0;
  return {
    frame: 0,
    phase: "drive",
    phaseFrames: 0,
    rng: seeded || 1935,
    checkpoint: cp,
    dist: startDist,
    speed: CHASE.baseSpeed,
    playerX: laneX(1),
    playerY: 820,
    playerVx: 0,
    hp: createHealth(),
    invuln: 60,
    shield: 0,
    nitroFrames: 0,
    ramFrames: 0,
    ramCool: 0,
    limoX: laneX(2),
    limoY: 165,
    limoLane: 2,
    towX: 2180,
    towY: 790,
    crashed: false,
    lastOpenLane: 1,
    spawnCool: 50,
    cars: [],
    pickups: [],
    nextId: 1,
    dead: false,
    done: false,
  };
}

function spawnRow(s: ChaseState) {
  const playerLane = nearestLane(s.playerX);
  // Pick a guaranteed open lane at most 2 lanes from BOTH Sonny's lane AND the previous row's open lane!
  // 2 lanes = 560 px / 15 px/f = 37.3f < 45f telegraph warning!
  const candidates: number[] = [];
  for (let l = 0; l < CHASE.lanes.length; l++) {
    if (Math.abs(l - playerLane) <= 2 && Math.abs(l - s.lastOpenLane) <= 2) candidates.push(l);
  }
  const openLane = candidates.length > 0 ? candidates[randInt(s, 0, candidates.length - 1)] : playerLane;
  s.lastOpenLane = openLane;

  // Spawn 1..2 oncoming cars in non-open lanes (escalates to 2 cars cleanly, never blocking openLane)
  const prog = s.dist / CHASE.totalDist;
  const maxCars = prog > 0.35 ? 2 : 1;
  const otherLanes = [0, 1, 2, 3].filter((l) => l !== openLane);
  // Deterministic shuffle of 3 lanes
  for (let i = otherLanes.length - 1; i > 0; i--) {
    const j = randInt(s, 0, i);
    const tmp = otherLanes[i];
    otherLanes[i] = otherLanes[j];
    otherLanes[j] = tmp;
  }
  const count = Math.min(maxCars, otherLanes.length);
  for (let i = 0; i < count; i++) {
    const l = otherLanes[i];
    s.cars.push({
      id: s.nextId++,
      lane: l,
      x: laneX(l),
      y: -90,
      speed: 4.5 + (i % 2) * 1.4,
      telegraph: CHASE.telegraphFrames,
      color: randInt(s, 0, 3),
    });
  }
  // Occasional helpful pickup inside the guaranteed open lane
  if (nextRandom(s) < 0.24) {
    s.pickups.push({
      id: s.nextId++,
      kind: nextRandom(s) < 0.55 ? "shield" : "nitro",
      lane: openLane,
      x: laneX(openLane),
      y: -70,
    });
  }
}

export function stepChase(ctx: ChaseCtx, s: ChaseState, input: InputFrame) {
  s.frame++;
  s.phaseFrames++;
  if (s.done || s.dead) return;

  // Scripted Tow Truck T-bone ending (110 frames, invulnerable, ignores input!)
  if (s.phase === "crash") {
    s.cars = [];
    s.pickups = [];
    s.limoY -= 14;
    if (s.phaseFrames < 42) {
      // Sonny pulls center-lane as Harry's Tow Truck rockets in from the right cross-street
      s.playerX = approach(s.playerX, 960, 10);
      s.towX = approach(s.towX, 1060, 27);
    } else if (s.phaseFrames === 42) {
      s.crashed = true;
      emit(ctx, { t: "crash", x: s.playerX, y: s.playerY });
      emit(ctx, { t: "announce", text: "HARRY'S HOLY HAULERS!", sub: "T-BONED INTO THE HANGAR" });
    } else {
      s.playerX -= 11;
      s.towX -= 7;
    }
    if (s.phaseFrames >= CHASE.crashFrames) {
      s.phase = "done";
      s.done = true;
    }
    return;
  }

  if (s.invuln > 0) s.invuln--;
  if (s.ramCool > 0) s.ramCool--;
  if (s.ramFrames > 0) s.ramFrames--;
  if (s.nitroFrames > 0) s.nitroFrames--;

  // Controls: steer LEFT/RIGHT (mx), DOWN = brake, SPACE/LIGHT/HEAVY = Ram boost
  const braking = has(input.held, BTN.DOWN) || (input.my > 0.6 && Math.abs(input.my) > 1.3 * Math.abs(input.mx));
  const ramPressed =
    has(input.pressed, BTN.DODGE) || has(input.pressed, BTN.LIGHT) || has(input.pressed, BTN.HEAVY);
  if (ramPressed && s.ramCool === 0 && s.ramFrames === 0) {
    s.ramFrames = CHASE.ramFrames;
    s.ramCool = CHASE.ramCooldown;
    emit(ctx, { t: "dodge" });
  }

  const prog = clamp(s.dist / CHASE.totalDist, 0, 1);
  let targetSpeed = CHASE.baseSpeed + prog * (CHASE.maxSpeed - CHASE.baseSpeed);
  if (s.nitroFrames > 0) targetSpeed += CHASE.nitroBonus;
  if (s.ramFrames > 0) targetSpeed += 4;
  if (braking) targetSpeed *= CHASE.brakeFactor;
  s.speed = approach(s.speed, targetSpeed, 0.35);
  s.dist += s.speed;

  // Update checkpoints
  for (let i = CHASE.checkpoints.length - 1; i >= 0; i--) {
    if (prog >= CHASE.checkpoints[i] && s.checkpoint < i) {
      s.checkpoint = i;
      addFlat(ctx.score, 300);
      emit(ctx, { t: "announce", text: `CHECKPOINT ${i + 1}`, sub: "GAINING ON THE LIMO!" });
      break;
    }
  }

  // Steering + subtle lane-snap assist when steer input is neutral
  const sx = Math.abs(input.mx) > 0.15 ? clamp(input.mx, -1, 1) : 0;
  if (sx !== 0) {
    s.playerVx = approach(s.playerVx, sx * CHASE.steerSpeed, 3.6);
  } else {
    const snap = laneX(nearestLane(s.playerX));
    const dx = snap - s.playerX;
    s.playerVx = Math.abs(dx) < 6 ? dx : approach(s.playerVx, clamp(dx * 0.2, -6, 6), 2.5);
  }
  s.playerX = clamp(s.playerX + s.playerVx, CHASE.roadLeft + 52, CHASE.roadRight - 52);

  // Limo weaves smoothly ahead
  if (s.frame % 95 === 0) s.limoLane = randInt(s, 0, CHASE.lanes.length - 1);
  s.limoX = approach(s.limoX, laneX(s.limoLane), 5.5);
  s.limoY = 175 - prog * 35;

  // Spawn traffic rows spaced so every open-lane shift completes comfortably within 45f telegraph
  if (s.spawnCool > 0) s.spawnCool--;
  if (s.spawnCool === 0 && prog < 0.94) {
    spawnRow(s);
    s.spawnCool = Math.round(74 - prog * 18);
  }

  // Step cars
  for (const c of s.cars) {
    if (c.knocked) {
      c.x += c.knocked * 18;
      c.y -= 10;
      continue;
    }
    if (c.telegraph > 0) {
      c.telegraph--;
      continue;
    }
    c.y += s.speed + c.speed;
    // Collision with taxi (taxi box 84x136, oncoming car 84x136)
    const hit = Math.abs(c.x - s.playerX) < 72 && Math.abs(c.y - s.playerY) < 118;
    if (hit) {
      if (s.ramFrames > 0) {
        c.knocked = c.x >= s.playerX ? 1 : -1;
        addFlat(ctx.score, 200);
        emit(ctx, { t: "hit", x: c.x, y: c.y, power: 1 });
      } else if (s.invuln === 0) {
        if (s.shield > 0) {
          s.shield--;
          s.invuln = 45;
          c.knocked = c.x >= s.playerX ? 1 : -1;
          emit(ctx, { t: "shatter", x: s.playerX, y: s.playerY });
        } else {
          damage(s.hp, DMG_MAJOR);
          s.invuln = HURT_IFRAMES;
          c.knocked = c.x >= s.playerX ? 1 : -1;
          breakCombo(ctx.score);
          emit(ctx, { t: "crash", x: s.playerX, y: s.playerY });
          if (isDead(s.hp)) {
            s.dead = true;
            return;
          }
        }
      }
    }
  }
  s.cars = s.cars.filter((c) => c.y < 1240 && c.x > 100 && c.x < 1820);

  // Step pickups
  for (const pk of s.pickups) {
    pk.y += s.speed * 0.92;
    if (Math.abs(pk.x - s.playerX) < 68 && Math.abs(pk.y - s.playerY) < 88) {
      if (pk.kind === "shield") s.shield = Math.min(2, s.shield + 1);
      else s.nitroFrames = 120;
      pk.y = 9999;
      addFlat(ctx.score, 150);
      emit(ctx, { t: "pickup", x: s.playerX, y: s.playerY });
    }
  }
  s.pickups = s.pickups.filter((pk) => pk.y < 1200);

  // Trigger scripted Tow Truck T-bone at finish
  if (s.dist >= CHASE.totalDist) {
    s.phase = "crash";
    s.phaseFrames = 0;
    s.invuln = CHASE.crashFrames + 20;
    s.towX = 2160;
    s.towY = s.playerY;
  }
}
