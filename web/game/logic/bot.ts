/**
 * Seeded autoplayer across all 10 campaign stages (rooms, bosses, chase, labyrinth).
 * Used by end-to-end tests and `/play?autoplay`. Invalidates cached grids/paths on stage transitions.
 */
import { BTN, type InputFrame } from "../core/input";
import { getBoss } from "../data/bosses";
import { CHASE, TOWEL } from "../data/difficulty";
import { getLevel } from "../data/levels";
import type { StageId } from "../data/types";
import { bossAttackBox, bossBox, isBossOnRight, playerBox, type BossState } from "./boss";
import { laneX, nearestLane, type ChaseState } from "./chase";
import { resolveStep } from "./fatality";
import type { GameState, Scene } from "./game";
import type { LabyrinthState } from "./labyrinth";
import { buildGrid, findPath, type NavGrid } from "./pathfind";
import type { RoomState } from "./room";

export interface Bot {
  stageId: StageId | null;
  lastScene: Scene | null;
  grid: NavGrid | null;
  path: { x: number; y: number }[] | null;
  pathFrame: number;
  attackCd: number;
  seqStep: number;
  throwAimFrames: number;
}

export function createBot(): Bot {
  return {
    stageId: null,
    lastScene: null,
    grid: null,
    path: null,
    pathFrame: -999,
    attackCd: 0,
    seqStep: 0,
    throwAimFrames: 0,
  };
}

const frame = (mx: number, my: number, held: number, pressed: number): InputFrame => ({
  mx,
  my,
  held: held | pressed,
  pressed,
  released: 0,
});

function towardMove(dx: number, dy: number) {
  const m = Math.hypot(dx, dy) || 1;
  return { mx: dx / m, my: dy / m };
}

function roomInput(bot: Bot, g: GameState, room: RoomState, f: number): InputFrame {
  const level = getLevel(room.levelId);
  const p = room.player;
  if (!bot.grid) bot.grid = buildGrid(level, 30);
  if (bot.attackCd > 0) bot.attackCd--;

  // 1. Holding caught item -> aim at nearest enemy and release
  if (room.towel.phase === "holding") {
    const t = nearestEnemy(room);
    const dx = t ? t.x - p.x : 0;
    const dy = t ? t.y - p.y : -1;
    const mv = towardMove(dx, dy);
    bot.throwAimFrames++;
    if (bot.throwAimFrames < 3) return frame(mv.mx * 0.5, mv.my * 0.5, BTN.TOWEL, 0);
    bot.throwAimFrames = 0;
    return frame(mv.mx * 0.5, mv.my * 0.5, 0, 0);
  }

  // 2. Incoming catchable projectile -> open towel right before contact
  for (const pr of room.projectiles) {
    if (pr.owner !== "enemy" || !pr.catchable) continue;
    if (pr.grace >= 0) return frame(0, 0, BTN.TOWEL, room.towel.phase === "idle" ? BTN.TOWEL : 0);
    let x = pr.x;
    let y = pr.y;
    let z = pr.z;
    let vz = pr.vz;
    for (let k = 1; k <= 8; k++) {
      x += pr.vx;
      y += pr.vy;
      vz -= pr.gravity;
      z += vz;
      if (Math.hypot(x - p.x, y - p.y) < TOWEL.radius && z < 190) {
        if (k <= 4 && room.towel.phase === "idle" && room.towel.cooldown === 0)
          return frame(0, 0, BTN.TOWEL, BTN.TOWEL);
        if (room.towel.phase === "open") return frame(0, 0, BTN.TOWEL, 0);
        return frame(0, 0, 0, 0);
      }
    }
  }
  if (room.towel.phase === "open") return frame(0, 0, BTN.TOWEL, 0);

  // 3. Fire Ball Launcher when charged and enemy is lined up
  const e = nearestEnemy(room);
  if (e) {
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.hypot(dx, dy);
    const mv = towardMove(dx, dy);
    if (g.launcher.unlocked && g.launcher.shots > 0 && g.launcher.cooldown === 0 && d > 150 && d < 600) {
      return frame(mv.mx * 0.5, mv.my * 0.5, 0, BTN.SPECIAL);
    }
    if (d < 100) {
      if (bot.attackCd === 0 && p.state !== "light" && p.state !== "heavy") {
        bot.attackCd = 14;
        return frame(mv.mx * 0.3, mv.my * 0.3, 0, f % 3 === 0 ? BTN.HEAVY : BTN.LIGHT);
      }
      return frame(mv.mx * 0.3, mv.my * 0.3, 0, 0);
    }
    return followPath(bot, room, e.x, e.y, f);
  }

  // 4. Head for the boss trigger
  const t = level.bossTrigger;
  return followPath(bot, room, t.x + t.w / 2, t.y + t.h / 2, f);
}

