/**
 * Post-Kewpie Labyrinth: 4 surreal non-combat below-deck rooms leading to the Dawn stern ending.
 * Reuses room obstacle collision & facing rules (zero duplicated collision logic). DOM-free & deterministic.
 */
import { emit, type GameEvent } from "../core/events";
import type { InputFrame } from "../core/input";
import { approach, clamp } from "../core/math";
import { PLAYER_ROOM as P } from "../data/difficulty";
import type { Obstacle } from "../data/types";
import { createFacingState, stepFacing, type Facing, type FacingState } from "./facing";
import { LOCO_GRACE_TICKS, resolveObstacle } from "./room";

export type LabyrinthRoomKind = "mirror" | "mask" | "red" | "collection";

export interface LabyrinthRoomDef {
  kind: LabyrinthRoomKind;
  title: string;
  caption: string;
  obstacles: Obstacle[];
}

export const LABYRINTH_W = 1920;
export const LABYRINTH_D = 1120;
export const LABYRINTH_WALL = 540;
export const LABYRINTH_SPEED = P.speed * 0.72;

export const LABYRINTH_ROOMS: readonly LabyrinthRoomDef[] = [
  {
    kind: "mirror",
    title: "THE MIRROR HALL",
    caption: "Every reflection looks a little less like the man who walked into Bertie's.",
    obstacles: [
      { kind: "pillar", shape: "circle", x: 520, y: 600, r: 44 },
      { kind: "pillar", shape: "circle", x: 1400, y: 600, r: 44 },
    ],
  },
  {
    kind: "mask",
    title: "THE MASK PARLOR",
    caption: "Rows of painted faces along the bulkhead. Every eye follows you to the door.",
    obstacles: [
      { kind: "table", shape: "circle", x: 640, y: 680, r: 54 },
      { kind: "table", shape: "circle", x: 1280, y: 680, r: 54 },
    ],
  },
  {
    kind: "red",
    title: "THE RED ROOM",
    caption: "Crimson velvet, overturned champagne — and one white opera glove dropped by the exit.",
    obstacles: [
      { kind: "booth", shape: "rect", x: 240, y: 420, w: 180, h: 240 },
      { kind: "booth", shape: "rect", x: 1500, y: 420, w: 180, h: 240 },
    ],
  },
  {
    kind: "collection",
    title: "THE COLLECTION",
    caption: "Your old bowling cups beside Kewpie's stolen trophies. Through the door: fresh sea air.",
    obstacles: [
      { kind: "pinRack", shape: "rect", x: 460, y: 540, w: 180, h: 100 },
      { kind: "pinRack", shape: "rect", x: 1280, y: 540, w: 180, h: 100 },
    ],
  },
];

export interface LabyrinthState {
  frame: number;
  roomIndex: number;
  roomFrames: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  facingState: FacingState;
  locoGrace: number;
  moving: boolean;
  walkT: number;
  done: boolean;
}

export function createLabyrinth(): LabyrinthState {
  return {
    frame: 0,
    roomIndex: 0,
    roomFrames: 0,
    x: 960,
    y: 980,
    vx: 0,
    vy: 0,
    facing: "back",
    facingState: createFacingState("back"),
    locoGrace: 0,
    moving: false,
    walkT: 0,
    done: false,
  };
}

export function stepLabyrinth(events: GameEvent[], s: LabyrinthState, input: InputFrame) {
  s.frame++;
  s.roomFrames++;
  if (s.done) return;

  // Combat buttons intentionally do nothing in Labyrinth; movement only
  let mx = input.mx;
  let my = input.my;
  const m = Math.hypot(mx, my);
  if (m > 1) {
    mx /= m;
    my /= m;
  }
  if (s.facingState.facing !== s.facing) {
    s.facingState.facing = s.facing;
    s.facingState.pending = null;
    s.facingState.pendingTicks = 0;
  }
  const moveIntent = m > 0.2;
  let grace = false;
  if (moveIntent) {
    s.locoGrace = LOCO_GRACE_TICKS;
  } else if (s.locoGrace > 0) {
    grace = true;
    s.locoGrace--;
  }
  s.vx = approach(s.vx, mx * LABYRINTH_SPEED, 0.9);
  s.vy = approach(s.vy, my * LABYRINTH_SPEED, 0.9);
  s.x += s.vx;
  s.y += s.vy;
  const speed = Math.hypot(s.vx, s.vy);
  s.moving = s.moving ? moveIntent || grace || speed > 0.35 : moveIntent || speed > 0.65;
  if (s.moving) s.walkT += Math.min(LABYRINTH_SPEED, speed);
  s.facing = stepFacing(s.facingState, mx, my, moveIntent, false);

  const def = LABYRINTH_ROOMS[s.roomIndex];
  for (const o of def.obstacles) resolveObstacle(s, P.radius, o);
  s.x = clamp(s.x, 180, LABYRINTH_W - 180);
  s.y = clamp(s.y, 120, LABYRINTH_D - 80);

  // Far-wall doorway at center x in [760..1160], y < 195
  if (s.roomFrames > 25 && s.y < 195 && s.x > 760 && s.x < 1160) {
    if (s.roomIndex + 1 < LABYRINTH_ROOMS.length) {
      s.roomIndex++;
      s.roomFrames = 0;
      s.x = 960;
      s.y = 980;
      s.vx = 0;
      s.vy = 0;
      s.facing = "back";
      s.facingState = createFacingState("back");
      s.locoGrace = 0;
      s.moving = false;
      if (s.roomIndex === 2) emit({ events }, { t: "giggle" });
    } else {
      s.done = true;
    }
  }
}
