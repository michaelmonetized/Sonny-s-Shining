/**
 * Level 7 ("Harry's Holy Haulers") — 100% painted chop-shop airplane hangar layers,
 * rusted car wrecks, tire stacks, oil slicks, 2.5 Hz / 0 Hz sparking electrical wires,
 * overhead steel crane winch hook, Hyena Mechanic enemies, and Layer 2 hangar foreground framing.
 */
import type { LevelDef } from "../data/types";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { FLOOR_SY } from "../logic/projection";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { OVERHAUL_FRAMES } from "./atlasData";
import { line, type Ctx } from "./ink";
import { drawCornerForegroundPair, stageAmbientAlpha } from "./overhaulShared";
import type { WaitressPose } from "./waitress";

export function drawLevel7RoomBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  L: LevelDef,
  camY: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const wallImg = O?.["level7-bg-room-wall"];
  const floorImg = O?.["level7-bg-room-floor"];
  if (!wallImg || !floorImg) return false;

  const y0 = L.wallBase - camY;
  const shift = Math.round(camY * 0.12);
  if (y0 > -80) {
    const wy = Math.round(y0 - 640 + shift);
    ctx.drawImage(wallImg, 0, wy, 1920, 640);

    // Subtle warm tungsten cage lamp glow (strictly 0 Hz static when reducedFlashing ON!)
    const lampA = stageAmbientAlpha(animTick, reducedFlashing, 0.1, 0.025, 0.1, 0.4);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const lx of [240, 1680]) {
      const grad = ctx.createRadialGradient(lx, wy + 258, 12, lx, wy + 258, 175);
      grad.addColorStop(0, `rgba(255, 214, 118, ${lampA.toFixed(3)})`);
      grad.addColorStop(1, "rgba(255, 214, 118, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, wy + 258, 175, 0, Math.PI * 2);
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

export function drawLevel7BossBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  playerX: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const arenaImg = O?.["level7-bg-boss"];
  if (!arenaImg) return false;
  const px = Math.max(-24, Math.min(24, Math.round((960 - playerX) * 0.028)));
  ctx.save();
  ctx.drawImage(arenaImg, -30 + px, -16, 1980, 1112);

  // Subtle warm ceiling cage lamp pools (0 Hz static when reducedFlashing ON)
  const lampA = stageAmbientAlpha(animTick, reducedFlashing, 0.09, 0.025, 0.11, 0.9);
  ctx.globalCompositeOperation = "screen";
  for (const lx of [315 + px, 1630 + px]) {
    const grad = ctx.createRadialGradient(lx, 270, 14, lx, 270, 185);
    grad.addColorStop(0, `rgba(255, 216, 126, ${lampA.toFixed(3)})`);
    grad.addColorStop(1, "rgba(255, 216, 126, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, 270, 185, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return true;
}

/**
 * Draw Harry's swinging ceiling winch tow-hook (`prop_winch_hook`, sole-pivoted at `(hx, hy + 18)`
 * so its visual bottom matches the world hitbox bottom `b.hookY - 18`, clearing crouched Sonny cleanly!).
 */
export function drawLevel7WinchHook(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  hx: number,
  hy: number,
  playerX: number,
): boolean {
  if (!O?.["level7-props"]) return false;
  const px = Math.max(-24, Math.min(24, Math.round((960 - playerX) * 0.028)));
  // Anchors cleanly onto the painted riveted steel winch pulley carriage in level7_bg_boss_arena!
  const anchorX = 760 + px;
  const anchorY = 178;
  const pivotY = hy + 18;
  const shackleDist = 80;
  const tilt = Math.max(-0.35, Math.min(0.35, (anchorX - hx) * 0.00045));
  const shackleX = hx + Math.sin(tilt) * shackleDist;
  const shackleY = pivotY - Math.cos(tilt) * shackleDist;

  // Crisp 1930s hand-inked steel hoist cable (thick #0d0a07 outer ink + steel core)
  line(
    ctx,
    (c) => {
      c.moveTo(anchorX, anchorY);
      c.lineTo(shackleX, shackleY);
    },
    10,
    "#0d0a07",
  );
  line(
    ctx,
    (c) => {
      c.moveTo(anchorX, anchorY);
      c.lineTo(shackleX, shackleY);
    },
    4.5,
    "#9da3aa",
  );

  return drawOverhaulFrame(ctx, O, "level7-props", "prop_winch_hook", hx, pivotY, {
    height: 92,
    rot: tilt,
    allowMirror: false,
  });
}

export function drawLevel7ForegroundOverlay(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  parallaxX = 0,
  parallaxY = 0,
) {
  drawCornerForegroundPair(ctx, O, "level7-props", "l7_fg_left", "l7_fg_right", parallaxX, parallaxY, 260, 0.66);
}

export function drawLevel7Prop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: "carWreck" | "tireStack" | "oil" | "wire",
  x: number,
  y: number,
  opts: { w?: number; h?: number; r?: number; animTick?: number; reducedFlashing?: boolean } = {},
): boolean {
  if (!O?.["level7-props"]) return false;
  switch (kind) {
    case "carWreck": {
      const img = O["level7-props"];
      const f = OVERHAUL_FRAMES["level7-props"]?.prop_car_wreck;
      if (!img || !f) return false;
      const targetW = (opts.w ?? 260) + 34;
      const targetH = Math.round((targetW * f.h) / Math.max(1, f.w));
      ctx.drawImage(
        img,
        f.x,
        f.y,
        f.w,
        f.h,
        Math.round(x - 17),
        Math.round(y - targetH + 14),
        Math.round(targetW),
        targetH,
      );
      return true;
    }
    case "tireStack": {
      const r = opts.r ?? 54;
      return drawOverhaulFrame(ctx, O, "level7-props", "prop_tire_stack", x, y + 12, {
        height: Math.round(r * 2.55),
      });
    }
    case "oil": {
      const r = opts.r ?? 66;
      return drawOverhaulFrame(ctx, O, "level7-props", "prop_oil_slick", x, y, {
        height: Math.round(r * 1.38),
      });
    }
    case "wire": {
      // Strictly 0 Hz static frame 0 when reducedFlashing ON; 2.5 Hz (hold: 12) when OFF!
      const r = opts.r ?? 46;
      const tick = opts.reducedFlashing ? 0 : (opts.animTick ?? 0);
      return drawOverhaulClip(ctx, O, "prop_wire_spark", tick, x, y, {
        height: Math.round(r * 1.95),
        mirror: false,
      });
    }
  }
}

/** Level 7 Hyena Mechanic enemy renderer (100% frame-by-frame raster from level7-actors). */
export function drawMechanicOverhaul(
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
  if (!O?.["level7-actors"]) return false;
  const mirror = opts.view === "side" && opts.dir < 0;
  let clipId = "mechanic_idle";
  let tick = opts.animTick;

  if (opts.pose === "hurt" || opts.pose === "ko") {
    clipId = "mechanic_hurt";
    tick = opts.sf;
  } else if (opts.pose === "windup") {
    clipId = "mechanic_windup";
    tick = opts.sf;
  } else if (opts.pose === "swing") {
    clipId = "mechanic_swing";
    tick = opts.sf;
  } else if (opts.pose === "throwWind") {
    clipId = "mechanic_throw_wind";
    tick = opts.sf;
  } else if (opts.pose === "walk") {
    clipId = opts.view === "side" ? "mechanic_walk_side" : "mechanic_walk_front";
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
    flashColor: "#ffe8c8",
  });
}
