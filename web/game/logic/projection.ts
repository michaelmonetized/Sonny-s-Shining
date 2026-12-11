/**
 * Straight-on, front-facing orthographic projection for room mode (GDD §4.4, ART-DIRECTION).
 * The back wall is parallel to the picture plane; the floor is an orthographic playfield whose
 * depth axis is only compressed vertically. Screen x never depends on depth: this is NOT a
 * 3/4 (rotated) isometric view.
 */
export const TILE = 100;
export const FLOOR_SY = 0.55;

export interface Camera {
  x: number;
  y: number;
}

/** wallBase = screen-space y (before camera) of the floor line at depth y = 0 */
export function toScreen(x: number, y: number, z: number, cam: Camera, wallBase: number) {
  return { sx: x - cam.x, sy: wallBase + y * FLOOR_SY - z - cam.y };
}

export function fromScreen(sx: number, sy: number, cam: Camera, wallBase: number) {
  return { x: sx + cam.x, y: (sy + cam.y - wallBase) / FLOOR_SY };
}

/** Painter's order: further from the camera (smaller y) draws first. */
export function depthKey(y: number, z = 0): number {
  return y * 1000 + z * 0.001;
}
