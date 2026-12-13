import type { LevelDef } from "../data/types";
import { resolveObstacle } from "./room";

export const CELL = 40;

export interface NavGrid {
  cols: number;
  rows: number;
  blocked: Uint8Array;
}

/** Walkability grid for a level at a given body radius (static obstacles + permanent damage hazards). */
export function buildGrid(level: LevelDef, radius: number): NavGrid {
  const cols = Math.ceil(level.width / CELL);
  const rows = Math.ceil(level.depth / CELL);
  const blocked = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * CELL + CELL / 2;
      const y = r * CELL + CELL / 2;
      let b = x < radius || x > level.width - radius || y < radius || y > level.depth - radius;
      for (const o of level.obstacles) {
        if (b) break;
        const p = { x, y };
        resolveObstacle(p, radius, o);
        if (p.x !== x || p.y !== y) b = true;
      }
      for (const h of level.hazards) {
        if (b) break;
        if ((h.kind === "glass" || h.kind === "wire") && Math.hypot(x - h.x, y - h.y) < h.r + radius) b = true;
      }
      blocked[r * cols + c] = b ? 1 : 0;
    }
  }
  return { cols, rows, blocked };
}

export const cellOf = (g: NavGrid, x: number, y: number) => {
  const c = Math.min(g.cols - 1, Math.max(0, Math.floor(x / CELL)));
  const r = Math.min(g.rows - 1, Math.max(0, Math.floor(y / CELL)));
  return r * g.cols + c;
};

/** BFS shortest path (8-connected, no corner cutting). Returns cell centres, or null. */
export function findPath(g: NavGrid, sx: number, sy: number, tx: number, ty: number): { x: number; y: number }[] | null {
  const start = nearestOpen(g, cellOf(g, sx, sy));
  const goal = nearestOpen(g, cellOf(g, tx, ty));
  if (start < 0 || goal < 0) return null;
  const prev = new Int32Array(g.cols * g.rows).fill(-1);
  const queue = new Int32Array(g.cols * g.rows);
  let qh = 0;
  let qt = 0;
  queue[qt++] = start;
  prev[start] = start;
  while (qh < qt) {
    const cur = queue[qh++];
    if (cur === goal) break;
    const c = cur % g.cols;
    const r = (cur - c) / g.cols;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
        const n = nr * g.cols + nc;
        if (g.blocked[n] || prev[n] !== -1) continue;
        if (dr && dc && (g.blocked[r * g.cols + nc] || g.blocked[nr * g.cols + c])) continue;
        prev[n] = cur;
        queue[qt++] = n;
      }
    }
  }
  if (prev[goal] === -1) return null;
  const path: { x: number; y: number }[] = [];
  for (let cur = goal; cur !== start; cur = prev[cur]) {
    const c = cur % g.cols;
    path.push({ x: c * CELL + CELL / 2, y: ((cur - c) / g.cols) * CELL + CELL / 2 });
  }
  path.reverse();
  return path;
}

/** Fast check whether two points lie in the same walkable connected component (used by soft-lock guard). */
export function isReachable(g: NavGrid, sx: number, sy: number, tx: number, ty: number): boolean {
  return findPath(g, sx, sy, tx, ty) !== null;
}

function nearestOpen(g: NavGrid, idx: number): number {
  if (!g.blocked[idx]) return idx;
  const c0 = idx % g.cols;
  const r0 = (idx - c0) / g.cols;
  for (let rad = 1; rad < 6; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        const c = c0 + dc;
        const r = r0 + dr;
        if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) continue;
        if (!g.blocked[r * g.cols + c]) return r * g.cols + c;
      }
    }
  }
  return -1;
}
