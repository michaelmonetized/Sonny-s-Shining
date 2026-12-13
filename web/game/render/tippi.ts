/**
 * Boss Tippi (Level 4) — 100% frame-by-frame hand-inked Cabaret Raven renderer.
 * Covers Boss Fight (`drawTippiBoss`), Boss Card (`drawTippiCard`), and Fatality #4 (`drawTippiFatality`).
 * All packed `tippi` frames face LEFT natively (zero text -> safely mirrorable for retreat & Boss Card!).
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { BossActor } from "../logic/boss";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";

export function selectTippiBossClip(
  b: BossActor,
  beat: number,
  animTick: number,
  enrageRecoil: number,
  inIntro = false,
): { clipId: string; tick: number; mirror: boolean } {
  if (b.pose === "dazed") {
    return { clipId: "tippi_ko", tick: animTick, mirror: false };
  }
  if (inIntro) {
    return { clipId: "tippi_idle", tick: animTick, mirror: false };
  }
  if (enrageRecoil > 0) {
    return { clipId: "tippi_enrage", tick: Math.max(0, 10 - enrageRecoil), mirror: false };
  }
  if (b.flash > 3) {
    return { clipId: "tippi_hurt", tick: 0, mirror: false };
  }
  if (b.phase === "recover" || b.pattern === "taunt") {
    return { clipId: "tippi_idle", tick: animTick, mirror: false };
  }
  if (b.phase === "telegraph") {
    if (b.pattern === "swoop") return { clipId: "tippi_swoop_windup", tick: Math.max(0, b.pf - 1), mirror: false };
    if (b.pattern === "juggle") return { clipId: "tippi_juggle_windup", tick: Math.max(0, b.pf - 1), mirror: false };
    return { clipId: "tippi_fan_windup", tick: Math.max(0, b.pf - 1), mirror: false };
  }
  if (b.pattern === "swoop") {
    return { clipId: "tippi_swoop_fly", tick: Math.max(0, b.pf - 1), mirror: b.subPhase === 1 };
  }
  if (b.pattern === "fan") {
    const localTick = Math.max(0, b.pf - 1) % 42;
    if (b.spawned >= 3 && (localTick >= 18 || b.pf > 3 * 42)) {
      return { clipId: "tippi_idle", tick: animTick, mirror: false };
    }
    return { clipId: "tippi_throw", tick: localTick, mirror: false };
  }
  const stride = Math.max(1, beat);
  const expected = b.enraged ? 4 : 3;
  const localTick = Math.max(0, b.pf - 1) % stride;
  if (b.spawned >= expected && (localTick >= 14 || b.pf > expected * stride)) {
    return { clipId: "tippi_idle", tick: animTick, mirror: false };
  }
  return { clipId: "tippi_throw", tick: localTick, mirror: false };
}

export function drawTippiBoss(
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
  const { clipId, tick, mirror } = selectTippiBossClip(b, beat, animTick, enrageRecoil, inIntro);
  const flashFrac = !reducedFlashing && b.flash > 0 ? Math.min(1, b.flash / 8) : 0;
  const shakeX = b.shake > 0 ? Math.sin(b.shake * 3) * b.shake : 0;
  return drawOverhaulClip(ctx, O, clipId, tick, x + shakeX, feetY, {
    height,
    mirror,
    scaleX: 1 + flashFrac * 0.06,
    scaleY: 1 - flashFrac * 0.05,
    flashAlpha: flashFrac * 0.72,
    flashColor: "#f6d8ff",
  });
}

export function drawTippiCard(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  animTick: number,
): boolean {
  return drawOverhaulClip(ctx, O, "tippi_idle", animTick, x - 16, feetY, {
    height: Math.min(445, height),
    mirror: true,
  });
}

export function drawTippiFatality(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  pose: "hurt" | "ko" | "pole",
  x: number,
  feetY: number,
  height: number,
  opts: { mirror?: boolean; rot?: number; scaleX?: number; scaleY?: number } = {},
): boolean {
  const frameMap = {
    hurt: "tippi_hurt",
    ko: "tippi_ko",
    pole: "tippi_pole",
  } as const;
  return drawOverhaulFrame(ctx, O, "tippi", frameMap[pose], x, feetY, {
    height,
    mirror: opts.mirror,
    rot: opts.rot,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
  });
}
