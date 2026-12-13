/**
 * Shared overhaul rendering primitives for all 10 campaign stages (Levels 1-9, Stage 6 Chase, Stage 10 Labyrinth):
 * - Pure deterministic 0 Hz `reducedFlashing` ambient/catchable modulation helpers (unit-tested over 180 ticks)
 * - Shared room pickups & floor hazards (`puddle`, `glass`, `hotdog`, `pie`) from `fx-shared` (survives Stage 1 LRU eviction)
 * - Unified `drawStageProjectile` with dynamic runtime `catchable` rim halo & upright non-tumbling wave/bass/bowling orientation
 * - Organic theatre-corner clipped Layer 2 foreground framing helper
 */
import type { StageId } from "../data/types";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { drawOverhaulFrame } from "./atlas";
import type { OverhaulAtlasKey } from "./atlasData";
import type { Ctx } from "./ink";

export const OVERHAULED_STAGES: ReadonlySet<StageId> = new Set<StageId>([
  "bertie",
  "charlie",
  "desi",
  "tippi",
  "bessie",
  "chase",
  "harry",
  "ivy",
  "kewpie",
  "labyrinth",
]);

export function isOverhauledStage(stageId: StageId): boolean {
  return OVERHAULED_STAGES.has(stageId);
}

/**
 * Pure deterministic catchable-projectile rim glow alpha.
 * - `reducedFlashing = true`: strictly 0 Hz constant (`0.24`).
 * - `reducedFlashing = false`: smooth low-amplitude shimmer (~2.3 Hz, strictly < 3 Hz).
 */
export function catchableGlowAlpha(animTick: number, reducedFlashing: boolean): number {
  if (reducedFlashing) return 0.24;
  return 0.22 + Math.sin(animTick * 0.24) * 0.06;
}

/**
 * Pure deterministic stage ambient light/lamp/disco/speaker alpha.
 * - `reducedFlashing = true`: strictly 0 Hz constant (`base`).
 * - `reducedFlashing = false`: smooth bounded sine (`<= 0.16` alpha, `freq <= 0.20` rad/tick ~1.9 Hz < 3 Hz).
 */
export function stageAmbientAlpha(
  animTick: number,
  reducedFlashing: boolean,
  base: number,
  amp: number,
  freq: number,
  phase = 0,
): number {
  const clampedBase = Math.max(0, Math.min(0.16, base));
  if (reducedFlashing) return clampedBase;
  const clampedFreq = Math.min(0.2, Math.max(0, freq));
  const v = clampedBase + Math.sin(animTick * clampedFreq + phase) * amp;
  return Math.max(0, Math.min(0.16, v));
}

const SHARED_ROOM_PROPS: Readonly<
  Record<"puddle" | "glass" | "hotdog" | "pie", { frameId: string; h: number }>
> = {
  puddle: { frameId: "prop_puddle", h: 68 },
  glass: { frameId: "prop_glass", h: 64 },
  hotdog: { frameId: "prop_hotdog", h: 58 },
  pie: { frameId: "prop_pie", h: 64 },
};

/** Draw shared Room hazards/pickups (`puddle`, `glass`, `hotdog`, `pie`) directly from `fx-shared`. */
export function drawSharedRoomProp(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  kind: "puddle" | "glass" | "hotdog" | "pie",
  x: number,
  y: number,
): boolean {
  if (!O?.["fx-shared"]) return false;
  const info = SHARED_ROOM_PROPS[kind];
  return drawOverhaulFrame(ctx, O, "fx-shared", info.frameId, x, y, { height: info.h });
}

interface ProjDrawSpec {
  atlas: OverhaulAtlasKey;
  frameId: string;
  h: number;
  mode: "spin" | "tray" | "upright" | "sway";
  goldHalo?: boolean;
}

const SHARED_PROJ_SPECS: Readonly<Record<string, ProjDrawSpec>> = {
  bottle: { atlas: "fx-shared", frameId: "proj_bottle", h: 78, mode: "spin" },
  shaker: { atlas: "fx-shared", frameId: "proj_shaker", h: 70, mode: "spin" },
  glass: { atlas: "fx-shared", frameId: "proj_gold_glass", h: 66, mode: "spin" },
  gold: { atlas: "fx-shared", frameId: "proj_gold_glass", h: 76, mode: "spin", goldHalo: true },
  tray: { atlas: "fx-shared", frameId: "proj_tray", h: 52, mode: "tray" },
  bowling: { atlas: "fx-shared", frameId: "proj_bowling", h: 76, mode: "upright" },
};

