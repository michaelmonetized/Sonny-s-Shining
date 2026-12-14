/**
 * Stage 10 ("Below Deck — Dawn": Post-Kewpie Labyrinth & New Year's Day Dawn Ending)
 * 100% painted 1930s hand-inked gouache room layers, props, solid-sclera tracking masks,
 * deterministic pause-safe Lucy doorway cameos (synced with Room 3's giggle event!),
 * full-HD New Year's Day Dawn Ending sunrise plate, departing wooden fishing boat + Lucy at helm,
 * full-bleed edge-to-edge teak stern deck railing, and Sonny's static overhaul rear pose (`sonny_idle_back_0`).
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { LabyrinthRoomKind } from "../logic/labyrinth";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { OVERHAUL_FRAMES, type OverhaulAtlasKey } from "./atlasData";
import { contactShadow, ellipsePath, flat, type Ctx } from "./ink";
import { drawCornerForegroundPair, stageAmbientAlpha } from "./overhaulShared";
import { INK } from "./palette";

/** Exact measured inner silver glass rects on `labyrinth-bg-mirror` (1920x480) for live Sonny reflection clipping. */
export const LABYRINTH_MIRROR_RECTS = [
  { x: 353, y: 144, w: 197, h: 262 },
  { x: 1369, y: 144, w: 197, h: 262 },
] as const;

const WALL_KEY_BY_ROOM: Record<LabyrinthRoomKind, OverhaulAtlasKey> = {
  mirror: "labyrinth-bg-mirror",
  mask: "labyrinth-bg-mask",
  red: "labyrinth-bg-red",
  collection: "labyrinth-bg-collection",
};

/** Subtle outer-wing floor grading overlays (<= 0.16 alpha, strictly outside the crimson runner x=806..1114) so parquet grain stays crisp. */
const WING_TINT_BY_ROOM: Record<LabyrinthRoomKind, string> = {
  mirror: "rgba(38, 30, 58, 0.16)",
  mask: "rgba(44, 24, 38, 0.14)",
  red: "rgba(96, 16, 28, 0.16)",
  collection: "rgba(74, 52, 26, 0.10)",
};

export function hasLabyrinthOverhaul(O: OverhaulImages | undefined, kind: LabyrinthRoomKind): boolean {
  return Boolean(O?.[WALL_KEY_BY_ROOM[kind]] && O?.["labyrinth-bg-floor"]);
}

