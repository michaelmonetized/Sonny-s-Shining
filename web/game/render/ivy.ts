/**
 * Boss Ivy (Level 8 — "Ivy's Illuminating Imports") — 100% frame-by-frame hand-inked Antiques Owl renderer.
 * Covers Room container-tower perch lobber (`drawIvyPerch`), Boss Fight (`drawIvyBoss`), Boss Card (`drawIvyCard`),
 * and Fatality #8 `LIGHTS OUT` (`drawIvyFatality`).
 * All packed `ivy` frames face LEFT natively (zero text on Ivy -> safely mirrorable for swoop retreat & Boss Card!).
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { BossActor } from "../logic/boss";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";

export function selectIvyBossClip(
  b: BossActor,
  _beat: number,
  animTick: number,
  enrageRecoil: number,
  inIntro = false,
): { clipId: string; tick: number; mirror: boolean } {
  if (b.pose === "dazed") {
    return { clipId: "ivy_ko", tick: animTick, mirror: false };
  }
  if (inIntro) {
    return { clipId: "ivy_idle", tick: animTick, mirror: false };
  }
  if (enrageRecoil > 0) {
    return { clipId: "ivy_enrage", tick: Math.max(0, 10 - enrageRecoil), mirror: false };
  }
  if (b.flash > 3) {
    return { clipId: "ivy_hurt", tick: 0, mirror: false };
  }
  if (b.phase === "recover" || b.pattern === "taunt") {
    return { clipId: "ivy_idle", tick: animTick, mirror: false };
  }
  if (b.phase === "telegraph") {
    if (b.pattern === "rain") return { clipId: "ivy_rain_windup", tick: Math.max(0, b.pf - 1), mirror: false };
    if (b.pattern === "swoop") return { clipId: "ivy_swoop_windup", tick: Math.max(0, b.pf - 1), mirror: false };
    return { clipId: "ivy_fan_windup", tick: Math.max(0, b.pf - 1), mirror: false };
  }
  if (b.pattern === "rain") {
    // Tiffany lamps drop on pf === 1 and active window lasts 65f -> graceful cast sweep then regal idle!
    if (b.pf <= 22) return { clipId: "ivy_cast", tick: Math.max(0, b.pf - 1), mirror: false };
    return { clipId: "ivy_idle", tick: animTick, mirror: false };
  }
  if (b.pattern === "swoop") {
    return { clipId: "ivy_swoop_fly", tick: Math.max(0, b.pf - 1), mirror: b.subPhase === 1 };
  }
  // Fan pattern (3 shots: low pearl, mid gold heirloom, high pearl; gap = 42) with strict post-volley guard!
  const localTick = Math.max(0, b.pf - 1) % 42;
  if (b.spawned >= 3 && (localTick >= 18 || b.pf > 3 * 42)) {
    return { clipId: "ivy_idle", tick: animTick, mirror: false };
  }
  return { clipId: "ivy_cast", tick: localTick, mirror: false };
}

export function drawIvyBoss(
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
  const { clipId, tick, mirror } = selectIvyBossClip(b, beat, animTick, enrageRecoil, inIntro);
  const flashFrac = !reducedFlashing && b.flash > 0 ? Math.min(1, b.flash / 8) : 0;
  const shakeX = b.shake > 0 ? Math.sin(b.shake * 3) * b.shake : 0;
  return drawOverhaulClip(ctx, O, clipId, tick, x + shakeX, feetY, {
    height,
    mirror,
    scaleX: 1 + flashFrac * 0.06,
    scaleY: 1 - flashFrac * 0.05,
    flashAlpha: flashFrac * 0.72,
    flashColor: "#fff4cc",
  });
}

/** Draw Ivy perched atop her Level 8 `"IVY'S IMPORTS"` shipping-container tower lobbing Tiffany lamps! */
export function drawIvyPerch(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  lobWind: number,
  animTick: number,
): boolean {
  let clipId = "ivy_idle";
  let tick = animTick;
  if (lobWind > 10) {
    clipId = "ivy_tower_wind";
    tick = Math.max(0, 34 - lobWind);
  } else if (lobWind > 0) {
    clipId = "ivy_cast";
    tick = Math.max(0, 10 - lobWind);
  }
  return drawOverhaulClip(ctx, O, clipId, tick, x, feetY, {
    height,
    mirror: false,
  });
}

export function drawIvyCard(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  animTick: number,
): boolean {
  return drawOverhaulClip(ctx, O, "ivy_idle", animTick, x - 12, feetY, {
    height: Math.min(465, height),
    mirror: true,
  });
}

export function drawIvyFatality(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  pose: "hurt" | "ko" | "lampHead" | "lampGlow",
  x: number,
  feetY: number,
  height: number,
  opts: { mirror?: boolean; rot?: number; scaleX?: number; scaleY?: number } = {},
): boolean {
  const frameMap = {
    hurt: "ivy_hurt",
    ko: "ivy_ko",
    lampHead: "ivy_lamp_head",
    lampGlow: "ivy_lamp_glow",
  } as const;
  return drawOverhaulFrame(ctx, O, "ivy", frameMap[pose], x, feetY, {
    height,
    mirror: opts.mirror,
    rot: opts.rot,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
  });
}
