/**
 * Sonny — 100% frame-by-frame hand-inked rubber-hose raster sprite renderer.
 * Draws all Sonny views (front, back, side, boss side) directly from sonny-a / sonny-b WebP atlases
 * using deterministic 60 Hz clips drawn on twos. Enforces allowMirror=false on front "Sonny"-script poses.
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import { evaluateClip } from "./anim";
import { drawOverhaulClip } from "./atlas";
import { CLIPS, OVERHAUL_FRAMES, type OverhaulAtlasKey } from "./atlasData";
import type { Ctx } from "./ink";
import type { ResolvedSonnyPose } from "./locomotionVisual";
import type { SonnyAction, SonnyView } from "./sonny";

/** Runtime-only DOM-free debug sample populated when ?debug=sonnyrect is enabled. */
export interface SonnyRectSample {
  feetX: number;
  feetY: number;
  bbox: { x0: number; y0: number; w: number; h: number };
  clipId: string;
  frameId: string;
  tick: number;
  mirror: boolean;
  facing: string;
  state: string;
  action: string;
  simFrame: number;
  animTick: number;
  walkT: number;
  vx: number;
  vy: number;
  invuln: number;
  hitstop: number;
}

export interface SonnyDebugCollector {
  sample: SonnyRectSample | null;
}

export interface SonnySpriteOpts {
  view: SonnyView;
  dir: 1 | -1;
  action: SonnyAction | "jump" | "crouch" | "land" | "ko";
  /** Deterministic sim state frame counter (p.sf) */
  sf: number;
  /** Deterministic walk distance counter (p.walkT) */
  walkT: number;
  /** Fixed 60 Hz visual animTick (frozen during hitstop & pause) */
  animTick: number;
  /** Vertical velocity in boss jump (positive = rising, negative = falling) */
  vy?: number;
  /** Height in logical screen px */
  height: number;
  /** Subtle Cuphead hit flash when hurt */
  flashAlpha?: number;
  /** Optional landing squash countdown (6..1) */
  landSquash?: number;
  /** World px per 60 Hz stride tick (defaults to Room speed 5.4; Boss passes 7.5 so cels never skip) */
  stridePxPerTick?: number;
  /** Optional pre-resolved 60 Hz pose from LocomotionVisualState (handles transitions + >=2-tick cel lock) */
  resolvedPose?: ResolvedSonnyPose | null;
}

export function selectSonnyClip(opts: SonnySpriteOpts): { clipId: string; tick: number; mirror: boolean } {
  if (opts.resolvedPose) {
    return {
      clipId: opts.resolvedPose.clipId,
      tick: opts.resolvedPose.tick,
      mirror: opts.resolvedPose.mirror,
    };
  }
  const { view, dir, action, sf, walkT, animTick, vy = 0, landSquash = 0 } = opts;
  const mirror = view === "side" && dir < 0;

  if (action === "ko") {
    return { clipId: "sonny_ko", tick: sf, mirror };
  }
  if (action === "hurt") {
    return { clipId: view === "front" ? "sonny_hurt_front" : "sonny_hurt_side", tick: sf, mirror };
  }
  if (action === "dodge") {
    return { clipId: "sonny_dodge_side", tick: sf, mirror: dir < 0 };
  }
  if (action === "crouch") {
    return { clipId: "sonny_crouch_side", tick: animTick, mirror };
  }
  if (action === "jump") {
    if (vy > 3) return { clipId: "sonny_jump_rise", tick: sf, mirror };
    if (vy < -3) return { clipId: "sonny_jump_fall", tick: sf, mirror };
    return { clipId: "sonny_jump_apex", tick: animTick, mirror };
  }
  if (action === "land" || (landSquash > 0 && (action === "idle" || action === "walk"))) {
    return { clipId: "sonny_land", tick: Math.max(0, 6 - landSquash), mirror };
  }
  if (action === "throw") {
    return { clipId: "sonny_shoot_side", tick: sf, mirror: view === "side" ? dir < 0 : false };
  }
  if (action === "towel") {
    return {
      clipId: view === "side" ? "sonny_towel_open_side" : "sonny_towel_open",
      tick: animTick,
      mirror,
    };
  }
  if (action === "hold") {
    return { clipId: "sonny_towel_hold", tick: animTick, mirror: false };
  }
  if (action === "heavy") {
    if (view === "front") return { clipId: "sonny_heavy_front", tick: sf, mirror: false };
    return { clipId: "sonny_heavy_side", tick: sf, mirror };
  }
  if (action === "light") {
    if (view === "front") return { clipId: "sonny_light_front", tick: sf, mirror: false };
    if (view === "back") return { clipId: "sonny_light_back", tick: sf, mirror: false };
    return { clipId: "sonny_light_side", tick: sf, mirror };
  }
  if (action === "walk") {
    const pxPerTick = Math.max(1, opts.stridePxPerTick ?? 5.4);
    const strideTick = Math.floor(Math.max(0, walkT) / pxPerTick + 1e-6);
    if (view === "front") return { clipId: "sonny_walk_front", tick: strideTick, mirror: false };
    if (view === "back") return { clipId: "sonny_walk_back", tick: strideTick, mirror: false };
    return { clipId: "sonny_run_side", tick: strideTick, mirror };
  }

  // Idle
  if (view === "front") return { clipId: "sonny_idle_front", tick: animTick, mirror: false };
  if (view === "back") return { clipId: "sonny_idle_back", tick: animTick, mirror: false };
  return { clipId: "sonny_idle_side", tick: animTick, mirror };
}

/** Compute mirror-aware logical 1920x1080 bbox for a Sonny clip draw at (feetX, feetY). */
export function computeSonnyBbox(
  clipId: string,
  tick: number,
  feetX: number,
  feetY: number,
  height: number,
  mirror: boolean,
): { frameId: string; mirror: boolean; bbox: { x0: number; y0: number; w: number; h: number } } {
  const clip = CLIPS[clipId];
  if (!clip) {
    return { frameId: "", mirror: false, bbox: { x0: feetX - 70, y0: feetY - height, w: 140, h: height } };
  }
  const sample = evaluateClip(clip, tick);
  const f = OVERHAUL_FRAMES[clip.atlas as OverhaulAtlasKey]?.[sample.frameId];
  const effectiveMirror = Boolean(clip.allowMirror && mirror);
  if (!f) {
    return { frameId: sample.frameId, mirror: effectiveMirror, bbox: { x0: feetX - 70, y0: feetY - height, w: 140, h: height } };
  }
  const s = height / Math.max(1, f.refH);
  const w = f.w * s;
  const h = f.h * s;
  const x0 = effectiveMirror ? feetX - (f.w - f.pivotX) * s : feetX - f.pivotX * s;
  const y0 = feetY - f.pivotY * s;
  return {
    frameId: sample.frameId,
    mirror: effectiveMirror,
    bbox: { x0, y0, w, h },
  };
}

/** Draw Sonny from the hand-inked overhaul sprite atlas. Returns false only if atlases aren't loaded yet. */
export function drawSonnyOverhaul(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  opts: SonnySpriteOpts,
): boolean {
  if (!O?.["sonny-a"] || !O?.["sonny-b"]) return false;
  const { clipId, tick, mirror } = selectSonnyClip(opts);
  return drawOverhaulClip(ctx, O, clipId, tick, x, feetY, {
    height: opts.height,
    mirror,
    flashAlpha: opts.flashAlpha,
    flashColor: "#fff4cc",
  });
}
