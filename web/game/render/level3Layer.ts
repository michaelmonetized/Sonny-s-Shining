/**
 * Level 3 ("Desi's Darling Dwellings") 100% painted raster layers, fire-escape iron grating,
 * open-sky flanks vs brownstone brick + lit-window interior switchback void bands,
 * wrought-iron railings, 3-way canonical Nightwear Tenants (Raccoon, Striped-Pajama Cat, Sleepy Pigeon),
 * and Layer 2 fire-escape silhouetted corners.
 */
import type { LevelDef } from "../data/types";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { FLOOR_SY } from "../logic/projection";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";
import { drawCornerForegroundPair, stageAmbientAlpha } from "./overhaulShared";
import type { WaitressPose } from "./waitress";

const SKY_STARS: readonly [number, number, number][] = [
  [36, 140, 2.2],
  [84, 310, 1.8],
  [48, 520, 2.4],
  [92, 760, 1.7],
  [42, 980, 2.1],
  [1842, 190, 2.3],
  [1886, 410, 1.8],
  [1834, 640, 2.2],
  [1878, 860, 2.0],
];

/** Exact vertical parallax shift shared with `drawDesiCornice` in `roomView.ts` so Desi stays planted on the roof! */
export function level3WallParallax(camY: number): number {
  return Math.round(camY * 0.12);
}

