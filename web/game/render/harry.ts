/**
 * Boss Harry (Level 7 — "Harry's Holy Haulers") — 100% frame-by-frame hand-inked Bulldog Mechanic renderer.
 * CRITICAL TEXT GUARD: Harry's navy bib coveralls carry the white "HARRY" name patch, so ALL combat clips
 * face LEFT natively (`allowMirror: false`, including `charge` retreat `subPhase === 1`!), Boss Card uses
 * dedicated right-facing `harry_card_right` (`allowMirror: false`), and ALL fatality poses enforce `allowMirror: false`.
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { BossActor } from "../logic/boss";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";

/** Exact wrench release frame inside `hook` (`Math.round(swingFrames 64 * 0.45) = 29`). */
const HOOK_WRENCH_PF = 29;

export function selectHarryBossClip(
  b: BossActor,
  beat: number,
  animTick: number,
  enrageRecoil: number,
  inIntro = false,
): { clipId: string; tick: number; mirror: false } {
  if (b.pose === "dazed") {
    return { clipId: "harry_ko", tick: animTick, mirror: false };
  }
  if (inIntro) {
    return { clipId: "harry_idle", tick: animTick, mirror: false };
  }
  if (enrageRecoil > 0) {
    return { clipId: "harry_enrage", tick: Math.max(0, 10 - enrageRecoil), mirror: false };
  }
  if (b.flash > 3) {
    return { clipId: "harry_hurt", tick: 0, mirror: false };
  }
  if (b.phase === "recover" || b.pattern === "taunt") {
    return { clipId: "harry_idle", tick: animTick, mirror: false };
  }
  if (b.phase === "telegraph") {
    if (b.pattern === "hook") return { clipId: "harry_hook_windup", tick: Math.max(0, b.pf - 1), mirror: false };
    if (b.pattern === "charge") return { clipId: "harry_charge_windup", tick: Math.max(0, b.pf - 1), mirror: false };
    return { clipId: "harry_juggle_windup", tick: Math.max(0, b.pf - 1), mirror: false };
  }
  if (b.pattern === "hook") {
    // 64f pendulum swing: yank chain until pf 29, fling trailing wrench on pf 29..42 starting at tick 0, then idle!
    if (b.pf < HOOK_WRENCH_PF) {
      return { clipId: "harry_hook_pull", tick: Math.max(0, b.pf - 1), mirror: false };
    }
    if (b.pf <= HOOK_WRENCH_PF + 12) {
      return { clipId: "harry_juggle_throw", tick: b.pf - HOOK_WRENCH_PF, mirror: false };
    }
    return { clipId: "harry_idle", tick: animTick, mirror: false };
  }
  if (b.pattern === "charge") {
    // BOTH subPhase 0 (lunge left) and subPhase 1 (retreat right) remain strictly un-mirrored so "HARRY" stays forward!
    if (b.subPhase === 0) {
      return { clipId: "harry_charge_run", tick: Math.max(0, b.pf - 1), mirror: false };
    }
    return { clipId: "harry_idle", tick: animTick, mirror: false };
  }
  // Juggle pattern (mufflers): volley 3 (normal, beat 26) / 4 (enraged, beat 19) with strict post-volley guard!
  const stride = Math.max(1, beat);
  const expected = b.enraged ? 4 : 3;
  const localTick = Math.max(0, b.pf - 1) % stride;
  if (b.spawned >= expected && (localTick >= 12 || b.pf > expected * stride)) {
    return { clipId: "harry_idle", tick: animTick, mirror: false };
  }
  return { clipId: "harry_juggle_throw", tick: localTick, mirror: false };
}

export function drawHarryBoss(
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
  const { clipId, tick } = selectHarryBossClip(b, beat, animTick, enrageRecoil, inIntro);
  const flashFrac = !reducedFlashing && b.flash > 0 ? Math.min(1, b.flash / 8) : 0;
  const shakeX = b.shake > 0 ? Math.sin(b.shake * 3) * b.shake : 0;
  return drawOverhaulClip(ctx, O, clipId, tick, x + shakeX, feetY, {
    height,
    mirror: false,
    scaleX: 1 + flashFrac * 0.06,
    scaleY: 1 - flashFrac * 0.05,
    flashAlpha: flashFrac * 0.72,
    flashColor: "#ffe8c8",
  });
}

/** Dedicated right-facing Boss Card portrait (`harry_card_right`, allowMirror: false -> forward "HARRY"!). */
export function drawHarryCard(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  animTick: number,
): boolean {
  const bob = Math.sin(animTick * 0.08) * 3;
  return drawOverhaulClip(ctx, O, "harry_card_right", animTick, x - 12, feetY + bob, {
    height: Math.min(460, height),
    mirror: false,
  });
}

export function drawHarryFatality(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  pose: "hurt" | "ko" | "winchWrapped" | "chopStack",
  x: number,
  feetY: number,
  height: number,
  opts: { rot?: number; scaleX?: number; scaleY?: number } = {},
): boolean {
  const frameMap = {
    hurt: "harry_hurt",
    ko: "harry_ko",
    winchWrapped: "harry_winch_wrapped",
    chopStack: "harry_chop_stack",
  } as const;
  return drawOverhaulFrame(ctx, O, "harry", frameMap[pose], x, feetY, {
    height,
    allowMirror: false,
    mirror: false,
    rot: opts.rot,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
  });
}
