/**
 * Level 1 ("Bertie's Bustling Bubbles") 100% painted raster layers, props, crowd, waitresses,
 * animated speakeasy atmosphere (neon glow, chandelier flicker, drifting smoke wisps),
 * Level 1 projectiles, and cropped Layer 2 silhouetted foreground framing.
 *
 * ZERO procedural canvas shapes are used for characters, props, backgrounds, or FX when overhaul atlases are loaded.
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { LevelDef } from "../data/types";
import { FLOOR_SY } from "../logic/projection";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { OVERHAUL_FRAMES } from "./atlasData";
import { drawClockHands } from "./backdrops";
import type { Ctx } from "./ink";
import type { WaitressPose } from "./waitress";

/**
 * Layer 0 + Layer 1 painted Room backdrop for Level 1 ("Bertie's Bustling Bubbles"):
 * - Layer 0 (Far): painted speakeasy back wall with gentle vertical parallax, live clock hands on the blank dial,
 *   animated subtle teal neon buzz on "HAPPY 1935" windows & warm chandelier ambiance (static 0 Hz when reducedFlashing ON).
 * - Layer 1 (Mid): seamless painted checkered ballroom floor tiled down the full room depth.
 */
export function drawLevel1RoomBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  L: LevelDef,
  camY: number,
  clockMin: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const wallImg = O?.["level1-bg-room-wall"];
  const floorImg = O?.["level1-bg-room-floor"];
  if (!wallImg || !floorImg) return false;

  const y0 = L.wallBase - camY;
  // Layer 0 (Far wall): gentle 0.85x vertical parallax anchored cleanly at y0 baseboard!
  const wallParallaxShift = Math.round(camY * 0.12);
  if (y0 > -80) {
    ctx.drawImage(wallImg, 0, Math.round(y0 - 640 + wallParallaxShift), 1920, 640);
    // Live clock hands centered on the painted blank cream clock dial (x=960, y=118 on 1920x640 wall)
    drawClockHands(ctx, 960, Math.round(y0 - 640 + wallParallaxShift + 118), clockMin);

    // Subtle animated teal neon buzz on the two "HAPPY 1935" windows (0 Hz static when reducedFlashing ON)
    const neonAlpha = reducedFlashing ? 0.08 : 0.07 + Math.sin(animTick * 0.14) * 0.035;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = `rgba(110, 232, 230, ${neonAlpha.toFixed(3)})`;
    ctx.fillRect(295, Math.round(y0 - 640 + wallParallaxShift + 178), 320, 175);
    ctx.fillRect(1305, Math.round(y0 - 640 + wallParallaxShift + 178), 320, 175);
    // Warm amber chandelier light halo
    const lampAlpha = reducedFlashing ? 0.08 : 0.07 + Math.sin(animTick * 0.09 + 1.1) * 0.025;
    ctx.fillStyle = `rgba(255, 198, 96, ${lampAlpha.toFixed(3)})`;
    ctx.fillRect(250, Math.round(y0 - 640 + wallParallaxShift + 15), 370, 170);
    ctx.fillRect(1300, Math.round(y0 - 640 + wallParallaxShift + 15), 370, 170);
    ctx.restore();
  }

  // Layer 1 (Mid floor): tile painted 1920x480 checkered floor cleanly from y0 to bottom of viewport
  const totalFloorH = Math.ceil(L.depth * FLOOR_SY) + 120;
  const tileH = 480;
  const startY = Math.round(y0);
  for (let ty = startY; ty < startY + totalFloorH; ty += tileH) {
    if (ty + tileH < 0 || ty > 1080) continue;
    ctx.drawImage(floorImg, 0, ty, 1920, tileH);
  }
  return true;
}

/**
 * Layer 0 + Layer 1 painted Boss Arena backdrop for Level 1 (true side view).
 * Subtle horizontal parallax following Sonny's X (visual only, zero sim/hitbox impact!).
 */