export function drawLevel3RoomBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  L: LevelDef,
  camY: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const wallImg = O?.["level3-bg-room-wall"];
  const floorImg = O?.["level3-bg-room-floor"];
  const brickImg = O?.["level3-bg-brick"];
  if (!wallImg || !floorImg || !brickImg) return false;

  const y0 = L.wallBase - camY;
  const shift = level3WallParallax(camY);

  // Midnight-indigo open night sky behind entire playfield (visible in left/right flank void shafts x=0..120 & 1800..1920!)
  ctx.fillStyle = "#141c33";
  ctx.fillRect(0, 0, 1920, 1080);

  // Subtle painted starfield on open-sky outer flanks (0 Hz static when reducedFlashing ON)
  ctx.save();
  for (let i = 0; i < SKY_STARS.length; i++) {
    const [sx, syBase, sr] = SKY_STARS[i];
    const sy = ((syBase - Math.round(camY * 0.2)) % 1080 + 1080) % 1080;
    const tw = reducedFlashing ? 0.65 : 0.55 + Math.sin(animTick * 0.08 + i * 1.7) * 0.25;
    ctx.fillStyle = `rgba(246, 236, 204, ${tw.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (y0 > -80) {
    const wy = Math.round(y0 - 640 + shift);
    ctx.drawImage(wallImg, 0, wy, 1920, 640);
    // Warm amber glow on "DESI'S VACANCY" marquee & apartment windows (0 Hz when reducedFlashing ON)
    const signA = stageAmbientAlpha(animTick, reducedFlashing, 0.08, 0.025, 0.1, 0.5);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = `rgba(255, 206, 104, ${signA.toFixed(3)})`;
    ctx.fillRect(790, wy + 318, 340, 104);
    ctx.restore();
  }

  // Layer 1: painted wrought-iron fire-escape grating strictly clipped to building width x=120..1800!
  const totalFloorH = Math.ceil(L.depth * FLOOR_SY) + 120;
  const tileH = 480;
  const startY = Math.round(y0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(120, Math.max(0, startY), 1680, 1080);
  ctx.clip();
  for (let ty = startY; ty < startY + totalFloorH; ty += tileH) {
    if (ty + tileH < 0 || ty > 1080) continue;
    ctx.drawImage(floorImg, 0, ty, 1920, tileH);
  }
  ctx.restore();

  // Interior horizontal switchback `void` bands (brick brownstone facade + warm painted apartment windows + dark iron girders!)
  for (const o of L.obstacles) {
    if (o.kind !== "void") continue;
    const vx = o.x;
    if (vx === 0 || vx >= 1800) continue; // outer flanks remain midnight-indigo open night sky!
    const vy = Math.round(y0 + o.y * FLOOR_SY);
    const vw = o.w ?? 0;
    const vh = Math.round((o.h ?? 0) * FLOOR_SY);
    if (vy + vh < 0 || vy > 1080) continue; // viewport cull!

    ctx.save();
    ctx.beginPath();
    ctx.rect(vx, vy, vw, vh);
    ctx.clip();
    for (let bx = vx; bx < vx + vw; bx += 640) {
      ctx.drawImage(brickImg, bx, vy, 640, Math.max(vh, 180));
    }
    // Painted warm apartment windows sized ~90px tall cleanly inside the 110..117px brownstone band!
    if (O["level3-props"]) {
      const winH = Math.min(92, Math.max(64, vh - 18));
      for (let wx = vx + 165; wx < vx + vw - 120; wx += 310) {
        drawOverhaulFrame(ctx, O, "level3-props", "prop_window", wx, vy + vh / 2, { height: winH });
      }
    }
    ctx.restore();

    // Heavy hand-inked dark wrought-iron landing girders along top & bottom of each void band
    ctx.fillStyle = "#1d222b";
    ctx.fillRect(vx, vy, vw, 9);
    ctx.fillRect(vx, vy + vh - 9, vw, 9);
    ctx.strokeStyle = "#0d0a07";
    ctx.lineWidth = 3;
    ctx.strokeRect(vx, vy, vw, 9);
    ctx.strokeRect(vx, vy + vh - 9, vw, 9);
  }

  return true;
}

export function drawLevel3BossBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  playerX: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const arenaImg = O?.["level3-bg-boss"];
  if (!arenaImg) return false;
  const px = Math.max(-24, Math.min(24, Math.round((960 - playerX) * 0.028)));
  ctx.save();
  ctx.drawImage(arenaImg, -30 + px, -16, 1980, 1112);

  // Subtle moonlight & warm roof-hatch glow (strictly 0 Hz static when reducedFlashing ON)
  const hatchA = stageAmbientAlpha(animTick, reducedFlashing, 0.09, 0.025, 0.1, 1.2);
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = `rgba(255, 206, 112, ${hatchA.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(1625 + px, 720, 130, 88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return true;
}

export function drawLevel3ForegroundOverlay(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  animTick: number,
  parallaxX = 0,
  parallaxY = 0,
) {
  if (!O) return;
  // Gentle swaying overhead laundry clothesline at upper-left edge (zero center gameplay occlusion)
  if (O["level3-props"]) {
    const sway = Math.sin(animTick * 0.04) * 0.03;
    drawOverhaulFrame(ctx, O, "level3-props", "prop_clothesline", 220 + parallaxX * 0.4, 72 - Math.min(30, parallaxY * 0.02), {
      height: 118,
      rot: sway,
      alpha: 0.72,
    });
  }
  drawCornerForegroundPair(ctx, O, "level3-props", "l3_fg_left", "l3_fg_right", parallaxX, parallaxY, 255, 0.64);
}

export function drawLevel3Prop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: "railing",
  x: number,
  y: number,
  opts: { w?: number } = {},
): boolean {
  if (kind !== "railing" || !O?.["level3-props"]) return false;
  const w = opts.w ?? 160;
  return drawOverhaulFrame(ctx, O, "level3-props", "prop_railing", x + w / 2, y + 10, {
    height: 92,
    scaleX: Math.max(0.85, w / 160),
  });
}

/**
 * Level 3 Nightwear Tenants renderer — dispatches all 3 canonical Ensemble #3 species by `id % 3`:
 *   0 = Grumpy Raccoon (8 full poses), 1 = Striped-Pajama Tabby Cat (4 poses), 2 = Pink-Cap Pigeon (4 poses).
 */
export function drawTenantOverhaul(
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
  if (!O?.["level3-actors"]) return false;
  const mirror = opts.view === "side" && opts.dir < 0;
  const variant = opts.id % 3;
  let clipId = "raccoon_idle";
  let tick = opts.animTick;
  let extraRot = 0;
  let extraSx = 1;
  let extraSy = 1;

  if (variant === 0) {
    if (opts.pose === "hurt" || opts.pose === "ko") {
      clipId = "raccoon_hurt";
      tick = opts.sf;
    } else if (opts.pose === "windup") {
      clipId = "raccoon_windup";
      tick = opts.sf;
    } else if (opts.pose === "swing") {
      clipId = "raccoon_swing";
      tick = opts.sf;
    } else if (opts.pose === "throwWind") {
      clipId = "raccoon_throw_wind";
      tick = opts.sf;
    } else if (opts.pose === "walk") {
      clipId = opts.view === "side" ? "raccoon_walk_side" : "raccoon_walk_front";
      tick = Math.floor(opts.walkT * 0.2);
    }
  } else {
    const prefix = variant === 1 ? "cat" : "pigeon";
    if (opts.pose === "hurt" || opts.pose === "ko") {
      clipId = `${prefix}_hurt`;
      tick = opts.sf;
    } else if (opts.pose === "swing") {
      clipId = `${prefix}_swing`;
      tick = opts.sf;
    } else if (opts.pose === "windup" || opts.pose === "throwWind") {
      // Coiled telegraph squash/lean on idle pose paired with golden "!" telegraph (keeps hurt pose 100% distinct!)
      clipId = `${prefix}_idle`;
      tick = 0;
      extraSx = 1.07;
      extraSy = 0.93;
      extraRot = mirror ? 0.08 : -0.08;
    } else if (opts.pose === "walk") {
      clipId = `${prefix}_walk`;
      tick = Math.floor(opts.walkT * 0.22);
    } else {
      clipId = `${prefix}_idle`;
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
    flashColor: "#dff6ff",
  });
}
