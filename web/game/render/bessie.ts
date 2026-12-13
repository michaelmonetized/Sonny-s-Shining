/**
 * Boss Bessie (Level 5) — 100% frame-by-frame hand-inked Ballroom DJ Cat renderer
 * paired with her standalone un-mirrored "Bessie's BOUNCING BALLROOM" DJ booth (`bessie_booth`).
 *
 * Smooth `b.x`-anchored Z-ordering prevents any hit-flash booth teleport:
 * - Attacks / recover / intro / enrage / non-taunt hurt: Bessie behind, `bessie_booth` in front of her legs at `b.x`.
 * - Active `taunt` & `dazed`: `bessie_booth` smoothly slides behind her (`0 -> +85` over pf 0..10, `+85 -> 0` over pf 110..120,
 *   Z-order swapping at pf 5 / 115) while remaining strictly un-mirrored (`allowMirror: false`).
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { BossActor } from "../logic/boss";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";

export function selectBessieBossClip(
  b: BossActor,
  beat: number,
  animTick: number,
  enrageRecoil: number,
  inIntro = false,
): { clipId: string; tick: number } {
  if (b.pose === "dazed") {
    return { clipId: "bessie_ko", tick: animTick };
  }
  if (inIntro) {
    return { clipId: "bessie_idle", tick: animTick };
  }
  if (enrageRecoil > 0) {
    return { clipId: "bessie_enrage", tick: Math.max(0, 10 - enrageRecoil) };
  }
  if (b.flash > 3) {
    return { clipId: "bessie_hurt", tick: 0 };
  }
  if (b.phase === "recover" || b.pattern === "taunt") {
    return { clipId: "bessie_idle", tick: animTick };
  }
  if (b.phase === "telegraph") {
    if (b.pattern === "slide") return { clipId: "bessie_slide_windup", tick: Math.max(0, b.pf - 1) };
    if (b.pattern === "fan") return { clipId: "bessie_fan_windup", tick: Math.max(0, b.pf - 1) };
    return { clipId: "bessie_wave_windup", tick: Math.max(0, b.pf - 1) };
  }
  if (b.pattern === "slide") {
    return { clipId: "bessie_slide_slam", tick: Math.max(0, b.pf - 1) };
  }
  if (b.pattern === "fan") {
    const localTick = Math.max(0, b.pf - 1) % 42;
    if (b.spawned >= 3 && (localTick >= 18 || b.pf > 3 * 42)) {
      return { clipId: "bessie_idle", tick: animTick };
    }
    return { clipId: "bessie_record_throw", tick: localTick };
  }
  const stride = Math.max(beat, 24);
  const expected = b.enraged ? 4 : 3;
  const localTick = Math.max(0, b.pf - 1) % stride;
  if (b.spawned >= expected && (localTick >= 16 || b.pf > expected * stride)) {
    return { clipId: "bessie_idle", tick: animTick };
  }
  return { clipId: "bessie_record_throw", tick: localTick };
}

function computeBoothLayer(b: BossActor, inIntro: boolean): { behind: boolean; offsetX: number } {
  if (b.pose === "dazed") {
    return { behind: true, offsetX: 85 };
  }
  if (!inIntro && b.pattern === "taunt" && b.phase === "active") {
    const pf = b.pf;
    let t = 1;
    if (pf < 10) t = pf / 10;
    else if (pf > 110) t = Math.max(0, (120 - pf) / 10);
    return { behind: pf >= 5 && pf <= 115, offsetX: Math.round(t * 85) };
  }
  return { behind: false, offsetX: 0 };
}

export function drawBessieBoss(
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
  if (!O?.bessie) return false;
  const { clipId, tick } = selectBessieBossClip(b, beat, animTick, enrageRecoil, inIntro);
  const flashFrac = !reducedFlashing && b.flash > 0 ? Math.min(1, b.flash / 8) : 0;
  const shakeX = b.shake > 0 ? Math.sin(b.shake * 3) * b.shake : 0;
  const { behind, offsetX } = computeBoothLayer(b, inIntro);
  const boothX = Math.min(1760, x + offsetX);
  const drawBooth = () =>
    drawOverhaulClip(ctx, O, "bessie_booth", 0, boothX, feetY + 8, {
      height: 222,
      mirror: false,
    });

  if (behind) drawBooth();
  const ok = drawOverhaulClip(ctx, O, clipId, tick, x + shakeX, feetY, {
    height,
    mirror: false,
    scaleX: 1 + flashFrac * 0.06,
    scaleY: 1 - flashFrac * 0.05,
    flashAlpha: flashFrac * 0.72,
    flashColor: "#f4d8ff",
  });
  if (!behind) drawBooth();
  return ok;
}

export function drawBessieCard(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  animTick: number,
): boolean {
  return drawOverhaulClip(ctx, O, "bessie_idle", animTick, x, feetY, {
    height: Math.min(460, height),
    mirror: true,
  });
}

export function drawBessieFatality(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  pose: "hurt" | "ko" | "finalSpin",
  x: number,
  feetY: number,
  height: number,
  opts: { mirror?: boolean; rot?: number; scaleX?: number; scaleY?: number } = {},
): boolean {
  const frameMap = {
    hurt: "bessie_hurt",
    ko: "bessie_ko",
    finalSpin: "bessie_final_spin",
  } as const;
  return drawOverhaulFrame(ctx, O, "bessie", frameMap[pose], x, feetY, {
    height,
    mirror: opts.mirror,
    rot: opts.rot,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
  });
}
