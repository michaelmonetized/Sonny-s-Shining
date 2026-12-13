/**
 * Level 4 ("Tippi's Tantalizing Tango") 100% painted crimson cabaret layers, props
 * (suspended brass birdcages with ceiling chains, chrome dance poles, mirrored velvet booths),
 * Layer 2 burgundy theater curtains, AND shared Noir Club Patron enemy renderer (used by Levels 4 & 5!).
 */
import type { LevelDef } from "../data/types";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { FLOOR_SY } from "../logic/projection";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";
import { drawCornerForegroundPair, stageAmbientAlpha } from "./overhaulShared";
import type { WaitressPose } from "./waitress";

export function drawLevel4RoomBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  L: LevelDef,
  camY: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const wallImg = O?.["level4-bg-room-wall"];
  const floorImg = O?.["level4-bg-room-floor"];
  if (!wallImg || !floorImg) return false;

  const y0 = L.wallBase - camY;
  const shift = Math.round(camY * 0.12);
  if (y0 > -80) {
    const wy = Math.round(y0 - 640 + shift);
    ctx.drawImage(wallImg, 0, wy, 1920, 640);

    // Smooth <= 1.2 Hz disco-ball shimmer & warm sconce halos (0 Hz static when reducedFlashing ON)
    const discoA = stageAmbientAlpha(animTick, reducedFlashing, 0.09, 0.035, 0.11, 0);
    const sconceA = stageAmbientAlpha(animTick, reducedFlashing, 0.08, 0.025, 0.08, 1.9);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = `rgba(255, 224, 152, ${discoA.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(960, wy + 108, 165, 95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 162, 134, ${sconceA.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(150, wy + 295, 92, 92, 0, 0, Math.PI * 2);
    ctx.ellipse(1770, wy + 295, 92, 92, 0, 0, Math.PI * 2);
    ctx.fill();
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

export function drawLevel4BossBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  playerX: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const arenaImg = O?.["level4-bg-boss"];
  if (!arenaImg) return false;
  const px = Math.max(-24, Math.min(24, Math.round((960 - playerX) * 0.028)));
  ctx.save();
  ctx.drawImage(arenaImg, -30 + px, -16, 1980, 1112);

  // Subtle cabaret disco-ball glow & warm center-stage spotlight pulse (<= 1.2 Hz / 0 Hz static)
  const discoA = stageAmbientAlpha(animTick, reducedFlashing, 0.09, 0.03, 0.1, 0.4);
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = `rgba(255, 218, 136, ${discoA.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(960 + px, 150, 175, 115, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return true;
}

export function drawLevel4ForegroundOverlay(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  parallaxX = 0,
  parallaxY = 0,
) {
  drawCornerForegroundPair(ctx, O, "level4-props", "l4_fg_left", "l4_fg_right", parallaxX, parallaxY, 260, 0.66);
}

/** Level 4 painted cabaret props: suspended brass birdcage (with extended ceiling chain), chrome pole, inward-facing velvet booth. */
export function drawLevel4Prop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: "cage" | "pole" | "booth",
  x: number,
  y: number,
  opts: { w?: number; h?: number } = {},
): boolean {
  if (!O?.["level4-props"]) return false;
  if (kind === "cage") {
    const cx = x + (opts.w ?? 190) / 2;
    const cageH = 265;
    // Extend dark hand-inked brass ceiling suspension chain cleanly up to top of frame above prop_cage!
    if (y - cageH > 0) {
      ctx.save();
      ctx.strokeStyle = "#0d0a07";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, y - cageH + 20);
      ctx.stroke();
      ctx.strokeStyle = "#c99b42";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, y - cageH + 20);
      ctx.stroke();
      ctx.restore();
    }
    return drawOverhaulFrame(ctx, O, "level4-props", "prop_cage", cx, y + 6, { height: cageH });
  }
  if (kind === "pole") {
    return drawOverhaulFrame(ctx, O, "level4-props", "prop_pole", x, y + 10, { height: 360 });
  }
  // Velvet cabaret lounge booths mirror inward when anchored along the right wall (x > 960)
  const w = opts.w ?? 155;
  return drawOverhaulFrame(ctx, O, "level4-props", "prop_tippi_booth", x + w / 2, y + 8, {
    height: 165,
    mirror: x > 960,
  });
}

/** Shared Noir Club Patron enemy renderer (used in BOTH Level 4 Tippi & Level 5 Bessie via `patron-actors` atlas!). */
export function drawPatronEnemyOverhaul(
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
  if (!O?.["patron-actors"]) return false;
  const mirror = opts.view === "side" && opts.dir < 0;
  let clipId = "patron_enemy_idle";
  let tick = opts.animTick;

  if (opts.pose === "hurt" || opts.pose === "ko") {
    clipId = "patron_enemy_hurt";
    tick = opts.sf;
  } else if (opts.pose === "windup") {
    clipId = "patron_enemy_windup";
    tick = opts.sf;
  } else if (opts.pose === "swing") {
    clipId = "patron_enemy_swing";
    tick = opts.sf;
  } else if (opts.pose === "throwWind") {
    clipId = "patron_enemy_throw_wind";
    tick = opts.sf;
  } else if (opts.pose === "walk") {
    clipId = opts.view === "side" ? "patron_enemy_walk_side" : "patron_enemy_walk_front";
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
    flashColor: "#fff2a8",
  });
}
