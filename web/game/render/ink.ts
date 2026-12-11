/**
 * Ink helpers: plate rules = closed shapes, outer contour drawn as a thicker ink stroke
 * BEHIND a flat fill (round joins), thinner interior lines on top. Units are whatever the
 * caller's transform is; pass `lw` = desired visible outline width in those units.
 */
import { INK } from "./palette";

export type Ctx = CanvasRenderingContext2D;
export type Pt = readonly [number, number];

/** Fill a path with an ink contour of visible width `lw` outside the fill. */
export function inked(ctx: Ctx, build: (c: Ctx) => void, fill: string, lw: number) {
  ctx.beginPath();
  build(ctx);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw * 2;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Fill only (for shadow tones inside an already-inked shape). */
export function flat(ctx: Ctx, build: (c: Ctx) => void, fill: string) {
  ctx.beginPath();
  build(ctx);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Interior line. */
export function line(ctx: Ctx, build: (c: Ctx) => void, lw: number, color = INK) {
  ctx.beginPath();
  build(ctx);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
}

/** Rubber-hose tube through a quadratic curve a -> (control) -> b. */
export function hose(ctx: Ctx, a: Pt, c: Pt, b: Pt, width: number, fill: string, lw: number) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + lw * 2;
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function ellipsePath(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) {
  c.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
  c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2);
}

/** Closed smooth blob through points (Catmull-Rom -> bezier). */
export function blobPath(c: Ctx, pts: readonly Pt[], tension = 0.5) {
  const n = pts.length;
  if (n < 3) return;
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const t = tension / 3;
    c.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) * t,
      p1[1] + (p2[1] - p0[1]) * t,
      p2[0] - (p3[0] - p1[0]) * t,
      p2[1] - (p3[1] - p1[1]) * t,
      p2[0],
      p2[1],
    );
  }
  c.closePath();
}

/** Open smooth curve through points. */
export function curvePath(c: Ctx, pts: readonly Pt[], tension = 0.5) {
  const n = pts.length;
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const t = tension / 3;
    c.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) * t,
      p1[1] + (p2[1] - p0[1]) * t,
      p2[0] - (p3[0] - p1[0]) * t,
      p2[1] - (p3[1] - p1[1]) * t,
      p2[0],
      p2[1],
    );
  }
}

/** Flat ink contact shadow, 22% alpha, no blur (shared by cutouts and code art). */
export function contactShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number) {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
