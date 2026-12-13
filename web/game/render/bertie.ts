/**
 * Boss Bertie — 100% frame-by-frame hand-inked raster sprite renderer (cutout version completely removed from play).
 * Covers ALL 5 Bertie appearances:
 *   1. Level 1 Room behind-the-bar lobber (`drawBertieBar`)
 *   2. Level 1 Boss Fight (`drawBertieBoss`)
 *   3. Boss Title Card (`drawBertieCard`)
 *   4. LAST CALL Fatality comic panels & trash-can gag (`drawBertieFatality`, `drawBertieTrashcan`)
 *   5. /play?gallery=1 showcase
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { BossActor } from "../logic/boss";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { Ctx } from "./ink";

/** Resolve Bertie's exact Boss-mode clip & tick from deterministic BossActor + fixed-60Hz visual trackers. */
export function selectBertieBossClip(
  b: BossActor,
  beat: number,
  animTick: number,
  enrageRecoil: number,
  inIntro = false,
): { clipId: string; tick: number } {
  if (b.pose === "dazed") {
    return { clipId: "bertie_ko", tick: animTick };
  }
  if (inIntro) {
    return { clipId: "bertie_idle", tick: animTick };
  }
  if (enrageRecoil > 0) {
    return { clipId: "bertie_steamed", tick: Math.max(0, 10 - enrageRecoil) };
  }
  if (b.flash > 3) {
    return { clipId: "bertie_hurt", tick: 0 };
  }
  if (b.phase === "recover" || b.pattern === "taunt") {
    // Taunt is `phase === "active"` with `pose === "crossed"` -> crossed-arms idle!
    return { clipId: "bertie_idle", tick: animTick };
  }
  if (b.phase === "telegraph") {
    if (b.pattern === "slide") {
      return { clipId: "bertie_slide_windup", tick: Math.max(0, b.pf - 1) };
    }
    return { clipId: "bertie_juggle_windup", tick: Math.max(0, b.pf - 1) };
  }
  // Active attack phase: align strike frame 0 cleanly with exact projectile release cadence!
  if (b.pattern === "slide") {
    return { clipId: "bertie_slide_throw", tick: Math.max(0, b.pf - 1) };
  }
  if (b.pattern === "fan") {
    return { clipId: "bertie_juggle_throw", tick: Math.max(0, b.pf - 1) % 42 };
  }
  return { clipId: "bertie_juggle_throw", tick: Math.max(0, b.pf - 1) % Math.max(1, beat) };
}

/** Draw Boss Bertie in Boss Arena (all Bertie atlas sprites face right -> mirror=true to face left toward Sonny!). */
export function drawBertieBoss(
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
  const { clipId, tick } = selectBertieBossClip(b, beat, animTick, enrageRecoil, inIntro);
  const flashFrac = !reducedFlashing && b.flash > 0 ? Math.min(1, b.flash / 8) : 0;
  const shakeX = b.shake > 0 ? Math.sin(b.shake * 3) * b.shake : 0;
  // Subtle rubber-hose recoil squash on hit (zero tweened static cutout!)
  const sx = 1 + flashFrac * 0.06;
  const sy = 1 - flashFrac * 0.05;
  return drawOverhaulClip(ctx, O, clipId, tick, x + shakeX, feetY, {
    height,
    mirror: true, // face left toward Sonny
    scaleX: sx,
    scaleY: sy,
    flashAlpha: flashFrac * 0.72,
    flashColor: "#dff6ff",
  });
}

/** Draw Bertie behind the speakeasy bar in Level 1 Room mode (`lobWind` counts 34 -> 0 when winding up a bottle lob). */
export function drawBertieBar(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  faceLeft: boolean,
  lobWind: number,
  animTick: number,
): boolean {
  let clipId = "bertie_idle";
  let tick = animTick;
  if (lobWind > 10) {
    clipId = "bertie_juggle_windup";
    tick = Math.max(0, 34 - lobWind);
  } else if (lobWind > 0) {
    clipId = "bertie_juggle_throw";
    tick = Math.max(0, 10 - lobWind);
  }
  return drawOverhaulClip(ctx, O, clipId, tick, x, feetY, {
    height,
    mirror: faceLeft,
  });
}

/** Draw Bertie on the Boss Intro Card (animated arms-crossed taunt pose). */
export function drawBertieCard(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  x: number,
  feetY: number,
  height: number,
  animTick: number,
): boolean {
  return drawOverhaulClip(ctx, O, "bertie_idle", animTick, x, feetY, {
    height,
    mirror: false, // faces right toward the card copy!
  });
}

/** Draw Bertie in Fatality comic panels (replaces all legacy bertie-juggle/crossed/ears cutouts). */
export function drawBertieFatality(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  pose: "hurt" | "ko" | "windup" | "trashcan",
  x: number,
  feetY: number,
  height: number,
  opts: { mirror?: boolean; rot?: number; scaleX?: number; scaleY?: number } = {},
): boolean {
  const frameMap = {
    hurt: "bertie_hurt",
    ko: "bertie_ko",
    windup: "bertie_windup_2",
    trashcan: "bertie_trashcan",
  } as const;
  return drawOverhaulFrame(ctx, O, "bertie", frameMap[pose], x, feetY, {
    height,
    mirror: opts.mirror,
    rot: opts.rot,
    scaleX: opts.scaleX,
    scaleY: opts.scaleY,
  });
}
