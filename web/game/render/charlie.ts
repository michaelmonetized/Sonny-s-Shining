/**
 * Boss Charlie & Mouse Chef (Level 2) — 100% frame-by-frame hand-inked raster renderer.
 * Covers Boss Fight (`drawCharlieBoss`), Boss Card (`drawCharlieCard`), and Fatality #2 (`drawCharlieFatality`).
 * All packed `charlie` frames face LEFT natively.
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { BossActor } from "../logic/boss";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";

export function selectCharlieBossClip(
  b: BossActor,
  beat: number,
  animTick: number,
  enrageRecoil: number,
  inIntro = false,
): { clipId: string; tick: number; mirror: boolean } {
  if (b.pose === "dazed") {
    return { clipId: "charlie_ko", tick: animTick, mirror: false };
  }
  if (inIntro) {
    return { clipId: "charlie_idle", tick: animTick, mirror: false };
  }
  if (enrageRecoil > 0) {
    return { clipId: "charlie_enrage", tick: Math.max(0, 10 - enrageRecoil), mirror: false };
  }
  if (b.flash > 3) {
    return { clipId: "charlie_hurt", tick: 0, mirror: false };
  }
  if (b.phase === "recover" || b.pattern === "taunt") {
    return { clipId: "charlie_idle", tick: animTick, mirror: false };
  }
  if (b.phase === "telegraph") {
    if (b.pattern === "charge" || b.pattern === "wave") {
      return { clipId: "charlie_charge_windup", tick: Math.max(0, b.pf - 1), mirror: false };
    }
    return { clipId: "charlie_juggle_windup", tick: Math.max(0, b.pf - 1), mirror: false };
  }
  if (b.pattern === "charge") {
    if (b.subPhase === 0) {
      return { clipId: "charlie_charge_run", tick: Math.max(0, b.pf - 1), mirror: false };
    }
    return { clipId: "charlie_idle", tick: animTick, mirror: true };
  }
  if (b.pattern === "wave") {
    const stride = Math.max(beat, 24);
    const expected = b.enraged ? 4 : 3;
    const localTick = Math.max(0, b.pf - 1) % stride;
    if (b.spawned >= expected && (localTick >= 12 || b.pf > expected * stride)) {
      return { clipId: "charlie_idle", tick: animTick, mirror: false };
    }
    return { clipId: "charlie_wave_roar", tick: localTick, mirror: false };
  }
  const stride = Math.max(1, beat);
  const expected = b.enraged ? 4 : 3;
  const localTick = Math.max(0, b.pf - 1) % stride;
  if (b.spawned >= expected && (localTick >= 12 || b.pf > expected * stride)) {
    return { clipId: "charlie_idle", tick: animTick, mirror: false };
  }
  return { clipId: "charlie_juggle_throw", tick: localTick, mirror: false };
}

export function drawCharlieBoss(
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
  const { clipId, tick, mirror } = selectCharlieBossClip(b, beat, animTick, enrageRecoil, inIntro);
  const flashFrac = !reducedFlashing && b.flash > 0 ? Math.min(1, b.flash / 8) : 0;
  const shakeX = b.shake > 0 ? Math.sin(b.shake * 3) * b.shake : 0;
  return drawOverhaulClip(ctx, O, clipId, tick, x + shakeX, feetY, {
    height,
    mirror,
    scaleX: 1 + flashFrac * 0.06,
    scaleY: 1 - flashFrac * 0.05,
    flashAlpha: flashFrac * 0.72,
    flashColor: "#dff6ff",
  });
}

export function drawCharlieCard(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  animTick: number,
): boolean {
  // Mirror right toward Boss Card copy; cap height so wide pincers never crowd x=920 text
  return drawOverhaulClip(ctx, O, "charlie_idle", animTick, x - 24, feetY, {
    height: Math.min(390, height),
    mirror: true,
  });
}

export function drawCharlieFatality(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  pose: "hurt" | "ko" | "stockpot",
  x: number,
  feetY: number,
  height: number,
  opts: { mirror?: boolean; rot?: number; scaleX?: number; scaleY?: number } = {},
): boolean {
  const frameMap = {
    hurt: "charlie_hurt",
    ko: "charlie_ko",
    stockpot: "charlie_stockpot",
  } as const;
  return drawOverhaulFrame(ctx, O, "charlie", frameMap[pose], x, feetY, {
    height,
    mirror: opts.mirror,
    rot: opts.rot,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
  });
}
