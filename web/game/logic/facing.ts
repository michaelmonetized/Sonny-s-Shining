export type Facing = "front" | "back" | "left" | "right";

/** Side poses only for clearly lateral motion (with hysteresis band to prevent analog diagonal flapping). */
export const SIDE_RATIO = 2.4;
export const SIDE_RATIO_EXIT = 1.8;

/**
 * 8-direction move -> sprite facing. Default/idle keeps the previous facing.
 * Diagonals read as front (toward camera, +y) or back (toward the wall, -y).
 */
export function facingFor(vx: number, vy: number, prev: Facing): Facing {
  const ax = Math.abs(vx);
  const ay = Math.abs(vy);
  if (ax < 0.05 && ay < 0.05) return prev;
  const ratio = prev === "left" || prev === "right" ? SIDE_RATIO_EXIT : SIDE_RATIO;
  if (ax > ratio * ay) return vx > 0 ? "right" : "left";
  return vy < 0 ? "back" : "front";
}

/** Unit vector for an aim direction derived from the last move. */
export function aimVector(ax: number, ay: number, facing: Facing): { x: number; y: number } {
  const m = Math.hypot(ax, ay);
  if (m > 0.05) return { x: ax / m, y: ay / m };
  switch (facing) {
    case "front":
      return { x: 0, y: 1 };
    case "back":
      return { x: 0, y: -1 };
    case "left":
      return { x: -1, y: 0 };
    case "right":
      return { x: 1, y: 0 };
  }
}
