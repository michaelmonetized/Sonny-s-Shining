/**
 * Overhaul raster atlas renderer.
 * Anchors sprites cleanly on their pre-computed sole-line pivot, enforces ClipDef.allowMirror
 * (never flipping text-bearing sprites), and renders Cuphead-style additive hit-flashes via
 * the single reusable 640x640 scratch canvas (zero per-frame canvas allocations).
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import { evaluateClip, type ClipDef, type FrameRect } from "./anim";
import { CLIPS, OVERHAUL_FRAMES, type OverhaulAtlasKey } from "./atlasData";
import { getHitFlashScratch } from "./cache";
import type { Ctx } from "./ink";

export interface DrawFrameOpts {
  /** Desired logical screen height corresponding to f.refH (uniform aspect-preserving scale) */
  height: number;
  /** Flip horizontally around pivotX (ignored if allowMirror === false) */
  mirror?: boolean;
  /** Guard against flipping text-bearing frames (defaults true; clips enforce clip.allowMirror) */
  allowMirror?: boolean;
  /** Optional rotation in radians around the pivot */
  rot?: number;
  /** Optional extra scale multipliers (e.g. subtle impact recoil) */
  scaleX?: number;
  scaleY?: number;
  alpha?: number;
  /** 0..1 bright cyan-white Cuphead hit flash (skipped when reducedFlashing is ON) */
  flashAlpha?: number;
  flashColor?: string;
}

export function getOverhaulFrame(atlas: OverhaulAtlasKey, frameId: string): FrameRect | null {
  return OVERHAUL_FRAMES[atlas]?.[frameId] ?? null;
}

export function drawOverhaulFrame(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  atlas: OverhaulAtlasKey,
  frameId: string,
  x: number,
  y: number,
  opts: DrawFrameOpts,
): boolean {
  if (!O) return false;
  const img = O[atlas];
  if (!img) return false;
  const f = OVERHAUL_FRAMES[atlas]?.[frameId];
  if (!f || f.w <= 0 || f.h <= 0) return false;

  const s = opts.height / Math.max(1, f.refH);
  const canMirror = opts.allowMirror !== false;
  const flip = canMirror && opts.mirror ? -1 : 1;
  const sx = s * flip * (opts.scaleX ?? 1);
  const sy = s * (opts.scaleY ?? 1);

  ctx.save();
  if (opts.alpha !== undefined && opts.alpha < 1) ctx.globalAlpha *= opts.alpha;
  ctx.translate(x, y);
  if (opts.rot) ctx.rotate(opts.rot);
  ctx.scale(sx, sy);
  ctx.drawImage(img, f.x, f.y, f.w, f.h, -f.pivotX, -f.pivotY, f.w, f.h);

  // Cuphead-style bright cyan-white hit flash via ONE reusable 640x640 offscreen canvas (never mutates main { alpha: false } surface!)
  const fa = opts.flashAlpha ?? 0;
  if (fa > 0.01) {
    const scratch = getHitFlashScratch();
    if (scratch && f.w <= scratch.canvas.width && f.h <= scratch.canvas.height) {
      const sc = scratch.ctx;
      sc.globalCompositeOperation = "source-over";
      sc.clearRect(0, 0, Math.min(scratch.canvas.width, f.w + 2), Math.min(scratch.canvas.height, f.h + 2));
      sc.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
      sc.globalCompositeOperation = "source-atop";
      sc.fillStyle = opts.flashColor ?? "#dff6ff";
      sc.fillRect(0, 0, f.w, f.h);
      sc.globalCompositeOperation = "source-over";
      ctx.globalAlpha *= Math.min(0.85, fa);
      ctx.drawImage(scratch.canvas, 0, 0, f.w, f.h, -f.pivotX, -f.pivotY, f.w, f.h);
    } else {
      ctx.globalAlpha *= Math.min(0.45, fa);
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(img, f.x, f.y, f.w, f.h, -f.pivotX, -f.pivotY, f.w, f.h);
    }
  }
  ctx.restore();
  return true;
}

export function drawOverhaulClip(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  clipOrId: string | ClipDef,
  tick: number,
  x: number,
  y: number,
  opts: Omit<DrawFrameOpts, "allowMirror">,
): boolean {
  const clip = typeof clipOrId === "string" ? CLIPS[clipOrId] : clipOrId;
  if (!clip) return false;
  const sample = evaluateClip(clip, tick);
  return drawOverhaulFrame(ctx, O, clip.atlas as OverhaulAtlasKey, sample.frameId, x, y, {
    ...opts,
    allowMirror: clip.allowMirror,
  });
}
