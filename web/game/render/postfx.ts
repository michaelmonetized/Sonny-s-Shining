/**
 * Global 1930s celluloid post layer (single-pass pre-baked grain + vignette + subtle edge flicker)
 * and Sonny-original 1935 hand-lettered flickering title cards ("READY?" -> "LAST CALL!", "KNOCKOUT!").
 *
 * Accessibility invariants:
 * - When `filmGrain === false`, post grain & flicker are completely disabled.
 * - When `reducedFlashing === true`, flicker, frame jitter, and card ink-invert flashes drop strictly to 0 Hz static.
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import { OVERHAUL_FRAMES } from "./atlasData";
import type { Ctx } from "./ink";

/** Compute deterministic post-layer state for unit tests & renderer (0 Hz static under reducedFlashing). */
export function postLayerParams(tick: number, enabled: boolean, reducedFlashing: boolean): {
  active: boolean;
  frameIndex: number;
  alpha: number;
  edgeFlicker: number;
} {
  if (!enabled) return { active: false, frameIndex: 0, alpha: 0, edgeFlicker: 0 };
  if (reducedFlashing) {
    // Strictly static frame 0 (spotless vignette + light fixed grain), 0 Hz flicker!
    return { active: true, frameIndex: 0, alpha: 0.82, edgeFlicker: 0 };
  }
  // Cycle 4 pre-baked grain frames at 15 fps (every 4 ticks at 60 Hz)
  const safeTick = Math.max(0, Math.floor(tick));
  const frameIndex = Math.floor(safeTick / 4) % 4;
  // Subtle celluloid projector flicker <= 2.5 Hz (period 24+ ticks), tiny amplitude <= 0.025
  const wave = Math.sin((safeTick / 26) * Math.PI * 2);
  const edgeFlicker = wave * 0.024;
  const alpha = 0.84 + edgeFlicker;
  return { active: true, frameIndex, alpha, edgeFlicker };
}

/** Single-pass composite of pre-baked 480x270 grain+vignette frame over the 1920x1080 viewport. */
export function drawPostLayer(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  tick: number,
  enabled: boolean,
  reducedFlashing: boolean,
) {
  const p = postLayerParams(tick, enabled, reducedFlashing);
  if (!p.active) return;
  const img = O?.["post-grain"];
  if (!img) return;
  const f = OVERHAUL_FRAMES["post-grain"]?.[`grain_${p.frameIndex}`];
  if (!f) return;

  ctx.save();
  ctx.globalAlpha = p.alpha;
  ctx.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, 1920, 1080);
  ctx.restore();
}

/** Deterministic film-title-card jitter & flicker parameters (matching Cuphead sheets 16 & 17; 0 Hz when reducedFlashing ON). */
export function titleCardJitter(tick: number, reducedFlashing: boolean): { dx: number; dy: number; rot: number; invertFlash: boolean } {
  if (reducedFlashing) return { dx: 0, dy: 0, rot: 0, invertFlash: false };
  const step = Math.floor(Math.max(0, tick) / 2); // drawn on twos!
  const jitterX = [0, 3, -2, 2, -3, 1][step % 6];
  const jitterY = [0, -2, 2, -1, 3, -2][step % 6];
  const rot = [0, 0.012, -0.01, 0.008, -0.014, 0.006][step % 6];
  // Periodic brief film-frame flicker (every 12 ticks = 2.5 Hz max, strictly <= 3 Hz!)
  const invertFlash = (Math.floor(Math.max(0, tick) / 2) % 12) === 5;
  return { dx: jitterX, dy: jitterY, rot, invertFlash };
}

/**
 * Draw Sonny-original 1935 hand-lettered film title card ("READY?", "LAST CALL!", "KNOCKOUT!").
 * Uses pre-drawn raster art from `hud-cards` atlas; never falls back to Cuphead copy.
 */
export function drawTitleCard(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  cardId: "card_ready" | "card_last_call" | "card_knockout",
  progress: number,
  tick: number,
  reducedFlashing: boolean,
  cx = 960,
  cy = 430,
  targetH = 260,
): boolean {
  const img = O?.["hud-cards"];
  const f = OVERHAUL_FRAMES["hud-cards"]?.[cardId];
  if (!img || !f) return false;

  const t = Math.max(0, Math.min(1, progress));
  // Punchy pop-in & quick fade-out like Cuphead sheet 16/17
  const pop = t < 0.14 ? 0.55 + (t / 0.14) * 0.58 : t < 0.24 ? 1.13 - ((t - 0.14) / 0.1) * 0.13 : t > 0.86 ? 1 + ((t - 0.86) / 0.14) * 0.12 : 1;
  const alpha = t < 0.08 ? t / 0.08 : t > 0.86 ? Math.max(0, (1 - t) / 0.14) : 1;
  const j = titleCardJitter(tick, reducedFlashing);
  const s = (targetH / Math.max(1, f.refH)) * pop;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx + j.dx, cy + j.dy);
  ctx.rotate(j.rot);
  ctx.scale(s, s);
  ctx.drawImage(img, f.x, f.y, f.w, f.h, -f.pivotX, -f.pivotY, f.w, f.h);
  if (j.invertFlash) {
    ctx.globalAlpha = alpha * 0.36;
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(img, f.x, f.y, f.w, f.h, -f.pivotX, -f.pivotY, f.w, f.h);
  }
  ctx.restore();
  return true;
}