const STAGE_PROJ_SPECS: Readonly<Partial<Record<StageId, Readonly<Record<string, ProjDrawSpec>>>>> = {
  charlie: {
    pan: { atlas: "level2-props", frameId: "proj_pan", h: 68, mode: "spin" },
    foam: { atlas: "level2-props", frameId: "proj_foam", h: 76, mode: "upright" },
    gold: { atlas: "level2-props", frameId: "proj_gold_pan", h: 74, mode: "spin", goldHalo: true },
  },
  desi: {
    vase: { atlas: "level3-props", frameId: "proj_vase", h: 76, mode: "spin" },
    note: { atlas: "level3-props", frameId: "proj_note", h: 74, mode: "sway", goldHalo: true },
    foam: { atlas: "level3-props", frameId: "proj_crow_wave", h: 86, mode: "upright" },
  },
  tippi: {
    stiletto: { atlas: "patron-actors", frameId: "proj_stiletto", h: 68, mode: "spin" },
    gold: { atlas: "level4-props", frameId: "proj_gold_stiletto", h: 74, mode: "spin", goldHalo: true },
  },
  bessie: {
    record: { atlas: "level5-props", frameId: "proj_record", h: 68, mode: "tray" },
    bass: { atlas: "level5-props", frameId: "proj_bass", h: 88, mode: "upright" },
    gold: { atlas: "level5-props", frameId: "proj_gold_record", h: 74, mode: "tray", goldHalo: true },
    glass: { atlas: "level5-props", frameId: "proj_glass_clear", h: 70, mode: "spin" },
    stiletto: { atlas: "patron-actors", frameId: "proj_stiletto", h: 68, mode: "spin" },
  },
  harry: {
    muffler: { atlas: "level7-props", frameId: "proj_muffler", h: 78, mode: "spin" },
    wrench: { atlas: "level7-props", frameId: "proj_wrench", h: 68, mode: "spin" },
  },
  ivy: {
    lamp: { atlas: "level8-props", frameId: "proj_lamp", h: 82, mode: "spin" },
    pearl: { atlas: "level8-props", frameId: "proj_pearl", h: 52, mode: "upright" },
    gold: { atlas: "level8-props", frameId: "proj_gold_heirloom", h: 78, mode: "spin", goldHalo: true },
  },
  kewpie: {
    pin: { atlas: "level9-props", frameId: "proj_pin", h: 78, mode: "spin" },
    gold: { atlas: "level9-props", frameId: "proj_gold_pin", h: 82, mode: "spin", goldHalo: true },
    shaker: { atlas: "level9-props", frameId: "proj_spiked_ball", h: 80, mode: "spin" },
    smoke: { atlas: "level9-props", frameId: "proj_smoke", h: 80, mode: "sway" },
  },
};

/**
 * Draw any overhauled hand-inked projectile (stage-specific first, then `fx-shared`).
 * - Honors runtime `catchable` flag (pass `pr.catchable`, or `false` for held towel items / returns).
 * - Honors `reducedFlashing` (strictly 0 Hz static glow when ON).
 * - Keeps directional waves (`bass`, `foam`/`proj_crow_wave`, `bowling`) upright instead of tumbling.
 */
export function drawStageProjectile(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  stageId: StageId,
  kind: string,
  x: number,
  y: number,
  spin: number,
  scale = 1,
  animTick = 0,
  catchable = false,
  reducedFlashing = false,
): boolean {
  if (!O) return false;
  const stageSpec = STAGE_PROJ_SPECS[stageId]?.[kind];
  const spec = stageSpec && O[stageSpec.atlas] ? stageSpec : SHARED_PROJ_SPECS[kind];
  if (!spec || !O[spec.atlas]) return false;

  if (catchable) {
    const pulse = catchableGlowAlpha(animTick, reducedFlashing);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = spec.goldHalo
      ? `rgba(255, 218, 92, ${pulse.toFixed(3)})`
      : `rgba(116, 240, 236, ${pulse.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, spec.h * 0.52 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  let rot = 0;
  let sx = 1;
  let sy = 1;
  if (spec.mode === "spin") {
    rot = spin;
  } else if (spec.mode === "tray") {
    rot = Math.sin(spin) * 0.22;
    sy = 0.72 + Math.abs(Math.sin(spin)) * 0.28;
  } else if (spec.mode === "sway") {
    rot = Math.sin(animTick * 0.16) * 0.16;
  } else {
    // Upright wave / bass / flaming bowling ball: gentle readable pulse without end-over-end tumble
    rot = Math.sin(animTick * 0.22) * 0.05;
    if (!reducedFlashing && (kind === "bass" || kind === "foam")) {
      const p = 1 + Math.sin(animTick * 0.25) * 0.05;
      sx = p;
      sy = 2 - p;
    }
  }

  return drawOverhaulFrame(ctx, O, spec.atlas, spec.frameId, x, y, {
    height: spec.h * scale,
    rot,
    scaleX: sx,
    scaleY: sy,
  });
}

/** Draw clipped dark silhouetted left & right bottom-corner Layer 2 framing sprites (Cuphead-grade depth, zero box edges). */
export function drawCornerForegroundPair(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  atlas: OverhaulAtlasKey,
  leftFrame: string,
  rightFrame: string,
  parallaxX = 0,
  parallaxY = 0,
  height = 255,
  alpha = 0.62,
) {
  if (!O?.[atlas]) return;
  const lx = -32 + parallaxX * 1.1;
  const rx = 1952 + parallaxX * 1.1;
  const fy = 1098 + Math.max(-14, Math.min(14, parallaxY * 0.03));

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-10, 1095, 290, 230, 0, 0, Math.PI * 2);
  ctx.clip();
  drawOverhaulFrame(ctx, O, atlas, leftFrame, lx, fy, { height, alpha });
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(1930, 1095, 290, 230, 0, 0, Math.PI * 2);
  ctx.clip();
  drawOverhaulFrame(ctx, O, atlas, rightFrame, rx, fy, { height, alpha });
  ctx.restore();
}