function nearestEnemy(room: RoomState) {
  let best = null;
  let bd = Infinity;
  for (const e of room.enemies) {
    if (e.state === "ko") continue;
    const d = Math.hypot(e.x - room.player.x, e.y - room.player.y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

function followPath(bot: Bot, room: RoomState, tx: number, ty: number, f: number): InputFrame {
  const p = room.player;
  if (!bot.path || f - bot.pathFrame > 20) {
    bot.path = findPath(bot.grid!, p.x, p.y, tx, ty);
    bot.pathFrame = f;
  }
  const path = bot.path;
  if (!path || path.length === 0) {
    const mv = towardMove(tx - p.x, ty - p.y);
    return frame(mv.mx, mv.my, 0, 0);
  }
  while (path.length > 1 && Math.hypot(path[0].x - p.x, path[0].y - p.y) < 30) path.shift();
  const wp = path[Math.min(1, path.length - 1)];
  const mv = towardMove(wp.x - p.x, wp.y - p.y);
  return frame(mv.mx, mv.my, 0, 0);
}

function bossInput(bot: Bot, g: GameState, s: BossState): InputFrame {
  const def = getBoss(s.bossId);
  const p = s.player;
  const b = s.boss;
  if (bot.attackCd > 0) bot.attackCd--;

  if (s.phase === "finish" && s.matcher) {
    // Dynamically input this boss's exact finisher sequence relative to boss side!
    const step = s.matcher.steps[s.matcher.index];
    const press = step !== undefined && bot.seqStep % 3 === 0 ? resolveStep(step, isBossOnRight(s)) : 0;
    bot.seqStep++;
    return frame(0, 0, 0, press);
  }
  if (s.phase !== "fight") return frame(0, 0, 0, 0);

  if (s.towel.phase === "holding") return frame(0, 0, 0, 0); // release => throw at boss

  const box = playerBox(p);
  const cy = p.y + (box.y1 - box.y0) / 2;
  let jump = false;
  let crouch = false;

  // React to active charge / swoop / hook hazards
  const atk = bossAttackBox(def, b);
  if (atk) {
    if (b.pattern === "charge" && b.x - p.x > -20 && b.x - p.x < 195 && p.onGround) jump = true;
    else if (b.pattern === "swoop" && b.x - p.x > -140 && b.x - p.x < 230) crouch = true;
  }
  if (b.hookActive && Math.abs(b.hookX - p.x) < 190) crouch = true;

  // React to incoming projectiles
  for (const pr of s.projectiles) {
    if (pr.owner !== "boss") continue;
    if (pr.catchable) {
      if (pr.grace >= 0) return frame(0, 0, BTN.TOWEL, s.towel.phase === "idle" ? BTN.TOWEL : 0);
      let x = pr.x;
      let y = pr.y;
      let vy = pr.vy;
      for (let k = 1; k <= 8; k++) {
        x += pr.vx;
        if (pr.waveAmp && pr.waveBaseY !== undefined && pr.waveFreq) {
          y = pr.waveBaseY + Math.sin(((pr.waveAge ?? 0) + k) * pr.waveFreq) * pr.waveAmp;
        } else {
          vy -= pr.gravity;
          y += vy;
        }
        if (Math.hypot(x - p.x, y - cy) < TOWEL.radius + 30) {
          if (k <= 3 && s.towel.phase === "idle" && s.towel.cooldown === 0) return frame(0, 0, BTN.TOWEL, BTN.TOWEL);
          if (s.towel.phase === "open") return frame(0, 0, BTN.TOWEL, 0);
          return frame(0, 0, 0, 0);
        }
      }
      continue;
    }
    const dx = pr.x - p.x;
    if (pr.vx < 0) {
      if (pr.y < 85 && dx > -10 && dx < 185) jump = true;
      else if (pr.y > 130 && dx > -95 && dx < 195) crouch = true;
    }
  }

  if (s.towel.phase === "open") return frame(0, 0, BTN.TOWEL, 0);
  if (jump && p.onGround) return frame(1, 0, BTN.RIGHT, BTN.UP);
  if (!p.onGround && b.pattern === "charge" && b.subPhase === 0) return frame(1, 0, BTN.RIGHT, 0);
  if (crouch) return frame(0, 1, BTN.DOWN, 0);

  // Step safely into rain gap when non-catchable or warning targets threaten Sonny
  if (b.rainTargets.length > 0 && b.rainTargets.some((tx) => Math.abs(tx - p.x) < 75)) {
    const leftSafe = b.rainTargets.every((tx) => Math.abs(tx - (p.x - 90)) >= 70);
    return leftSafe && p.x > 260 ? frame(-1, 0, BTN.LEFT, 0) : frame(1, 0, BTN.RIGHT, 0);
  }
  const rainDrop = s.projectiles.find((pr) => pr.owner === "boss" && pr.vx === 0 && pr.vy < 0 && pr.catchable);
  if (rainDrop && Math.abs(rainDrop.x - p.x) > 36 && Math.abs(rainDrop.x - p.x) < 320) {
    return rainDrop.x > p.x ? frame(1, 0, BTN.RIGHT, 0) : frame(-1, 0, BTN.LEFT, 0);
  }

  // Fire Ball Launcher when ready (except during invulnerable transform)
  if (g.launcher.unlocked && g.launcher.shots > 0 && g.launcher.cooldown === 0 && b.phase !== "transform") {
    return frame(0, 0, 0, BTN.SPECIAL);
  }

  const bb = bossBox(def, b);
  const gap = bb.x0 - box.x1;
  const vulnerable = b.pattern === "taunt" && b.phase === "active";
  if (vulnerable) {
    if (gap > 100) return frame(1, 0, BTN.RIGHT, 0);
    if (bot.attackCd === 0) {
      bot.attackCd = 34;
      return frame(0, 0, 0, BTN.HEAVY);
    }
    return frame(0, 0, 0, 0);
  }
  if (gap < 380) return frame(-1, 0, BTN.LEFT, 0);
  if (gap > 620) return frame(1, 0, BTN.RIGHT, 0);
  return frame(0, 0, 0, 0);
}

function chaseInput(s: ChaseState): InputFrame {
  if (s.phase !== "drive") return frame(0, 0, 0, 0);
  // Score every lane by safety (distance to nearest car/telegraph) + pickup bonus + distance from current lane
  const curLane = nearestLane(s.playerX);
  let bestLane = curLane;
  let bestScore = -1e9;
  for (let l = 0; l < CHASE.lanes.length; l++) {
    let sc = -Math.abs(l - curLane) * 35;
    for (const c of s.cars) {
      if (c.knocked || c.lane !== l) continue;
      if (c.telegraph > 0) sc -= 800;
      else if (c.y < s.playerY + 140) sc -= Math.max(0, 1400 - Math.max(0, s.playerY - c.y));
    }
    for (const pk of s.pickups) {
      if (pk.lane === l && pk.y < s.playerY) sc += 120;
    }
    if (sc > bestScore) {
      bestScore = sc;
      bestLane = l;
    }
  }
  const tx = laneX(bestLane);
  const dx = tx - s.playerX;
  const mx = Math.abs(dx) < 10 ? 0 : dx > 0 ? 1 : -1;
  return frame(mx, 0, mx > 0 ? BTN.RIGHT : mx < 0 ? BTN.LEFT : 0, 0);
}

function labyrinthInput(s: LabyrinthState): InputFrame {
  // Walk smoothly toward far-wall center doorway (960, 150)
  const dx = 960 - s.x;
  const dy = 140 - s.y;
  const mv = towardMove(dx, dy);
  return frame(mv.mx, mv.my, 0, 0);
}

/** One input frame for the current game state. */
export function botInput(bot: Bot, g: GameState): InputFrame {
  if (bot.stageId !== g.stageId || bot.lastScene !== g.scene) {
    bot.stageId = g.stageId;
    bot.lastScene = g.scene;
    bot.grid = null;
    bot.path = null;
    bot.seqStep = 0;
  }
  const f = g.frame;
  switch (g.scene) {
    case "title":
    case "map":
    case "intro":
    case "bossCard":
    case "finisher":
    case "results":
    case "ending":
    case "gameover":
      return f % 25 === 0 ? frame(0, 0, 0, BTN.CONFIRM) : frame(0, 0, 0, 0);
    case "room":
      return g.play?.kind === "room" ? roomInput(bot, g, g.play.state, f) : frame(0, 0, 0, 0);
    case "boss":
      return g.play?.kind === "boss" ? bossInput(bot, g, g.play.state) : frame(0, 0, 0, 0);
    case "chase":
      return g.play?.kind === "chase" ? chaseInput(g.play.state) : frame(0, 0, 0, 0);
    case "labyrinth":
      return g.play?.kind === "labyrinth" ? labyrinthInput(g.play.state) : frame(0, 0, 0, 0);
    default:
      return frame(0, 0, 0, 0);
  }
}