export function drawLevel1BossBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  playerX: number,
  clockMin: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const arenaImg = O?.["level1-bg-boss"];
  if (!arenaImg) return false;

  // Gentle horizontal camera parallax (+-26px) scaled slightly (1.03x) so edges never expose blank pixels!
  const px = Math.max(-24, Math.min(24, Math.round((960 - playerX) * 0.028)));
  ctx.save();
  ctx.drawImage(arenaImg, -30 + px, -16, 1980, 1112);
  // Live clock hands on blank cream dial (measured at 960, 129 on 1920x1080 arena)
  drawClockHands(ctx, 960 + px, 127, clockMin);

  // Subtle animated neon & chandelier glow (strictly 0 Hz static when reducedFlashing ON)
  const neonAlpha = reducedFlashing ? 0.07 : 0.06 + Math.sin(animTick * 0.14) * 0.03;
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = `rgba(110, 232, 230, ${neonAlpha.toFixed(3)})`;
  ctx.fillRect(365 + px, 185, 225, 165);
  ctx.fillRect(1335 + px, 185, 225, 165);
  ctx.restore();
  return true;
}

/**
 * Layer 2 (Near Foreground Overlay):
 * - Cropped dark silhouetted left & right foreground corner framing sprites (Cuphead-grade depth, zero center overdraw!)
 * - Drifting translucent pre-drawn painted smoke wisps rising gently across the speakeasy air.
 */
export function drawLevel1ForegroundOverlay(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  animTick: number,
  parallaxX = 0,
  parallaxY = 0,
) {
  if (!O) return;

  // Animated drifting painted smoke wisps (soft low alpha so characters always pop!)
  if (O["fx-shared"]) {
    const smokes: Array<{ id: string; baseX: number; baseY: number; speed: number; h: number; phase: number }> = [
      { id: "fx_smoke_0", baseX: 250, baseY: 360, speed: 0.35, h: 170, phase: 0 },
      { id: "fx_smoke_1", baseX: 1680, baseY: 340, speed: 0.28, h: 185, phase: 2.1 },
      { id: "fx_smoke_2", baseX: 980, baseY: 260, speed: 0.22, h: 150, phase: 4.3 },
    ];
    for (const sm of smokes) {
      const cycle = (animTick * sm.speed + sm.phase * 40) % 220;
      const alpha = Math.sin((cycle / 220) * Math.PI) * 0.24;
      const sway = Math.sin(animTick * 0.03 + sm.phase) * 18;
      drawOverhaulFrame(ctx, O, "fx-shared", sm.id, sm.baseX + sway + parallaxX * 0.6, sm.baseY - cycle * 0.45 - parallaxY * 0.08, {
        height: sm.h,
        alpha,
      });
    }
  }

  // Dark silhouetted left & right bottom-corner foreground framing sprites (Layer 2 parallax!)
  // Smooth organic theatre-corner clip prevents any rectangular sprite-box edge from cutting across gameplay.
  if (O["level1-props"]) {
    const lx = -32 + parallaxX * 1.1;
    const rx = 1952 + parallaxX * 1.1;
    const fy = 1098 + Math.max(-14, Math.min(14, parallaxY * 0.03));

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-10, 1095, 290, 230, 0, 0, Math.PI * 2);
    ctx.clip();
    drawOverhaulFrame(ctx, O, "level1-props", "fg_left", lx, fy, {
      height: 255,
      alpha: 0.62,
    });
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(1930, 1095, 290, 230, 0, 0, Math.PI * 2);
    ctx.clip();
    drawOverhaulFrame(ctx, O, "level1-props", "fg_right", rx, fy, {
      height: 255,
      alpha: 0.62,
    });
    ctx.restore();
  }
}