/** Draw Layer 0 & 1 painted Labyrinth back wall (1920x480) + seamless parquet/runner floor (y=480..1080) + 0 Hz-safe ambient glows. */
export function drawLabyrinthRoomBackdrop(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: LabyrinthRoomKind,
  horizon: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const wallImg = O?.[WALL_KEY_BY_ROOM[kind]];
  const floorImg = O?.["labyrinth-bg-floor"];
  if (!wallImg || !floorImg) return false;

  // Back wall anchored cleanly at y = 0..480 (exact match to horizon = LABYRINTH_WALL - 60 = 480)
  ctx.drawImage(wallImg, 0, Math.round(horizon - 480), 1920, 480);

  // Seamless below-deck parquet & central crimson-gold Art Deco runner tiled vertically across y = horizon..1080
  const tileH = 480;
  for (let ty = Math.round(horizon); ty < 1080; ty += tileH) {
    ctx.drawImage(floorImg, 0, ty, 1920, tileH);
  }

  // Subtle room-harmonizing wing veil strictly outside the center runner (x < 806 & x > 1114)
  ctx.save();
  ctx.fillStyle = WING_TINT_BY_ROOM[kind];
  ctx.fillRect(0, horizon, 806, 1080 - horizon);
  ctx.fillRect(1114, horizon, 1920 - 1114, 1080 - horizon);
  ctx.restore();

  // Subtle 0 Hz-safe sconce / doorway ambient lighting
  const ambA = stageAmbientAlpha(animTick, reducedFlashing, 0.1, 0.025, 0.09, 0.5);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  if (kind === "collection") {
    // Warm golden New Year's Day dawn light spilling from the open STERN DECK doorway across the runner
    const dawnA = stageAmbientAlpha(animTick, reducedFlashing, 0.14, 0.02, 0.07, 0.2);
    const g = ctx.createRadialGradient(960, horizon - 110, 30, 960, horizon + 120, 420);
    g.addColorStop(0, `rgba(255, 224, 140, ${dawnA.toFixed(3)})`);
    g.addColorStop(1, "rgba(255, 210, 118, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(540, horizon - 280, 840, 620);
  } else {
    const sconceXs = kind === "red" ? [142, 725, 1195, 1778] : [188, 706, 1214, 1732];
    for (const sx of sconceXs) {
      const g = ctx.createRadialGradient(sx, horizon - 260, 8, sx, horizon - 260, 125);
      g.addColorStop(0, `rgba(255, 214, 130, ${ambA.toFixed(3)})`);
      g.addColorStop(1, "rgba(255, 214, 130, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, horizon - 260, 125, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  return true;
}

/**
 * Mask Parlor watching theatrical masks (12 hand-inked masks inside the empty left & right velvet panels)
 * with live crisp #0d0a07 ink pupils centered on the exact measured white sclera coordinates and tracking Sonny!
 */
export function drawLabyrinthMasks(ctx: Ctx, O: OverhaulImages | undefined, playerX: number): boolean {
  if (!O?.["labyrinth-props"]) return false;
  const lookX = Math.max(-5, Math.min(5, (playerX - 960) / 145));
  const maskH = 114;
  const xs = [268, 434, 600, 1320, 1486, 1652] as const;
  const ys = [170, 304] as const;

  let idx = 0;
  for (const my of ys) {
    for (const mx of xs) {
      const isComedy = idx % 2 === 0;
      const fid = isComedy ? "lab_mask_comedy" : "lab_mask_tragedy";
      drawOverhaulFrame(ctx, O, "labyrinth-props", fid, mx, my, {
        height: maskH,
        allowMirror: false,
      });

      // Exact measured opaque #FFFFFF sclera center offsets relative to mask center
      const lEyeX = mx + (isComedy ? -0.182 : -0.175) * maskH + lookX;
      const lEyeY = my + (isComedy ? -0.156 : -0.129) * maskH;
      const rEyeX = mx + (isComedy ? 0.166 : 0.158) * maskH + lookX;
      const rEyeY = my + (isComedy ? -0.156 : -0.148) * maskH;

      flat(ctx, (c) => ellipsePath(c, lEyeX, lEyeY, 4.4, 5.2), INK);
      flat(ctx, (c) => ellipsePath(c, rEyeX, rEyeY, 4.4, 5.2), INK);
      idx++;
    }
  }
  return true;
}

/** Dropped long white satin opera glove in The Red Room (subtle 0 Hz-safe highlight ring). */
export function drawLabyrinthDroppedGlove(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  y: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  if (!O?.["labyrinth-props"]) return false;
  const glowA = stageAmbientAlpha(animTick, reducedFlashing, 0.12, 0.03, 0.1, 0.4);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createRadialGradient(x, y, 10, x, y, 76);
  g.addColorStop(0, `rgba(255, 244, 214, ${glowA.toFixed(3)})`);
  g.addColorStop(1, "rgba(255, 244, 214, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 76, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  contactShadow(ctx, x, y + 18, 44, 10);
  return drawOverhaulFrame(ctx, O, "labyrinth-props", "lab_prop_glove", x, y, {
    height: 76,
    allowMirror: false,
  });
}

/**
 * Animated Lucy doorway rescue/flee cameo strictly driven by pause-safe `roomFrames`:
 * - Room 3/4 (`roomIndex === 2`, `"red"`): synchronized with `labyrinth.ts:129` `{ t: "giggle" }` —
 *   starts `lucy_giggle` at `roomFrames === 0`, then transitions deterministically at frame 34 into
 *   local-tick `lucy_flee` (`roomFrames - 34`) slipping through the far doorway!
 * - Room 1/4 (`roomIndex === 0`, `"mirror"`): brief startled `lucy_gasp` -> `lucy_flee` glimpse ahead.
 * - Room 4/4 (`roomIndex === 3`, `"collection"`): `lucy_flee` slipping out onto the sunlit stern deck!
 */
export function drawLabyrinthLucyCameo(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  roomIndex: number,
  roomFrames: number,
  horizon: number,
): boolean {
  if (!O?.["lucy-actors"]) return false;

  if (roomIndex === 2) {
    // Room 3/4 ("red" — The Red Room): giggle-synced over-the-shoulder glance -> fleeing escape!
    if (roomFrames >= 96) return false;
    const fleeStart = 34;
    if (roomFrames < fleeStart) {
      const x = 960;
      const y = horizon + 26;
      contactShadow(ctx, x, y, 34, 9);
      return drawOverhaulClip(ctx, O, "lucy_giggle", roomFrames, x, y, { height: 196 });
    }
    const localFlee = roomFrames - fleeStart;
    const p = Math.min(1, localFlee / 58);
    const x = 960 + p * 82;
    const y = horizon + 26 - p * 34;
    const alpha = Math.max(0, 1 - Math.max(0, (p - 0.52) / 0.48));
    if (alpha <= 0.01) return false;
    contactShadow(ctx, x, y, 30 * alpha, 8 * alpha);
    return drawOverhaulClip(ctx, O, "lucy_flee", localFlee, x, y, {
      height: 196 * (1 - p * 0.16),
      alpha,
    });
  }

  if (roomIndex === 0) {
    // Room 1/4 ("mirror"): brief horrified gasp -> fleeing silhouette through the far doorway
    if (roomFrames >= 68) return false;
    const fleeStart = 20;
    const y = horizon + 18;
    if (roomFrames < fleeStart) {
      contactShadow(ctx, 956, y, 30, 8);
      return drawOverhaulClip(ctx, O, "lucy_gasp", roomFrames, 956, y, { height: 186, alpha: 0.92 });
    }
    const localFlee = roomFrames - fleeStart;
    const p = Math.min(1, localFlee / 48);
    const alpha = Math.max(0, 0.92 * (1 - p));
    return drawOverhaulClip(ctx, O, "lucy_flee", localFlee, 956 + p * 74, y - p * 26, {
      height: 186 * (1 - p * 0.16),
      alpha,
    });
  }

  if (roomIndex === 3) {
    // Room 4/4 ("collection"): fleeing through the glowing STERN DECK doorway into dawn light!
    if (roomFrames >= 66) return false;
    const p = Math.min(1, roomFrames / 66);
    const alpha = Math.max(0, 0.95 * (1 - Math.max(0, (p - 0.45) / 0.55)));
    const x = 948 + p * 66;
    const y = horizon + 12 - p * 30;
    return drawOverhaulClip(ctx, O, "lucy_flee", roomFrames, x, y, {
      height: 184 * (1 - p * 0.2),
      alpha,
    });
  }

  return false;
}

/** Painted Y-sorted Labyrinth room obstacle sprites (`pillar`, `table`, `booth`, `pinRack`). */
export function drawLabyrinthProp(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: "pillar" | "table" | "booth" | "pinRack",
  x: number,
  y: number,
  opts: { w?: number; r?: number } = {},
): boolean {
  if (!O?.["labyrinth-props"]) return false;
  const img = O["labyrinth-props"];

  if (kind === "pillar") {
    const r = opts.r ?? 44;
    contactShadow(ctx, x, y + 6, r * 1.15, 14);
    return drawOverhaulFrame(ctx, O, "labyrinth-props", "lab_prop_pillar", x, y + 8, {
      height: 248,
      allowMirror: false,
    });
  }

  if (kind === "table") {
    const r = opts.r ?? 54;
    contactShadow(ctx, x, y + 6, r * 1.25, 15);
    return drawOverhaulFrame(ctx, O, "labyrinth-props", "lab_prop_table", x, y + 10, {
      height: 168,
      allowMirror: false,
    });
  }

  if (kind === "booth") {
    const f = OVERHAUL_FRAMES["labyrinth-props"]?.lab_prop_booth;
    if (!f) return false;
    const w = (opts.w ?? 180) + 48;
    const h = Math.round((w * f.h) / Math.max(1, f.w));
    const cx = x + (opts.w ?? 180) / 2;
    contactShadow(ctx, cx, y + 6, w * 0.48, 15);
    ctx.drawImage(img, f.x, f.y, f.w, f.h, Math.round(cx - w / 2), Math.round(y - h + 16), Math.round(w), h);
    return true;
  }

  // "pinRack"
  const f = OVERHAUL_FRAMES["labyrinth-props"]?.lab_prop_pinrack;
  if (!f) return false;
  const w = (opts.w ?? 180) + 34;
  const h = Math.round((w * f.h) / Math.max(1, f.w));
  const cx = x + (opts.w ?? 180) / 2;
  contactShadow(ctx, cx, y + 6, w * 0.48, 13);
  ctx.drawImage(img, f.x, f.y, f.w, f.h, Math.round(cx - w / 2), Math.round(y - h + 14), Math.round(w), h);
  return true;
}

/** Layer 2 below-deck velvet curtain & brass porthole/candelabrum corner silhouettes. */
export function drawLabyrinthForegroundOverlay(ctx: Ctx, O: OverhaulImages | undefined) {
  drawCornerForegroundPair(ctx, O, "labyrinth-props", "lab_fg_left", "lab_fg_right", 0, 0, 245, 0.72);
}

/**
 * New Year's Day Dawn Ending full-painted scene (`SCRIPT` Scenes 22-23).
 * Exact Z-order:
 *   1. `labyrinth-bg-dawn` (1920x1080)
 *   2. 0 Hz-safe water sunlight shimmer
 *   3. Departing 3/4 rear-right wooden fishing boat (`lab_fishing_boat`) + Lucy at helm (`lucy_boat_helm`) + wake
 *   4. Full-bleed edge-to-edge varnished teak & brass stern deck railing (`dawn_railing`, overscan x=-16, w=1952)
 *   5. Sonny standing alone at the railing (`sonny_idle_back_0` static rear frame, NEVER looping `sonny_idle_back`!)
 */
export function drawDawnEndingScene(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  gSf: number,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const dawnImg = O?.["labyrinth-bg-dawn"];
  if (!dawnImg) return false;

  // 1. Painted 1920x1080 New Year's Day sunrise over calm harbor ocean
  ctx.drawImage(dawnImg, 0, 0, 1920, 1080);

  // 2. Subtle 0 Hz-safe shimmering golden sunlight sparkles down the horizon path
  const shimmerA = stageAmbientAlpha(animTick, reducedFlashing, 0.14, 0.03, 0.08, 0.3);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 8; i++) {
    const wy = 592 + i * 38;
    const sw = reducedFlashing ? 0 : Math.sin(animTick * 0.045 + i * 1.1) * 14;
    const rw = 260 - i * 16;
    ctx.fillStyle = `rgba(255, 232, 168, ${(shimmerA * (1 - i * 0.06)).toFixed(3)})`;
    ctx.fillRect(960 - rw / 2 + sw, wy, rw, 5);
  }
  ctx.restore();

  // 3. Lucy's wooden single-engine fishing boat puttering rightward into the sunrise (monotonic drift only when reducedFlashing ON)
  const sail = Math.min(1, gSf / 440);
  const bob = reducedFlashing ? 0 : Math.sin(animTick * 0.07) * 2.5;
  const bx = 980 + sail * 420;
  const by = 646 - sail * 66 + bob;
  const bs = 1 - sail * 0.6;

  // Soft ocean waterline shadow + V-wake trailing directly behind the hull & outboard motor
  ctx.save();
  ctx.fillStyle = "rgba(22, 34, 48, 0.34)";
  ctx.beginPath();
  ctx.ellipse(bx - 4 * bs, by - 4 * bs, 74 * bs, 12 * bs, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.56 * (1 - sail * 0.38);
  ctx.strokeStyle = "#f9f0d8";
  ctx.lineWidth = Math.max(1.5, 3.8 * bs);
  ctx.beginPath();
  ctx.moveTo(bx - 68 * bs, by - 4 * bs);
  ctx.lineTo(bx - 210 * bs, by + 10 * bs);
  ctx.moveTo(bx - 64 * bs, by - 9 * bs);
  ctx.lineTo(bx - 185 * bs, by - 14 * bs);
  ctx.stroke();
  ctx.restore();

  if (O?.["labyrinth-props"]) {
    drawOverhaulFrame(ctx, O, "labyrinth-props", "lab_fishing_boat", bx, by, {
      height: 128 * bs,
      allowMirror: false,
    });
    // Lucy at the wooden helm silhouetted cleanly above the open stern cockpit (clipped neatly at gunwale line)
    if (O?.["lucy-actors"]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx - 160 * bs, by - 140 * bs, 320 * bs, 148 * bs);
      ctx.clip();
      drawOverhaulFrame(ctx, O, "lucy-actors", "lucy_boat_helm", bx - 22 * bs, by + 12 * bs, {
        height: 78 * bs,
        allowMirror: false,
      });
      ctx.restore();
    }
    // Delicate translucent water-ripple sheen across the keel waterline so the hull sits nestled in the bay
    ctx.save();
    ctx.globalAlpha = 0.52 * (1 - sail * 0.35);
    ctx.strokeStyle = "#f9eed2";
    ctx.lineWidth = Math.max(1.2, 2.8 * bs);
    ctx.beginPath();
    ctx.moveTo(bx - 60 * bs, by - 1 * bs);
    ctx.quadraticCurveTo(bx + 8 * bs, by + 2 * bs, bx + 62 * bs, by - 12 * bs);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Full-bleed edge-to-edge varnished teak & brass yacht stern deck railing (ocean shines cleanly between balusters!)
  const propsImg = O?.["labyrinth-props"];
  const railF = OVERHAUL_FRAMES["labyrinth-props"]?.dawn_railing;
  if (propsImg && railF) {
    const railW = 1952;
    const railH = 312;
    ctx.drawImage(propsImg, railF.x, railF.y, railF.w, railF.h, -16, 1080 - railH + 8, railW, railH);
  }

  // 5. Sonny standing alone at the stern railing — static rear pose `sonny_idle_back_0` (NEVER grinning `sonny_idle_back_1`!)
  if (O?.["sonny-b"]) {
    const breath = reducedFlashing ? 1 : 1 + Math.sin(animTick * 0.04) * 0.008;
    drawOverhaulFrame(ctx, O, "sonny-b", "sonny_idle_back_0", 520, 1072, {
      height: 398,
      scaleY: breath,
      allowMirror: false,
    });
  }

  return true;
}
