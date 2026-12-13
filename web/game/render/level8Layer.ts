/**
 * Level 8 ("Ivy's Illuminating Imports") — 100% painted moonlit night wharf & container tower layers,
 * un-mirrored `"IMPORTS"` shipping crates, 1935 luxury import roadsters, cast-iron wharf streetlamps,
 * 2-variant Ensemble #7 Walrus Dock Workers (Brown Turtleneck + Slate-Grey Overalls), and Layer 2 dock framing.
 */
import type { LevelDef } from "../data/types";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { FLOOR_SY } from "../logic/projection";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { OVERHAUL_FRAMES } from "./atlasData";
import type { Ctx } from "./ink";
import { drawCornerForegroundPair, stageAmbientAlpha } from "./overhaulShared";
import type { WaitressPose } from "./waitress";

/** Shared vertical wall parallax shift so `drawIvyPerch` stays planted cleanly atop her container tower! */
export function level8WallParallax(camY: number): number {
  return Math.round(camY * 0.12);
}

export function drawLevel8RoomBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  L: LevelDef,
  camY: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const wallImg = O?.["level8-bg-room-wall"];
  const floorImg = O?.["level8-bg-room-floor"];
  if (!wallImg || !floorImg) return false;

  const y0 = L.wallBase - camY;
  const shift = level8WallParallax(camY);
  if (y0 > -80) {
    const wy = Math.round(y0 - 640 + shift);
    ctx.drawImage(wallImg, 0, wy, 1920, 640);

    // Subtle warm lantern shimmer on dock crates & distant Kewpie casino-yacht (strictly 0 Hz when reducedFlashing ON!)
    const yachtA = stageAmbientAlpha(animTick, reducedFlashing, 0.08, 0.025, 0.09, 0.7);
    const lanternA = stageAmbientAlpha(animTick, reducedFlashing, 0.1, 0.025, 0.11, 2.1);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const yGrad = ctx.createRadialGradient(1610, wy + 340, 20, 1610, wy + 340, 210);
    yGrad.addColorStop(0, `rgba(255, 224, 134, ${yachtA.toFixed(3)})`);
    yGrad.addColorStop(1, "rgba(255, 224, 134, 0)");
    ctx.fillStyle = yGrad;
    ctx.beginPath();
    ctx.arc(1610, wy + 340, 210, 0, Math.PI * 2);
    ctx.fill();
    for (const lx of [560, 1340]) {
      const lGrad = ctx.createRadialGradient(lx, wy + 405, 8, lx, wy + 405, 110);
      lGrad.addColorStop(0, `rgba(255, 210, 108, ${lanternA.toFixed(3)})`);
      lGrad.addColorStop(1, "rgba(255, 210, 108, 0)");
      ctx.fillStyle = lGrad;
      ctx.beginPath();
      ctx.arc(lx, wy + 405, 110, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const totalFloorH = Math.ceil(L.depth * FLOOR_SY) + 120;
  const tileH = 480;
  const startY = Math.round(y0);
  for (let ty = startY; ty < startY + totalFloorH; ty += tileH) {
    if (ty + tileH < 0 || ty > 1080) continue;
    ctx.drawImage(floorImg, 0, ty, 1920, tileH);
  }
  return true;
}

export function drawLevel8BossBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  playerX: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const arenaImg = O?.["level8-bg-boss"];
  if (!arenaImg) return false;
  const px = Math.max(-24, Math.min(24, Math.round((960 - playerX) * 0.028)));
  ctx.save();
  ctx.drawImage(arenaImg, -30 + px, -16, 1980, 1112);

  // Subtle warm wharf streetlamp & antique Tiffany crate glow (strictly 0 Hz static when reducedFlashing ON!)
  const lampA = stageAmbientAlpha(animTick, reducedFlashing, 0.1, 0.025, 0.1, 0.5);
  ctx.globalCompositeOperation = "screen";
  for (const [lx, ly, r] of [
    [255 + px, 278, 165],
    [1665 + px, 278, 165],
    [960 + px, 645, 220],
  ] as const) {
    const grad = ctx.createRadialGradient(lx, ly, 12, lx, ly, r);
    grad.addColorStop(0, `rgba(255, 214, 118, ${lampA.toFixed(3)})`);
    grad.addColorStop(1, "rgba(255, 214, 118, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return true;
}

export function drawLevel8ForegroundOverlay(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  parallaxX = 0,
  parallaxY = 0,
) {
  drawCornerForegroundPair(ctx, O, "level8-props", "l8_fg_left", "l8_fg_right", parallaxX, parallaxY, 260, 0.68);
}

/**
 * Level 8 painted props:
 * - `"container"`: riveted wooden shipping crate stenciled `"IMPORTS"` (STRICTLY `allowMirror: false, mirror: false`!)
 * - `"luxuryCar"`: 1935 midnight-blue & gold import roadster
 * - `"wharfLamp"`: cast-iron vintage streetlamp post anchoring each `L.lamps` dark-wharf light pool!
 */
export function drawLevel8Prop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: "container" | "luxuryCar" | "wharfLamp",
  x: number,
  y: number,
  opts: { w?: number; h?: number; animTick?: number; reducedFlashing?: boolean } = {},
): boolean {
  if (!O?.["level8-props"]) return false;
  if (kind === "container") {
    const img = O["level8-props"];
    const f = OVERHAUL_FRAMES["level8-props"]?.prop_container;
    if (!img || !f) return false;
    const targetW = (opts.w ?? 320) + 18;
    const targetH = Math.max(168, (opts.h ?? 88) + 96);
    // Un-mirrored direct blit so stenciled "IMPORTS" ALWAYS reads forward left-to-right!
    ctx.drawImage(
      img,
      f.x,
      f.y,
      f.w,
      f.h,
      Math.round(x - 9),
      Math.round(y - targetH + 12),
      Math.round(targetW),
      Math.round(targetH),
    );
    return true;
  }
  if (kind === "luxuryCar") {
    const img = O["level8-props"];
    const f = OVERHAUL_FRAMES["level8-props"]?.prop_luxury_car;
    if (!img || !f) return false;
    const targetW = (opts.w ?? 230) + 32;
    const targetH = Math.round((targetW * f.h) / Math.max(1, f.w));
    ctx.drawImage(
      img,
      f.x,
      f.y,
      f.w,
      f.h,
      Math.round(x - 16),
      Math.round(y - targetH + 14),
      Math.round(targetW),
      targetH,
    );
    return true;
  }
  // wharfLamp (placed cleanly on outer margins / lamp pool anchors with 0 Hz-safe lantern glow)
  const ok = drawOverhaulFrame(ctx, O, "level8-props", "prop_wharf_lamp", x, y + 6, {
    height: 192,
    allowMirror: false,
    mirror: false,
  });
  if (ok) {
    const a = stageAmbientAlpha(opts.animTick ?? 0, opts.reducedFlashing ?? false, 0.12, 0.025, 0.1, x * 0.01);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const g = ctx.createRadialGradient(x, y - 148, 8, x, y - 148, 92);
    g.addColorStop(0, `rgba(255, 218, 124, ${a.toFixed(3)})`);
    g.addColorStop(1, "rgba(255, 218, 124, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - 148, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return ok;
}

/**
 * Level 8 Walrus Dock Worker enemy renderer — dispatches BOTH canonical Ensemble #7 variants by `id % 2`:
 *   0 = Brown Turtleneck Walrus (8 full poses incl. Tiffany-lamp throw windup)
 *   1 = Slate-Grey Overalls Walrus with dual iron cargo hooks (4 poses + coiled windup telegraph)
 */
export function drawDockerOverhaul(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  opts: {
    id: number;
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
  if (!O?.["level8-actors"]) return false;
  const mirror = opts.view === "side" && opts.dir < 0;
  const variant = opts.id % 2;
  let clipId = "docker_idle";
  let tick = opts.animTick;
  let extraRot = 0;
  let extraSx = 1;
  let extraSy = 1;

  if (variant === 0) {
    if (opts.pose === "hurt" || opts.pose === "ko") {
      clipId = "docker_hurt";
      tick = opts.sf;
    } else if (opts.pose === "windup") {
      clipId = "docker_windup";
      tick = opts.sf;
    } else if (opts.pose === "swing") {
      clipId = "docker_swing";
      tick = opts.sf;
    } else if (opts.pose === "throwWind") {
      clipId = "docker_throw_wind";
      tick = opts.sf;
    } else if (opts.pose === "walk") {
      clipId = opts.view === "side" ? "docker_walk_side" : "docker_walk_front";
      tick = Math.floor(opts.walkT * 0.18);
    }
  } else {
    if (opts.pose === "hurt" || opts.pose === "ko") {
      clipId = "docker2_hurt";
      tick = opts.sf;
    } else if (opts.pose === "swing") {
      clipId = "docker2_swing";
      tick = opts.sf;
    } else if (opts.pose === "windup" || opts.pose === "throwWind") {
      clipId = "docker2_idle";
      tick = 0;
      extraSx = 1.07;
      extraSy = 0.93;
      extraRot = mirror ? 0.08 : -0.08;
    } else if (opts.pose === "walk") {
      clipId = "docker2_walk";
      tick = Math.floor(opts.walkT * 0.2);
    } else {
      clipId = "docker2_idle";
      tick = opts.animTick;
    }
  }

  const flashFrac = !opts.reducedFlashing && (opts.hitFlash ?? 0) > 0 ? Math.min(1, (opts.hitFlash ?? 0) / 6) : 0;
  const jitter = flashFrac > 0 ? Math.sin((opts.hitFlash ?? 0) * 2.7) * flashFrac * 6 : 0;
  const koRot = opts.pose === "ko" ? -1.15 * Math.min(1, opts.sf / 14) : extraRot;

  return drawOverhaulClip(ctx, O, clipId, tick, x + jitter, feetY, {
    height: opts.height,
    mirror,
    rot: koRot,
    scaleX: extraSx * (1 + flashFrac * 0.12),
    scaleY: extraSy * (1 - flashFrac * 0.1),
    flashAlpha: flashFrac * 0.72,
    flashColor: "#fff0cc",
  });
}
