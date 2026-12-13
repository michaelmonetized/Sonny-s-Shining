/**
 * Level 5 ("Bessie's Bouncing Ballroom") 100% painted Art Deco purple-and-gold nightclub layers,
 * fluted marble pillars, brass stanchion velvet ropes, purple cocktail tables & chairs,
 * Art Deco ballroom patrons & dancing couples, Gorilla Bouncer enemy sprites, and Layer 2 foreground framing.
 */
import type { LevelDef } from "../data/types";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { FLOOR_SY } from "../logic/projection";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";
import { drawCornerForegroundPair, stageAmbientAlpha } from "./overhaulShared";
import type { WaitressPose } from "./waitress";

export function drawLevel5RoomBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  L: LevelDef,
  camY: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const wallImg = O?.["level5-bg-room-wall"];
  const floorImg = O?.["level5-bg-room-floor"];
  if (!wallImg || !floorImg) return false;

  const y0 = L.wallBase - camY;
  const shift = Math.round(camY * 0.12);
  if (y0 > -80) {
    const wy = Math.round(y0 - 640 + shift);
    ctx.drawImage(wallImg, 0, wy, 1920, 640);

    // Subtle Art Deco sunrise door & twin speaker bass-pulse glow (strictly 0 Hz static when reducedFlashing ON)
    const doorA = stageAmbientAlpha(animTick, reducedFlashing, 0.08, 0.025, 0.1, 0.4);
    const spkA = stageAmbientAlpha(animTick, reducedFlashing, 0.07, 0.035, 0.13, 1.5);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = `rgba(116, 226, 232, ${doorA.toFixed(3)})`;
    ctx.fillRect(740, wy + 225, 440, 390);
    ctx.fillStyle = `rgba(196, 128, 255, ${spkA.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(290, wy + 455, 130, 130, 0, 0, Math.PI * 2);
    ctx.ellipse(1630, wy + 455, 130, 130, 0, 0, Math.PI * 2);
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

export function drawLevel5BossBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  playerX: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const arenaImg = O?.["level5-bg-boss"];
  if (!arenaImg) return false;
  const px = Math.max(-24, Math.min(24, Math.round((960 - playerX) * 0.028)));
  ctx.save();
  ctx.drawImage(arenaImg, -30 + px, -16, 1980, 1112);

  const glowA = stageAmbientAlpha(animTick, reducedFlashing, 0.08, 0.03, 0.12, 0.6);
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = `rgba(130, 232, 236, ${glowA.toFixed(3)})`;
  ctx.fillRect(830 + px, 355, 260, 290);
  ctx.restore();
  return true;
}

export function drawLevel5ForegroundOverlay(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  parallaxX = 0,
  parallaxY = 0,
) {
  drawCornerForegroundPair(ctx, O, "level5-props", "l5_fg_left", "l5_fg_right", parallaxX, parallaxY, 260, 0.65);
}

export function drawLevel5Prop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: "pillar" | "velvetRope" | "tableBack" | "tableFront",
  x: number,
  y: number,
  opts: { w?: number; r?: number; animTick?: number; seed?: number; reducedFlashing?: boolean } = {},
): boolean {
  if (!O?.["level5-props"]) return false;
  switch (kind) {
    case "pillar":
      return drawOverhaulFrame(ctx, O, "level5-props", "prop_pillar", x, y + 12, { height: 270 });
    case "velvetRope": {
      const w = opts.w ?? 260;
      return drawOverhaulFrame(ctx, O, "level5-props", "prop_velvet_rope", x + w / 2, y + 12, {
        height: 112,
        scaleX: Math.max(0.85, w / 210),
      });
    }
    case "tableBack":
      return drawOverhaulFrame(ctx, O, "level5-props", "prop_bessie_chairs", x, y + 6, { height: 146 });
    case "tableFront": {
      const ok = drawOverhaulFrame(ctx, O, "level5-props", "prop_bessie_table", x, y + 10, { height: 150 });
      if (ok) {
        const a = stageAmbientAlpha(opts.animTick ?? 0, opts.reducedFlashing ?? false, 0.11, 0.03, 0.11, opts.seed ?? 0);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = `rgba(255, 214, 128, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(x, y - 94, 42, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return ok;
    }
  }
}

export function drawLevel5Patron(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  y: number,
  variant: number,
  animTick: number,
  lookRight: boolean,
): boolean {
  if (!O?.["level5-actors"]) return false;
  const bob = Math.sin(animTick * 0.08 + variant * 1.7) * 3;
  const tilt = Math.sin(animTick * 0.05 + variant * 2.3) * 0.04;
  return drawOverhaulFrame(ctx, O, "level5-actors", `bessie_patron_${variant % 4}`, x, y + 8 + bob, {
    height: 108,
    mirror: !lookRight,
    rot: tilt,
  });
}

export function drawLevel5Dancer(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  y: number,
  phase: number,
  height: number,
  animTick: number,
): boolean {
  if (!O?.["level5-actors"]) return false;
  const swayRot = Math.sin(phase * 6) * 0.05;
  const bob = Math.abs(Math.sin(phase * 6)) * 6;
  return drawOverhaulClip(ctx, O, "bessie_crowd_dancer", animTick + Math.round(phase * 20), x, y - bob, {
    height,
    rot: swayRot,
  });
}

/** Level 5 Gorilla Bouncer enemy renderer (100% frame-by-frame raster from level5-actors). */
export function drawBouncerOverhaul(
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
  if (!O?.["level5-actors"]) return false;
  const mirror = opts.view === "side" && opts.dir < 0;
  let clipId = "bouncer_idle";
  let tick = opts.animTick;

  if (opts.pose === "hurt" || opts.pose === "ko") {
    clipId = "bouncer_hurt";
    tick = opts.sf;
  } else if (opts.pose === "windup" || opts.pose === "throwWind") {
    clipId = "bouncer_windup";
    tick = opts.sf;
  } else if (opts.pose === "swing") {
    clipId = "bouncer_swing";
    tick = opts.sf;
  } else if (opts.pose === "walk") {
    clipId = opts.view === "side" ? "bouncer_walk_side" : "bouncer_walk_front";
    tick = Math.floor(opts.walkT * 0.18);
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
