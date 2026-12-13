/**
 * Boss Desi (Level 3) — 100% frame-by-frame hand-inked raster renderer.
 * CRITICAL TEXT GUARD: Desi's robe carries the gold "DDD." monogram, so ALL combat clips face LEFT
 * natively with `allowMirror: false`, and Boss Card uses the dedicated right-facing `desi_card_right`
 * clip (`allowMirror: false`). NEVER mirrored anywhere!
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { BossActor } from "../logic/boss";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";

export function selectDesiBossClip(
  b: BossActor,
  beat: number,
  animTick: number,
  enrageRecoil: number,
  inIntro = false,
): { clipId: string; tick: number } {
  if (b.pose === "dazed") {
    return { clipId: "desi_ko", tick: animTick };
  }
  if (inIntro) {
    return { clipId: "desi_idle", tick: animTick };
  }
  if (enrageRecoil > 0) {
    return { clipId: "desi_enrage", tick: Math.max(0, 10 - enrageRecoil) };
  }
  if (b.flash > 3) {
    return { clipId: "desi_hurt", tick: 0 };
  }
  if (b.phase === "recover" || b.pattern === "taunt") {
    return { clipId: "desi_idle", tick: animTick };
  }
  if (b.phase === "telegraph") {
    if (b.pattern === "rain") return { clipId: "desi_rain_windup", tick: Math.max(0, b.pf - 1) };
    if (b.pattern === "swoop") return { clipId: "desi_swoop_windup", tick: Math.max(0, b.pf - 1) };
    return { clipId: "desi_wave_windup", tick: Math.max(0, b.pf - 1) };
  }
  if (b.pattern === "rain") {
    // Vases release on pf===1 and active window lasts 65f -> snappy throw then triumphant cackle/idle!
    if (b.pf <= 22) return { clipId: "desi_rain_throw", tick: Math.max(0, b.pf - 1) };
    return { clipId: "desi_idle", tick: animTick };
  }
  if (b.pattern === "swoop") {
    // Both subPhase 0 (swoop left) and subPhase 1 (retreat right) stay un-mirrored so "DDD." stays forward!
    return { clipId: "desi_swoop_fly", tick: Math.max(0, b.pf - 1) };
  }
  // Wave pattern: stride is Math.max(beat, 24) even when enraged!
  const stride = Math.max(beat, 24);
  const expected = b.enraged ? 4 : 3;
  const localTick = Math.max(0, b.pf - 1) % stride;
  if (b.spawned >= expected && (localTick >= 12 || b.pf > expected * stride)) {
    return { clipId: "desi_idle", tick: animTick };
  }
  return { clipId: "desi_wave_roar", tick: localTick };
}

export function drawDesiBoss(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  b: BossActor,
  beat: number,
  x: number,
  feetY: number,
  height: number,
  animTick: number,
  enrageRecoil: number,
  reducedFlashing: boolean,
  inIntro = false,
): boolean {
  const { clipId, tick } = selectDesiBossClip(b, beat, animTick, enrageRecoil, inIntro);
  const flashFrac = !reducedFlashing && b.flash > 0 ? Math.min(1, b.flash / 8) : 0;
  const shakeX = b.shake > 0 ? Math.sin(b.shake * 3) * b.shake : 0;
  return drawOverhaulClip(ctx, O, clipId, tick, x + shakeX, feetY, {
    height,
    mirror: false,
    scaleX: 1 + flashFrac * 0.06,
    scaleY: 1 - flashFrac * 0.05,
    flashAlpha: flashFrac * 0.72,
    flashColor: "#dff6ff",
  });
}

/** Draw Desi perched on the Level 3 rooftop cornice lobbing vases (never mirrored; anchored with wall parallax!). */
export function drawDesiCornice(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  lobWind: number,
  animTick: number,
): boolean {
  let clipId = "desi_idle";
  let tick = animTick;
  if (lobWind > 10) {
    clipId = "desi_cornice_wind";
    tick = Math.max(0, 34 - lobWind);
  } else if (lobWind > 0) {
    clipId = "desi_cornice_throw";
    tick = Math.max(0, 10 - lobWind);
  }
  return drawOverhaulClip(ctx, O, clipId, tick, x, feetY, {
    height,
    mirror: false,
  });
}

/** Draw Desi on Boss Card using dedicated right-facing `desi_card_right` clip (allowMirror: false -> forward "DDD."!). */
export function drawDesiCard(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  animTick: number,
): boolean {
  const bob = Math.sin(animTick * 0.08) * 3;
  return drawOverhaulClip(ctx, O, "desi_card_right", animTick, x, feetY + bob, {
    height: Math.min(470, height),
    mirror: false,
  });
}

export function drawDesiFatality(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  pose: "hurt" | "ko" | "zipline" | "robe",
  x: number,
  feetY: number,
  height: number,
  opts: { rot?: number; scaleX?: number; scaleY?: number } = {},
): boolean {
  const frameMap = {
    hurt: "desi_hurt",
    ko: "desi_ko",
    zipline: "desi_zipline",
    robe: "desi_robe_fall",
  } as const;
  return drawOverhaulFrame(ctx, O, "desi", frameMap[pose], x, feetY, {
    height,
    allowMirror: false,
    mirror: false,
    rot: opts.rot,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
  });
}
