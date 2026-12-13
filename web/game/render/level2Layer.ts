/**
 * Level 2 ("Charlie's Cracking Cantina") 100% painted raster layers, props, hazards,
 * Kitchen Rat enemy sprites, alley steam vents, and Layer 2 silhouetted foreground framing.
 */
import type { LevelDef } from "../data/types";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { FLOOR_SY } from "../logic/projection";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { OVERHAUL_FRAMES } from "./atlasData";
import type { Ctx } from "./ink";
import { drawCornerForegroundPair, stageAmbientAlpha } from "./overhaulShared";
import type { WaitressPose } from "./waitress";

const ALLEY_MISTS: readonly { id: string; baseX: number; baseY: number; speed: number; h: number; phase: number }[] = [
  { id: "fx_smoke_0", baseX: 310, baseY: 380, speed: 0.28, h: 165, phase: 0.4 },
  { id: "fx_smoke_1", baseX: 1610, baseY: 350, speed: 0.24, h: 180, phase: 2.6 },
  { id: "fx_smoke_2", baseX: 960, baseY: 290, speed: 0.2, h: 150, phase: 4.5 },
];

export function drawLevel2RoomBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  L: LevelDef,
  camY: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const wallImg = O?.["level2-bg-room-wall"];
  const floorImg = O?.["level2-bg-room-floor"];
  if (!wallImg || !floorImg) return false;

  const y0 = L.wallBase - camY;
  const wallParallaxShift = Math.round(camY * 0.12);
  if (y0 > -80) {
    const wy = Math.round(y0 - 640 + wallParallaxShift);
    ctx.drawImage(wallImg, 0, wy, 1920, 640);

    // Subtle warm glow on dangling tungsten bulb, "CHARLIE'S" marquee & truck headlights (0 Hz static when reducedFlashing ON)
    const bulbA = stageAmbientAlpha(animTick, reducedFlashing, 0.11, 0.03, 0.12, 0.3);
    const signA = stageAmbientAlpha(animTick, reducedFlashing, 0.07, 0.025, 0.09, 1.8);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const bulbGrad = ctx.createRadialGradient(960, wy + 180, 12, 960, wy + 180, 185);
    bulbGrad.addColorStop(0, `rgba(255, 224, 132, ${bulbA.toFixed(3)})`);
    bulbGrad.addColorStop(1, "rgba(255, 224, 132, 0)");
    ctx.fillStyle = bulbGrad;
    ctx.beginPath();
    ctx.arc(960, wy + 180, 185, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 196, 92, ${signA.toFixed(3)})`;
    ctx.fillRect(105, wy + 195, 345, 95);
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

export function drawLevel2BossBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  playerX: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const arenaImg = O?.["level2-bg-boss"];
  if (!arenaImg) return false;
  const px = Math.max(-24, Math.min(24, Math.round((960 - playerX) * 0.028)));
  ctx.save();
  ctx.drawImage(arenaImg, -30 + px, -16, 1980, 1112);

  const bulbA = stageAmbientAlpha(animTick, reducedFlashing, 0.12, 0.03, 0.11, 0.7);
  ctx.globalCompositeOperation = "screen";
  const bx = 960 + px;
  const by = 190;
  const grad = ctx.createRadialGradient(bx, by, 14, bx, by, 210);
  grad.addColorStop(0, `rgba(255, 226, 138, ${bulbA.toFixed(3)})`);
  grad.addColorStop(1, "rgba(255, 226, 138, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(bx, by, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return true;
}

export function drawLevel2ForegroundOverlay(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  animTick: number,
  parallaxX = 0,
  parallaxY = 0,
) {
  if (!O) return;
  if (O["fx-shared"]) {
    for (const sm of ALLEY_MISTS) {
      const cycle = (animTick * sm.speed + sm.phase * 40) % 220;
      const alpha = Math.sin((cycle / 220) * Math.PI) * 0.2;
      const sway = Math.sin(animTick * 0.03 + sm.phase) * 16;
      drawOverhaulFrame(
        ctx,
        O,
        "fx-shared",
        sm.id,
        sm.baseX + sway + parallaxX * 0.6,
        sm.baseY - cycle * 0.45 - parallaxY * 0.08,
        { height: sm.h, alpha },
      );
    }
  }
  drawCornerForegroundPair(ctx, O, "level2-props", "l2_fg_left", "l2_fg_right", parallaxX, parallaxY, 255, 0.64);
}

/** Level 2 painted props: dual-aspect dumpsters (170x240 flank & 260x130 mid-alley), crate stacks, steam vent grates & Y-sorted steam plumes. */
export function drawLevel2Prop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: "dumpster" | "boxStack" | "steamGrate" | "steamPlume",
  x: number,
  y: number,
  opts: { w?: number; h?: number; r?: number; active?: boolean; warning?: boolean; animTick?: number; reducedFlashing?: boolean } = {},
): boolean {
  if (kind === "steamPlume") {
    if (!O?.["fx-shared"]) return false;
    const tick = opts.animTick ?? 0;
    const reduced = opts.reducedFlashing ?? false;
    const pulse = reduced ? 1 : 0.94 + Math.sin(tick * 0.35) * 0.08;
    const r = opts.r ?? 56;
    drawOverhaulFrame(ctx, O, "fx-shared", "fx_steam", x, y + 6, {
      height: Math.round(r * 3.1 * pulse),
      alpha: 0.92,
      scaleX: pulse,
    });
    return true;
  }

  if (!O?.["level2-props"]) return false;
  if (kind === "dumpster") {
    const img = O["level2-props"];
    const f = OVERHAUL_FRAMES["level2-props"]?.prop_dumpster;
    if (!img || !f) return false;
    const targetW = (opts.w ?? 220) + 26;
    const targetH = Math.max(132, (opts.h ?? 85) + 78);
    // Fit both narrow flank dumpsters (170x240) and wide mid-alley dumpsters (260x130) cleanly onto footprint!
    ctx.drawImage(img, f.x, f.y, f.w, f.h, Math.round(x - 13), Math.round(y - targetH + 14), Math.round(targetW), Math.round(targetH));
    return true;
  }
  if (kind === "boxStack") {
    const r = opts.r ?? 54;
    return drawOverhaulFrame(ctx, O, "level2-props", "prop_boxstack", x, y + 14, { height: Math.round(r * 2.75) });
  }
  // steamGrate (floor layer; warning glow respects reducedFlashing 0 Hz!)
  const r = opts.r ?? 56;
  const ok = drawOverhaulFrame(ctx, O, "level2-props", "prop_steam_grate", x, y, {
    height: Math.round(r * 1.45),
    scaleY: 0.72,
  });
  if (ok && (opts.warning || opts.active)) {
    const a = opts.active
      ? 0.28
      : stageAmbientAlpha(opts.animTick ?? 0, opts.reducedFlashing ?? false, 0.14, 0.06, 0.2, 0);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = opts.active ? `rgba(232, 244, 248, ${a.toFixed(3)})` : `rgba(255, 206, 86, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.95, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return ok;
}

/** Level 2 Kitchen Rat enemy renderer (100% frame-by-frame raster from level2-actors). */
export function drawKitchenRatOverhaul(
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
  if (!O?.["level2-actors"]) return false;
  const mirror = opts.view === "side" && opts.dir < 0;
  let clipId = "rat_idle";
  let tick = opts.animTick;

  if (opts.pose === "hurt" || opts.pose === "ko") {
    clipId = "rat_hurt";
    tick = opts.sf;
  } else if (opts.pose === "windup") {
    clipId = "rat_windup";
    tick = opts.sf;
  } else if (opts.pose === "swing") {
    clipId = "rat_swing";
    tick = opts.sf;
  } else if (opts.pose === "throwWind") {
    clipId = "rat_throw_wind";
    tick = opts.sf;
  } else if (opts.pose === "walk") {
    clipId = opts.view === "side" ? "rat_walk_side" : "rat_walk_front";
    tick = Math.floor(opts.walkT * 0.2);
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
