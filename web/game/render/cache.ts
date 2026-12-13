/**
 * Bounded, headless-safe offscreen canvas caches.
 * - Never exceeds 2 active full-width backdrop canvases (evicts with w=h=0 to release GPU memory).
 * - Returns null in headless Node/@napi-rs/canvas environments so renderers fall back to direct draw cleanly.
 */
import type { Ctx } from "./ink";

export function makeOffscreen(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === "undefined" || w <= 0 || h <= 0) return null;
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}

function releaseCanvas(c: HTMLCanvasElement) {
  c.width = 0;
  c.height = 0;
}

// Bounded 2-slot backdrop cache (key = `${stageId}:${mode}`)
const MAX_BACKDROPS = 2;
const backdrops = new Map<string, HTMLCanvasElement>();

export function getCachedBackdrop(
  key: string,
  w: number,
  h: number,
  draw: (ctx: Ctx) => void,
): HTMLCanvasElement | null {
  const hit = backdrops.get(key);
  if (hit && hit.width === Math.round(w) && hit.height === Math.round(h)) {
    // refresh LRU position
    backdrops.delete(key);
    backdrops.set(key, hit);
    return hit;
  }
  const c = makeOffscreen(w, h);
  if (!c) return null;
  const ctx = c.getContext("2d");
  if (!ctx) {
    releaseCanvas(c);
    return null;
  }
  draw(ctx);
  if (backdrops.size >= MAX_BACKDROPS) {
    const oldestKey = backdrops.keys().next().value;
    if (oldestKey !== undefined) {
      const old = backdrops.get(oldestKey);
      if (old) releaseCanvas(old);
      backdrops.delete(oldestKey);
    }
  }
  backdrops.set(key, c);
  return c;
}

// Single reusable 480x270 lightmap (1/4 logical res -> 16x cheaper fill rate, zero per-frame allocations)
let lightmap: HTMLCanvasElement | null = null;
export function getLightmap(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (!lightmap) lightmap = makeOffscreen(480, 270);
  if (!lightmap) return null;
  const ctx = lightmap.getContext("2d");
  return ctx ? { canvas: lightmap, ctx } : null;
}

// Bounded 2-slot 480x270 static vignette/glow cache
const vignettes = new Map<string, HTMLCanvasElement>();
export function getCachedVignette(key: string, draw: (ctx: Ctx, w: number, h: number) => void): HTMLCanvasElement | null {
  const hit = vignettes.get(key);
  if (hit) return hit;
  const c = makeOffscreen(480, 270);
  if (!c) return null;
  const ctx = c.getContext("2d");
  if (!ctx) {
    releaseCanvas(c);
    return null;
  }
  draw(ctx, 480, 270);
  if (vignettes.size >= 2) {
    const oldest = vignettes.keys().next().value;
    if (oldest !== undefined) {
      const old = vignettes.get(oldest);
      if (old) releaseCanvas(old);
      vignettes.delete(oldest);
    }
  }
  vignettes.set(key, c);
  return c;
}

// Bounded transparent pre-tint cache for gold projectiles (fixes { alpha: false } source-atop box bug!)
const goldTints = new Map<string, HTMLCanvasElement>();
export function getGoldTinted(img: HTMLImageElement): HTMLCanvasElement | null {
  const key = img.src || `${img.width}x${img.height}`;
  const hit = goldTints.get(key);
  if (hit) return hit;
  const c = makeOffscreen(img.width, img.height);
  if (!c) return null;
  const ctx = c.getContext("2d");
  if (!ctx) {
    releaseCanvas(c);
    return null;
  }
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(242,193,78,0.62)";
  ctx.fillRect(0, 0, c.width, c.height);
  if (goldTints.size >= 8) {
    const oldest = goldTints.keys().next().value;
    if (oldest !== undefined) {
      const old = goldTints.get(oldest);
      if (old) releaseCanvas(old);
      goldTints.delete(oldest);
    }
  }
  goldTints.set(key, c);
  return c;
}

// Single reusable 640x640 hit-flash scratch canvas (fits 480px Bertie poses cleanly, zero per-frame allocations!)
let flashScratch: HTMLCanvasElement | null = null;
export function getHitFlashScratch(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (!flashScratch) flashScratch = makeOffscreen(640, 640);
  if (!flashScratch) return null;
  const ctx = flashScratch.getContext("2d");
  return ctx ? { canvas: flashScratch, ctx } : null;
}

const extraCleaners = new Set<() => void>();
export function registerCacheCleaner(fn: () => void) {
  extraCleaners.add(fn);
}

/** Release only cached legacy backdrop canvases when entering an overhauled stage (prevents >15-31 MB coexistence). */
export function clearBackdropCache() {
  for (const c of backdrops.values()) releaseCanvas(c);
  backdrops.clear();
}

/** Release every offscreen GPU surface on dispose() or full teardown. */
export function clearRenderCaches() {
  for (const c of backdrops.values()) releaseCanvas(c);
  backdrops.clear();
  for (const c of vignettes.values()) releaseCanvas(c);
  vignettes.clear();
  for (const c of goldTints.values()) releaseCanvas(c);
  goldTints.clear();
  if (lightmap) {
    releaseCanvas(lightmap);
    lightmap = null;
  }
  if (flashScratch) {
    releaseCanvas(flashScratch);
    flashScratch = null;
  }
  for (const fn of extraCleaners) fn();
}
