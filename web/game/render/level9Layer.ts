/**
 * Level 9 ("Kewpie's Kicking Klipper") — 100% painted Art Deco bowling yacht deck & below-deck engine room layers,
 * 24px overscan bleed protecting the ±0.008 rad yacht sway tilt, mahogany bowling pin racks, tiered gold champagne
 * fountains, Ensemble #8 Sailor Penguins, and Layer 2 maritime/engine-room foreground framing.
 */
import type { LevelDef } from "../data/types";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { FLOOR_SY } from "../logic/projection";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { OVERHAUL_FRAMES } from "./atlasData";
import type { Ctx } from "./ink";
import { drawCornerForegroundPair, stageAmbientAlpha } from "./overhaulShared";
import type { WaitressPose } from "./waitress";

export function drawLevel9RoomBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  L: LevelDef,
  camY: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const wallImg = O?.["level9-bg-room-wall"];
  const floorImg = O?.["level9-bg-room-floor"];
  if (!wallImg || !floorImg) return false;

  const y0 = L.wallBase - camY;
  const shift = Math.round(camY * 0.12);
  // 24px horizontal/vertical overscan prevents black corner slivers when yacht deck sway rotates ±0.008 rad!
  if (y0 > -104) {
    const wy = Math.round(y0 - 652 + shift);
    ctx.drawImage(wallImg, -24, wy, 1968, 656);

    // Subtle warm glow on Lucy's upper brass porthole & marquee string bulbs (strictly 0 Hz when reducedFlashing ON!)
    const portA = stageAmbientAlpha(animTick, reducedFlashing, 0.1, 0.025, 0.09, 0.4);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const pGrad = ctx.createRadialGradient(960, wy + 295, 14, 960, wy + 295, 130);
    pGrad.addColorStop(0, `rgba(255, 218, 128, ${portA.toFixed(3)})`);
    pGrad.addColorStop(1, "rgba(255, 218, 128, 0)");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(960, wy + 295, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const totalFloorH = Math.ceil(L.depth * FLOOR_SY) + 144;
  const tileH = 480;
  const startY = Math.round(y0);
  for (let ty = startY; ty < startY + totalFloorH; ty += tileH) {
    if (ty + tileH < -24 || ty > 1104) continue;
    ctx.drawImage(floorImg, -24, ty, 1968, tileH);
  }
  return true;
}

export function drawLevel9BossBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  playerX: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const arenaImg = O?.["level9-bg-boss"];
  if (!arenaImg) return false;
  const px = Math.max(-24, Math.min(24, Math.round((960 - playerX) * 0.028)));
  ctx.save();
  ctx.drawImage(arenaImg, -30 + px, -16, 1980, 1112);

  // Subtle pulsing boiler furnace grate glow along the engine-room wall (strictly 0 Hz static when reducedFlashing ON!)
  const furnA = stageAmbientAlpha(animTick, reducedFlashing, 0.11, 0.035, 0.12, 0.6);
  ctx.globalCompositeOperation = "screen";
  for (const fx of [535 + px, 960 + px, 1385 + px]) {
    const grad = ctx.createRadialGradient(fx, 765, 16, fx, 765, 195);
    grad.addColorStop(0, `rgba(255, 164, 68, ${furnA.toFixed(3)})`);
    grad.addColorStop(1, "rgba(255, 164, 68, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(fx, 765, 195, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return true;
}

export function drawLevel9ForegroundOverlay(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  parallaxX = 0,
  parallaxY = 0,
) {
  drawCornerForegroundPair(ctx, O, "level9-props", "l9_fg_left", "l9_fg_right", parallaxX, parallaxY, 260, 0.66);
}

export function drawLevel9Prop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: "pinRack" | "fountain",
  x: number,
  y: number,
  opts: { w?: number; r?: number; animTick?: number; reducedFlashing?: boolean } = {},
): boolean {
  if (!O?.["level9-props"]) return false;
  if (kind === "pinRack") {
    const img = O["level9-props"];
    const f = OVERHAUL_FRAMES["level9-props"]?.prop_pin_rack;
    if (!img || !f) return false;
    const targetW = (opts.w ?? 170) + 18;
    const targetH = Math.round((targetW * f.h) / Math.max(1, f.w));
    ctx.drawImage(
      img,
      f.x,
      f.y,
      f.w,
      f.h,
      Math.round(x - 9),
      Math.round(y - targetH + 10),
      Math.round(targetW),
      targetH,
    );
    return true;
  }
  // Tiered Art Deco golden champagne fountain with subtle 0 Hz-safe sparkle sheen
  const r = opts.r ?? 62;
  const ok = drawOverhaulFrame(ctx, O, "level9-props", "prop_fountain", x, y + 12, {
    height: Math.round(r * 2.85),
  });
  if (ok) {
    const a = stageAmbientAlpha(opts.animTick ?? 0, opts.reducedFlashing ?? false, 0.1, 0.03, 0.14, x * 0.02);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createRadialGradient(x, y - 92, 10, x, y - 92, 86);
    g.addColorStop(0, `rgba(255, 236, 162, ${a.toFixed(3)})`);
    g.addColorStop(1, "rgba(255, 236, 162, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - 92, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return ok;
}

/** Level 9 Sailor Penguin enemy renderer (100% frame-by-frame raster from level9-actors). */
export function drawSailorOverhaul(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  opts: {
    view: "front" | "back" | "side";
    dir: 1 | -1;
    pose: WaitressPose;
    walkT: number;
    sf: number;
    animTick: number;
    height: number;
    hitFlash?: number;
    reducedFlashing?: boolean;
  },
): boolean {
  if (!O?.["level9-actors"]) return false;
  const mirror = opts.view === "side" && opts.dir < 0;
  let clipId = "sailor_idle";
  let tick = opts.animTick;

  if (opts.pose === "hurt" || opts.pose === "ko") {
    clipId = "sailor_hurt";
    tick = opts.sf;
  } else if (opts.pose === "windup") {
    clipId = "sailor_windup";
    tick = opts.sf;
  } else if (opts.pose === "swing") {
    clipId = "sailor_swing";
    tick = opts.sf;
  } else if (opts.pose === "throwWind") {
    clipId = "sailor_throw_wind";
    tick = opts.sf;
  } else if (opts.pose === "walk") {
    clipId = opts.view === "side" ? "sailor_walk_side" : "sailor_walk_front";
    tick = Math.floor(opts.walkT * 0.22);
  }

  const flashFrac = !opts.reducedFlashing && (opts.hitFlash ?? 0) > 0 ? Math.min(1, (opts.hitFlash ?? 0) / 6) : 0;
  const jitter = flashFrac > 0 ? Math.sin((opts.hitFlash ?? 0) * 2.7) * flashFrac * 6 : 0;
  const koRot = opts.pose === "ko" ? -1.15 * Math.min(1, opts.sf / 14) : 0;

  return drawOverhaulClip(ctx, O, clipId, tick, x + jitter, feetY, {
    height: opts.height,
    mirror,
    rot: koRot,
    scaleX: 1 + flashFrac * 0.12,
    scaleY: 1 - flashFrac * 0.1,
    flashAlpha: flashFrac * 0.72,
    flashColor: "#dff6ff",
  });
}
