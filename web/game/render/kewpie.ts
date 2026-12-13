/**
 * Boss Kewpie (Level 9 — "Kewpie's Kicking Klipper") — 100% frame-by-frame hand-inked 2-Form renderer:
 * - Form 1 (`b.form === 0`, `kewpie` atlas): Cream tuxedo with bowling-pin lapels, 3-hole bowling-ball bow tie,
 *   pink cummerbund & cigar (zero text -> safely mirrorable on Boss Card!).
 * - Transform (`b.phase === "transform"`, 75f non-looping `kewpie_transform` clip, `allowMirror: false`):
 *   checked STRICTLY BEFORE `enrageRecoil > 0` and `b.flash > 3` so crossing 55% HP never glitches into hurt/enrage!
 * - Form 2 (`b.form === 1`, `kewpie-f2` atlas): Torn cream jacket, mustard `"KEWPIE"` bowling shirt, bare pink hooves,
 *   spiked bowling ball (`allowMirror: false`, strictly un-mirrored including `charge` retreat `subPhase === 1`!).
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { BossActor } from "../logic/boss";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";

export function selectKewpieBossClip(
  b: BossActor,
  beat: number,
  animTick: number,
  enrageRecoil: number,
  inIntro = false,
): { clipId: string; tick: number; mirror: boolean } {
  if (b.pose === "dazed") {
    return { clipId: "kewpie_f2_ko", tick: animTick, mirror: false };
  }
  if (inIntro) {
    return { clipId: "kewpie_f1_idle", tick: animTick, mirror: false };
  }
  // CRITICAL PRIORITY: Check `transform` STRICTLY BEFORE `enrageRecoil` & `b.flash`!
  // On the hit that crosses 55% HP, boss.ts sets flash=8, enraged=true, form=1, phase="transform", pf=0 all at once!
  if (b.phase === "transform") {
    return { clipId: "kewpie_transform", tick: Math.max(0, b.pf), mirror: false };
  }

  const isForm2 = b.form >= 1;
  const idleClip = isForm2 ? "kewpie_f2_idle" : "kewpie_f1_idle";

  if (b.flash > 3) {
    return { clipId: isForm2 ? "kewpie_f2_hurt" : "kewpie_f1_hurt", tick: 0, mirror: false };
  }
  if (enrageRecoil > 0 && isForm2) {
    return { clipId: "kewpie_f2_idle", tick: animTick, mirror: false };
  }
  if (b.phase === "recover" || b.pattern === "taunt") {
    return { clipId: idleClip, tick: animTick, mirror: false };
  }
  if (b.phase === "telegraph") {
    if (b.pattern === "charge" && isForm2) {
      return { clipId: "kewpie_f2_charge_windup", tick: Math.max(0, b.pf - 1), mirror: false };
    }
    if (b.pattern === "slide") {
      return { clipId: isForm2 ? "kewpie_f2_slide_windup" : "kewpie_f1_slide_windup", tick: Math.max(0, b.pf - 1), mirror: false };
    }
    if (b.pattern === "fan") {
      return { clipId: isForm2 ? "kewpie_f2_juggle_windup" : "kewpie_f1_fan_windup", tick: Math.max(0, b.pf - 1), mirror: false };
    }
    return { clipId: isForm2 ? "kewpie_f2_juggle_windup" : "kewpie_f1_juggle_windup", tick: Math.max(0, b.pf - 1), mirror: false };
  }
  if (b.pattern === "charge") {
    // CRITICAL TEXT GUARD: Form 2 wears "KEWPIE" shirt -> BOTH lunge (subPhase 0) & retreat (subPhase 1) stay mirror: false!
    if (b.subPhase === 0) {
      return { clipId: "kewpie_f2_charge_run", tick: Math.max(0, b.pf - 1), mirror: false };
    }
    return { clipId: "kewpie_f2_idle", tick: animTick, mirror: false };
  }
  if (b.pattern === "slide") {
    return {
      clipId: isForm2 ? "kewpie_f2_slide_release" : "kewpie_f1_slide_release",
      tick: Math.max(0, b.pf - 1),
      mirror: false,
    };
  }
  if (b.pattern === "fan") {
    const localTick = Math.max(0, b.pf - 1) % 42;
    if (b.spawned >= 3 && (localTick >= 16 || b.pf > 3 * 42)) {
      return { clipId: idleClip, tick: animTick, mirror: false };
    }
    return { clipId: isForm2 ? "kewpie_f2_throw" : "kewpie_f1_throw", tick: localTick, mirror: false };
  }
  // Juggle pattern: Form 1 (beat 25, volley 3) / Form 2 (beat 18, enraged volley 4) with strict post-volley guard!
  const stride = Math.max(1, beat);
  const expected = b.enraged ? 4 : 3;
  const localTick = Math.max(0, b.pf - 1) % stride;
  const throwEnd = isForm2 ? 13 : 16;
  if (b.spawned >= expected && (localTick >= throwEnd || b.pf > expected * stride)) {
    return { clipId: idleClip, tick: animTick, mirror: false };
  }
  return { clipId: isForm2 ? "kewpie_f2_throw" : "kewpie_f1_throw", tick: localTick, mirror: false };
}

export function drawKewpieBoss(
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
  const { clipId, tick, mirror } = selectKewpieBossClip(b, beat, animTick, enrageRecoil, inIntro);
  const flashFrac = !reducedFlashing && b.flash > 0 && b.phase !== "transform" ? Math.min(1, b.flash / 8) : 0;
  // boss.ts overwrites b.shake = 4 every frame during `transform`, so drive oscillating shake from `b.pf`!
  const shakeX =
    b.phase === "transform"
      ? reducedFlashing
        ? 0
        : Math.sin(b.pf * 0.9) * 4
      : b.shake > 0
        ? Math.sin(b.shake * 3) * b.shake
        : 0;
  // Delegate directly to drawOverhaulClip (handles BOTH `kewpie` F1/transform AND `kewpie-f2` Form 2 atlases!)
  return drawOverhaulClip(ctx, O, clipId, tick, x + shakeX, feetY, {
    height,
    mirror,
    scaleX: 1 + flashFrac * 0.06,
    scaleY: 1 - flashFrac * 0.05,
    flashAlpha: flashFrac * 0.72,
    flashColor: "#ffe4f0",
  });
}

/** Boss Card features Form 1 Cream Tuxedo Kewpie (zero text on Form 1 -> safely mirrored right toward copy!). */
export function drawKewpieCard(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  animTick: number,
): boolean {
  return drawOverhaulClip(ctx, O, "kewpie_f1_idle", animTick, x - 16, feetY, {
    height: Math.min(460, height),
    mirror: true,
  });
}

/** Fatality #9 (`PERFECT 300`) & Lesser K.O. from `kewpie-f2` — strictly un-mirrored so `"KEWPIE"` stays forward! */
export function drawKewpieFatality(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  pose: "hurt" | "ko" | "inflate" | "pop",
  x: number,
  feetY: number,
  height: number,
  opts: { rot?: number; scaleX?: number; scaleY?: number } = {},
): boolean {
  const frameMap = {
    hurt: "kewpie_f2_hurt",
    ko: "kewpie_f2_ko",
    inflate: "kewpie_inflate_0",
    pop: "kewpie_pop_burst",
  } as const;
  return drawOverhaulFrame(ctx, O, "kewpie-f2", frameMap[pose], x, feetY, {
    height,
    allowMirror: false,
    mirror: false,
    rot: opts.rot,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
  });
}
