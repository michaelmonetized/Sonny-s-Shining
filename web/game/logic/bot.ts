/**
 * Seeded autoplayer. Used by the end-to-end test (room -> boss -> finisher) and by
 * `/play?autoplay` so the real renderer can be checked without a human at the keys.
 */
import { BTN, type InputFrame } from "../core/input";
import { TOWEL } from "../data/difficulty";
import { bossBox, playerBox, type BossState } from "./boss";
import type { GameState } from "./game";
import { BOSS, LEVEL } from "./game";
import { buildGrid, findPath, type NavGrid } from "./pathfind";
import type { RoomState } from "./room";

export interface Bot {
  grid: NavGrid | null;
  path: { x: number; y: number }[] | null;
  pathFrame: number;
  lastTowel: number;
  attackCd: number;
  seqStep: number;
  throwAimFrames: number;
}

export function createBot(): Bot {
  return { grid: null, path: null, pathFrame: -999, lastTowel: -999, attackCd: 0, seqStep: 0, throwAimFrames: 0 };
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

function roomInput(bot: Bot, room: RoomState, f: number): InputFrame {
  const p = room.player;
  if (!bot.grid) bot.grid = buildGrid(LEVEL, 30);
  if (bot.attackCd > 0) bot.attackCd--;

  // 1. holding a caught item: aim at the nearest enemy (or up at the bar) and throw
  if (room.towel.phase === "holding") {
    const t = nearestEnemy(room);
    const dx = t ? t.x - p.x : 0;
    const dy = t ? t.y - p.y : -1;
    const mv = towardMove(dx, dy);
    bot.throwAimFrames++;
    if (bot.throwAimFrames < 3) return frame(mv.mx * 0.5, mv.my * 0.5, BTN.TOWEL, 0);
    bot.throwAimFrames = 0;
    return frame(mv.mx * 0.5, mv.my * 0.5, 0, 0); // release => throw
  }

  // 2. incoming catchable projectile: open the towel a few frames before contact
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

  // 3. fight the nearest enemy
  const e = nearestEnemy(room);
  if (e) {
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.hypot(dx, dy);
    const mv = towardMove(dx, dy);
    if (d < 100) {
      if (bot.attackCd === 0 && p.state !== "light" && p.state !== "heavy") {
        bot.attackCd = 14;
        return frame(mv.mx * 0.3, mv.my * 0.3, 0, f % 3 === 0 ? BTN.HEAVY : BTN.LIGHT);
      }
      return frame(mv.mx * 0.3, mv.my * 0.3, 0, 0);
    }
    return followPath(bot, room, e.x, e.y, f);
  }

  // 4. head for the bar
  const t = LEVEL.bossTrigger;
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

function bossInput(bot: Bot, s: BossState): InputFrame {
  const p = s.player;
  const b = s.boss;
  if (bot.attackCd > 0) bot.attackCd--;

  if (s.phase === "finish") {
    const seq = [BTN.RIGHT, 0, BTN.RIGHT, 0, BTN.LIGHT, 0];
    const press = seq[bot.seqStep % seq.length];
    bot.seqStep++;
    return frame(0, 0, 0, press);
  }
  if (s.phase !== "fight") return frame(0, 0, 0, 0);

  if (s.towel.phase === "holding") return frame(0, 0, 0, 0); // release => throw at Bertie

  const box = playerBox(p);
  const cy = p.y + (box.y1 - box.y0) / 2;
  let jump = false;
  let crouch = false;
  for (const pr of s.projectiles) {
    if (pr.owner !== "boss") continue;
    if (pr.catchable) {
      if (pr.grace >= 0) return frame(0, 0, BTN.TOWEL, s.towel.phase === "idle" ? BTN.TOWEL : 0);
      let x = pr.x;
      let y = pr.y;
      let vy = pr.vy;
      for (let k = 1; k <= 8; k++) {
        x += pr.vx;
        vy -= pr.gravity;
        y += vy;
        if (Math.hypot(x - p.x, y - cy) < TOWEL.radius + 30) {
          if (k <= 3 && s.towel.phase === "idle" && s.towel.cooldown === 0) return frame(0, 0, BTN.TOWEL, BTN.TOWEL);
          if (s.towel.phase === "open") return frame(0, 0, BTN.TOWEL, 0);
          return frame(0, 0, 0, 0);
        }
      }
      continue;
    }
    const dx = pr.x - p.x;
    if (dx > 0 && dx < 190 && pr.vx < 0) {
      if (pr.y < 80) jump = true;
      else if (pr.y > 180) crouch = true;
    }
  }
  if (s.towel.phase === "open") return frame(0, 0, BTN.TOWEL, 0);
  if (jump && p.onGround) return frame(0, 0, 0, BTN.UP);
  if (crouch) return frame(0, 1, BTN.DOWN, 0);

  const bb = bossBox(BOSS, b);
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
  // keep a catching distance
  if (gap < 380) return frame(-1, 0, BTN.LEFT, 0);
  if (gap > 620) return frame(1, 0, BTN.RIGHT, 0);
  return frame(0, 0, 0, 0);
}

/** One input frame for the current game state. */
export function botInput(bot: Bot, g: GameState): InputFrame {
  const f = g.frame;
  switch (g.scene) {
    case "title":
    case "intro":
    case "bossCard":
    case "finisher":
    case "results":
    case "gameover":
    case "next":
      return f % 30 === 0 ? frame(0, 0, 0, BTN.CONFIRM) : frame(0, 0, 0, 0);
    case "room":
      return g.room ? roomInput(bot, g.room, f) : frame(0, 0, 0, 0);
    case "boss":
      return g.boss ? bossInput(bot, g.boss) : frame(0, 0, 0, 0);
    default:
      return frame(0, 0, 0, 0);
  }
}

