export type Facing = "front" | "back" | "left" | "right";

/** Side poses only for clearly lateral motion (with hysteresis band to prevent analog diagonal flapping). */
export const SIDE_RATIO = 2.4;
export const SIDE_RATIO_EXIT = 1.8;

/** Temporal facing hysteresis: prevents 1-tick flicks or diagonal wobble from showing wrong-direction cels. */
export const FACING_DEBOUNCE_TICKS = 2;
export const FACING_MIN_DWELL_TICKS = 2;

export interface FacingState {
  facing: Facing;
  pending: Facing | null;
  pendingTicks: number;
  dwellTicks: number;
}

export function createFacingState(initial: Facing): FacingState {
  return {
    facing: initial,
    pending: null,
    pendingTicks: 0,
    dwellTicks: FACING_MIN_DWELL_TICKS,
  };
}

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

/**
 * Stateful facing update combining angular hysteresis (`facingFor`) with temporal debounce + min dwell.
 * - Ignores sub-deadzone motion (`hasIntent === false`) and clears any stale pending direction.
 * - `immediate = true` bypasses debounce (dodge-start, recovery exits while movement is held).
 */
export function stepFacing(
  st: FacingState,
  vx: number,
  vy: number,
  hasIntent: boolean,
  immediate = false,
): Facing {
  st.dwellTicks = Math.min(999, st.dwellTicks + 1);
  if (!hasIntent) {
    st.pending = null;
    st.pendingTicks = 0;
    return st.facing;
  }
  const desired = facingFor(vx, vy, st.facing);
  if (desired === st.facing) {
    st.pending = null;
    st.pendingTicks = 0;
    return st.facing;
  }
  if (immediate) {
    st.facing = desired;
    st.pending = null;
    st.pendingTicks = 0;
    st.dwellTicks = 0;
    return st.facing;
  }
  if (st.pending === desired) {
    st.pendingTicks++;
  } else {
    st.pending = desired;
    st.pendingTicks = 1;
  }
  if (st.pendingTicks >= FACING_DEBOUNCE_TICKS && st.dwellTicks >= FACING_MIN_DWELL_TICKS) {
    st.facing = desired;
    st.pending = null;
    st.pendingTicks = 0;
    st.dwellTicks = 0;
  }
  return st.facing;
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