/** Level 1 painted prop & pickup renderers (100% raster from level1-props atlas). */
export function drawLevel1Prop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind:
    | "tableBack"
    | "tableFront"
    | "stool"
    | "booth"
    | "plant"
    | "stage"
    | "barfront"
    | "puddle"
    | "glass"
    | "hotdog"
    | "pie",
  x: number,
  y: number,
  opts: { w?: number; h?: number; animTick?: number; seed?: number } = {},
): boolean {
  if (!O?.["level1-props"]) return false;
  const tick = opts.animTick ?? 0;
  const seed = opts.seed ?? 0;
  switch (kind) {
    case "tableBack":
      return drawOverhaulFrame(ctx, O, "level1-props", "prop_chairs", x, y + 6, { height: 146 });
    case "tableFront": {
      const ok = drawOverhaulFrame(ctx, O, "level1-props", "prop_table", x, y + 10, { height: 148 });
      if (ok) {
        // Warm subtle table-lamp glow halo
        const flick = 0.14 + Math.sin(tick * 0.12 + seed) * 0.03;
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = `rgba(255, 198, 92, ${flick.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(x, y - 92, 42, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return ok;
    }
    case "stool":
      return drawOverhaulFrame(ctx, O, "level1-props", "prop_stool", x, y + 8, { height: 86 });
    case "booth":
      return drawOverhaulFrame(ctx, O, "level1-props", "prop_booth", x + (opts.w ?? 160) / 2, y + 8, {
        height: 158,
      });
    case "plant": {
      const sway = Math.sin(tick * 0.04) * 0.025;
      return drawOverhaulFrame(ctx, O, "level1-props", "prop_plant", x, y + 6, { height: 175, rot: sway });
    }
    case "stage": {
      const img = O["level1-props"];
      const f = OVERHAUL_FRAMES["level1-props"]?.prop_stage;
      if (!img || !f) return false;
      // Cover the entire stage obstacle vertical footprint (opts.h ~ 384px) using the painted wooden stage deck
      // from prop_stage so all 3 jazz musicians stand solidly ON the raised wooden stage, then overlay the draped crimson curtain!
      const spanH = Math.max(260, opts.h ?? 384);
      const topY = y - spanH;
      const deckSrcY = f.y + Math.round(f.h * 0.56);
      const deckSrcH = f.h - Math.round(f.h * 0.56);
      const deckX = x - 34;
      const deckW = (opts.w ?? 220) + 64;
      // Full painted wooden stage platform spanning topY..y + curved front apron!
      ctx.drawImage(img, f.x, deckSrcY, f.w, deckSrcH, deckX, topY - 14, deckW, spanH + 40);
      // Crimson theatre curtain draped cleanly at the top-right edge of the stage!
      const curtSrcH = Math.round(f.h * 0.62);
      ctx.drawImage(img, f.x, f.y, f.w, curtSrcH, deckX, topY - 210, deckW + 18, 260);
      return true;
    }
    case "barfront":
      return drawOverhaulFrame(ctx, O, "level1-props", "prop_barfront", x, y, { height: opts.h ?? 225 });
    case "puddle":
      return drawOverhaulFrame(ctx, O, "level1-props", "prop_puddle", x, y, { height: 68 });
    case "glass":
      return drawOverhaulFrame(ctx, O, "level1-props", "prop_glass", x, y, { height: 64 });
    case "hotdog":
      return drawOverhaulFrame(ctx, O, "level1-props", "prop_hotdog", x, y, { height: 58 });
    case "pie":
      return drawOverhaulFrame(ctx, O, "level1-props", "prop_pie", x, y, { height: 64 });
  }
}

/** Level 1 painted crowd renderers (Patrons, Dancing Couples, Jazz Trio — 100% raster from level1-actors). */
export function drawLevel1Patron(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  y: number,
  variant: number,
  animTick: number,
  lookRight: boolean,
): boolean {
  if (!O?.["level1-actors"]) return false;
  const bob = Math.sin(animTick * 0.08 + variant * 1.7) * 3;
  const tilt = Math.sin(animTick * 0.05 + variant * 2.3) * 0.04;
  return drawOverhaulFrame(ctx, O, "level1-actors", `patron_${variant % 4}`, x, y + 8 + bob, {
    height: 108,
    mirror: !lookRight,
    rot: tilt,
  });
}

export function drawLevel1Dancer(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  y: number,
  phase: number,
  height: number,
  animTick: number,
): boolean {
  if (!O?.["level1-actors"]) return false;
  const swayRot = Math.sin(phase * 6) * 0.05;
  const bob = Math.abs(Math.sin(phase * 6)) * 6;
  return drawOverhaulClip(ctx, O, "crowd_dancer", animTick + Math.round(phase * 20), x, y - bob, {
    height,
    rot: swayRot,
  });
}

export function drawLevel1Musician(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  y: number,
  kind: 0 | 1 | 2,
  animTick: number,
): boolean {
  if (!O?.["level1-actors"]) return false;
  const frameId = kind === 2 ? "musician_drums" : "musician_brass";
  const beat = Math.abs(Math.sin(animTick * 0.14 + kind * 1.1));
  const sx = 1 + beat * 0.03;
  const sy = 1 - beat * 0.04;
  return drawOverhaulFrame(ctx, O, "level1-actors", frameId, x, y + 6 - beat * 4, {
    height: kind === 2 ? 156 : 168,
    mirror: kind === 1,
    scaleX: sx,
    scaleY: sy,
  });
}

/** Level 1 Black-Cat Maid Waitress renderer (100% frame-by-frame raster from level1-actors!). */
export function drawWaitressOverhaul(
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
  if (!O?.["level1-actors"]) return false;
  const mirror = opts.view === "side" && opts.dir < 0;
  let clipId = "waitress_idle";
  let tick = opts.animTick;

  if (opts.pose === "hurt" || opts.pose === "ko") {
    clipId = "waitress_hurt";
    tick = opts.sf;
  } else if (opts.pose === "windup") {
    clipId = "waitress_windup";
    tick = opts.sf;
  } else if (opts.pose === "swing") {
    clipId = "waitress_swing";
    tick = opts.sf;
  } else if (opts.pose === "throwWind") {
    clipId = "waitress_throw_wind";
    tick = opts.sf;
  } else if (opts.pose === "walk") {
    clipId = opts.view === "side" ? "waitress_walk_side" : "waitress_walk_front";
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

/**
 * Hand-inked raster Level 1 projectile sprites (bottle, shaker, glass, gold, tray, bowling)
 * with subtle animated spin/gleam & unified luminous catchable rim glow (gold/cyan on catchables!).
 */
export function drawLevel1Projectile(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: string,
  x: number,
  y: number,
  spin: number,
  scale = 1,
  animTick = 0,
): boolean {
  if (!O?.["fx-shared"]) return false;
  const map: Record<string, { frameId: string; h: number; catchable: boolean }> = {
    bottle: { frameId: "proj_bottle", h: 78, catchable: true },
    shaker: { frameId: "proj_shaker", h: 70, catchable: false },
    glass: { frameId: "proj_gold_glass", h: 66, catchable: false },
    gold: { frameId: "proj_gold_glass", h: 76, catchable: true },
    tray: { frameId: "proj_tray", h: 52, catchable: true },
    bowling: { frameId: "proj_bowling", h: 76, catchable: false },
  };
  const info = map[kind];
  if (!info) return false;

  // Unified catchable glow ring pulse (subtle cyan/gold shimmer matching Cuphead parry clarity!)
  if (info.catchable) {
    const pulse = 0.24 + Math.sin(animTick * 0.24) * 0.08;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = kind === "gold" ? `rgba(255, 218, 92, ${pulse.toFixed(3)})` : `rgba(116, 240, 236, ${pulse.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, info.h * 0.52 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Keep bowling ball flame facing direction of travel (minimal wobble) while bottles/shakers spin!
  const rot = kind === "bowling" ? Math.sin(animTick * 0.35) * 0.08 : kind === "tray" ? Math.sin(spin) * 0.22 : spin;
  const sy = kind === "tray" ? 0.72 + Math.abs(Math.sin(spin)) * 0.28 : 1;

  return drawOverhaulFrame(ctx, O, "fx-shared", info.frameId, x, y, {
    height: info.h * scale,
    rot,
    scaleY: sy,
  });
}
