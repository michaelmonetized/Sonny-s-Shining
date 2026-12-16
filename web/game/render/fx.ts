/**
 * Render-side effects fed by sim events and fixed-60 Hz simulation state.
 * - Preserves `fx.parts` (<= 160) for backwards-compatibility & legacy stages (Chase, Levels 2-8).
 * - Adds bounded `fx.sprites` (<= 64) playing pre-drawn hand-inked raster FX clips on twos:
 *   4 varied muzzle flashes, hit sparks/starbursts, dash dust rings, footstep puffs,
 *   enemy death explosions, vibrant pink parry starbursts, and Bertie enrage steam bursts.
 * - Holds fixed-60 Hz visual trackers stepped ONLY by `syncFxFromState(fx, g)` inside host.ts
 *   (never mutated in rAF or drawGame; frozen during hitstop & pause).
 * - Enforces reducedFlashing accessibility invariants (<= 3 Hz always, 0 Hz when reducedFlashing ON).
 */
import type { GameEvent } from "../core/events";
import { PLAYER_BOSS as PB, PLAYER_ROOM as P } from "../data/difficulty";
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { GameState } from "../logic/game";
import { clipDuration } from "./anim";
import { drawOverhaulClip } from "./atlas";
import { CLIPS } from "./atlasData";
import { blobPath, inked, line, type Ctx } from "./ink";
import {
  createLocomotionVisual,
  resetLocomotionVisual,
  stepLocomotionVisual,
  type LocomotionVisualState,
} from "./locomotionVisual";
import { INK } from "./palette";
import { drawTitleCard } from "./postfx";
import type { SonnyAction, SonnyView } from "./sonny";

export type FxSpace = "room" | "boss" | "chase" | "screen";

export const MAX_FX_PARTS = 160;
export const MAX_FX_SPRITES = 64;

/** Central flashing amplitude gate: 0 when reducedFlashing is ON, 1 when OFF. */
export function flashAmp(reducedFlashing: boolean): number {
  return reducedFlashing ? 0 : 1;
}

/**
 * Bessie's Ballroom gel-light pulse curve.
 * - Always capped at <= 0.16 alpha (preserves flat-cel ink readability) and period = 48f (~1.25 Hz, strictly < 3 Hz).
 * - With reducedFlashing ON: returns static 0.08 alpha (0 Hz, zero flashing).
 */
export function strobeAlpha(frame: number, reducedFlashing: boolean): number {
  if (reducedFlashing) return 0.08;
  return 0.05 + (0.5 - 0.5 * Math.cos((frame / 48) * Math.PI * 2)) * 0.11;
}

interface Particle {
  kind: "star" | "shard" | "word" | "spark" | "confetti" | "ring";
  space: FxSpace;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  rot: number;
  vr: number;
  text?: string;
  color: string;
  size: number;
}

export interface SpriteFx {
  clipId: string;
  space: FxSpace;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tick: number;
  maxTicks: number;
  height: number;
  mirror: boolean;
  rot: number;
}

export interface FxTrackers {
  /** Fixed 60 Hz animation clock (freezes during pause and hitstop!) */
  animTick: number;
  prevOnGround: boolean;
  landSquash: number;
  prevEnraged: boolean;
  enrageRecoil: number;
  enrageSteam: number;
  throwIsLauncher: boolean;
  muzzleVariant: number;
  prevWalkStep: number;
  prevScene: string;
  /** Identity ref of active play state so RESTART CHECKPOINT resets trackers cleanly */
  playRef: object | null;
  bossIntroCardTick: number;
  bossKoCardTick: number;
  /** Fixed 60 Hz Sonny visual locomotion & transition controller */
  loco: LocomotionVisualState;
}

export interface Fx {
  parts: Particle[];
  sprites: SpriteFx[];
  track: FxTrackers;
  shake: number;
  /** Deterministic 60 Hz screen-shake offsets (stepped strictly inside stepFx, never per rAF!) */
  shakeX: number;
  shakeY: number;
  flash: number;
  banner: { text: string; sub?: string; life: number; max: number } | null;
  seed: number;
}

function defaultTrackers(): FxTrackers {
  return {
    animTick: 0,
    prevOnGround: true,
    landSquash: 0,
    prevEnraged: false,
    enrageRecoil: 0,
    enrageSteam: 0,
    throwIsLauncher: false,
    muzzleVariant: 0,
    prevWalkStep: -1,
    prevScene: "",
    playRef: null,
    bossIntroCardTick: -1,
    bossKoCardTick: -1,
    loco: createLocomotionVisual(),
  };
}

export function createFx(): Fx {
  return { parts: [], sprites: [], track: defaultTrackers(), shake: 0, shakeX: 0, shakeY: 0, flash: 0, banner: null, seed: 1 };
}

function rnd(fx: Fx) {
  fx.seed = (fx.seed * 16807) % 2147483647;
  return fx.seed / 2147483647;
}

const WORDS_HIT = ["POW!", "BAM!", "WHAP!", "BONK!"];
const WORD_COLORS = ["#f2c14e", "#e8743b", "#f3e6c8"];

function pushPart(fx: Fx, p: Particle) {
  if (fx.parts.length >= MAX_FX_PARTS) fx.parts.shift();
  fx.parts.push(p);
}

export function spawnSpriteFx(
  fx: Fx,
  clipId: string,
  space: FxSpace,
  x: number,
  y: number,
  height: number,
  opts: { vx?: number; vy?: number; mirror?: boolean; rot?: number } = {},
) {
  const clip = CLIPS[clipId];
  if (!clip) return;
  if (fx.sprites.length >= MAX_FX_SPRITES) fx.sprites.shift();
  fx.sprites.push({
    clipId,
    space,
    x,
    y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    tick: 0,
    maxTicks: clipDuration(clip),
    height,
    mirror: opts.mirror ?? false,
    rot: opts.rot ?? 0,
  });
}

function burst(fx: Fx, space: FxSpace, x: number, y: number, n: number, kind: Particle["kind"], color: string, speed: number) {
  for (let i = 0; i < n; i++) {
    const a = rnd(fx) * Math.PI * 2;
    const v = speed * (0.4 + rnd(fx) * 0.8);
    pushPart(fx, {
      kind,
      space,
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - (kind === "shard" ? 3 : 0),
      life: 28 + rnd(fx) * 18,
      max: 46,
      rot: rnd(fx) * 6,
      vr: (rnd(fx) - 0.5) * 0.5,
      color,
      size: kind === "star" ? 10 + rnd(fx) * 8 : 6 + rnd(fx) * 6,
    });
  }
}

function ring(fx: Fx, space: FxSpace, x: number, y: number, color: string, size = 26) {
  pushPart(fx, {
    kind: "ring",
    space,
    x,
    y,
    vx: 0,
    vy: 0,
    life: 16,
    max: 16,
    rot: 0,
    vr: 0,
    color,
    size,
  });
}

function word(fx: Fx, space: FxSpace, x: number, y: number, text: string, color: string, size = 44) {
  pushPart(fx, {
    kind: "word",
    space,
    x,
    y,
    vx: 0,
    vy: -1.2,
    life: 44,
    max: 44,
    rot: (rnd(fx) - 0.5) * 0.3,
    vr: 0,
    text,
    color,
    size,
  });
}

/** Feed one sim event into visual FX (both legacy parts & pre-drawn raster SpriteFx!). */
export function fxEvent(fx: Fx, e: GameEvent, space: FxSpace, shakeScale: number, reducedFlashing: boolean) {
  const fa = flashAmp(reducedFlashing);
  switch (e.t) {
    case "hit":
      burst(fx, space, e.x, e.y, 6 + e.power * 4, "star", "#f2c14e", 6 + e.power * 3);
      if (e.power > 0) ring(fx, space, e.x, e.y, "#f2c14e", 30);
      spawnSpriteFx(fx, "fx_hit_spark", space, e.x, e.y, e.power > 0 ? 155 : 115, { rot: (rnd(fx) - 0.5) * 0.8 });
      word(fx, space, e.x, e.y, WORDS_HIT[Math.floor(rnd(fx) * WORDS_HIT.length)], WORD_COLORS[Math.floor(rnd(fx) * 3)], 40 + e.power * 10);
      fx.shake = Math.max(fx.shake, (4 + e.power * 4) * shakeScale);
      break;
    case "bossHit":
      burst(fx, space, e.x, e.y, 10, "star", "#f2c14e", 9);
      ring(fx, space, e.x, e.y, e.power ? "#f2c14e" : "#f3e6c8", e.power ? 42 : 28);
      spawnSpriteFx(fx, "fx_hit_spark", space, e.x, e.y, e.power ? 200 : 145, { rot: (rnd(fx) - 0.5) * 0.6 });
      word(fx, space, e.x, e.y, e.power ? "KER-RASH!" : "THUD!", "#f2c14e", e.power ? 56 : 40);
      fx.shake = Math.max(fx.shake, (6 + e.power * 6) * shakeScale);
      break;
    case "hurt":
      burst(fx, space, e.x, e.y, 6, "spark", "#e8743b", 6);
      spawnSpriteFx(fx, "fx_hit_spark", space, e.x, e.y, 140);
      fx.shake = Math.max(fx.shake, 8 * shakeScale);
      if (fa > 0) fx.flash = Math.max(fx.flash, 6);
      break;
    case "crash":
      burst(fx, space, e.x, e.y, 12, "star", "#f2c14e", 9);
      ring(fx, space, e.x, e.y, "#e8743b", 48);
      spawnSpriteFx(fx, "fx_death_burst", space, e.x, e.y, 220);
      word(fx, space, e.x, e.y, "CRASH!", "#e8743b", 62);
      fx.shake = Math.max(fx.shake, 14 * shakeScale);
      if (fa > 0) fx.flash = Math.max(fx.flash, 6);
      break;
    case "launcher": {
      fx.track.throwIsLauncher = true;
      burst(fx, space, e.x, e.y, 8, "star", "#f2c14e", 8);
      ring(fx, space, e.x, e.y, "#f2c14e", 38);
      const mv = `fx_muzzle_${fx.track.muzzleVariant % 4}`;
      fx.track.muzzleVariant++;
      spawnSpriteFx(fx, mv, space, e.x + 48, e.y, 165);
      word(fx, space, e.x, e.y, "STRIKE!", "#f2c14e", 52);
      fx.shake = Math.max(fx.shake, 7 * shakeScale);
      break;
    }
    case "launcherReady":
      fx.banner = { text: "LAUNCHER READY!", sub: "fire bowling balls", life: 75, max: 75 };
      break;
    case "transform":
      burst(fx, space, 1380, 260, 12, "confetti", "#fbf8f0", 9);
      burst(fx, space, 1380, 240, 8, "confetti", "#e86a82", 8);
      ring(fx, space, 1380, 240, "#f2c14e", 56);
      spawnSpriteFx(fx, "fx_death_burst", space, 1380, 240, 260);
      fx.shake = Math.max(fx.shake, 12 * shakeScale);
      if (fa > 0) fx.flash = Math.max(fx.flash, 6);
      break;
    case "catch":
      burst(fx, space, e.x, e.y, e.q === "perfect" ? 14 : 6, "spark", e.q === "perfect" ? "#86e4e0" : "#f3e6c8", 7);
      if (e.q === "perfect") {
        ring(fx, space, e.x, e.y, "#86e4e0", 42);
        spawnSpriteFx(fx, "fx_parry_burst", space, e.x, e.y, 210);
      } else {
        spawnSpriteFx(fx, "fx_hit_spark", space, e.x, e.y, 125);
      }
      word(fx, space, e.x, e.y, e.q === "perfect" ? "PERFECT!" : "NICE CATCH", e.q === "perfect" ? "#86e4e0" : "#f3e6c8", e.q === "perfect" ? 52 : 38);
      break;
    case "shatter":
      burst(fx, space, e.x, e.y, 9, "shard", "#dff2f0", 7);
      spawnSpriteFx(fx, "fx_dust_step", space, e.x, e.y, 105);
      break;
    case "ko":
      burst(fx, space, e.x, e.y, 8, "star", "#f3e6c8", 5);
      spawnSpriteFx(fx, "fx_death_burst", space, e.x, e.y, 220);
      word(fx, space, e.x, e.y, "K.O.!", "#f2c14e", 50);
      break;
    case "pickup":
      spawnSpriteFx(fx, "fx_parry_burst", space, e.x, e.y, 120);
      word(fx, space, e.x, e.y, "YUM!", "#f3e6c8", 38);
      break;
    case "announce":
      fx.banner = { text: e.text, sub: e.sub, life: 100, max: 100 };
      break;
    case "finisher":
      fx.shake = 18 * shakeScale;
      break;
    default:
      break;
  }
}

/**
 * Synchronize fixed-60 Hz visual animation trackers & actor-driven FX spawns from GameState.
 * Called ONLY inside host.ts's fixed-step loop when `!g.paused` (never inside rAF or drawGame!).
 */
export function syncFxFromState(fx: Fx, g: GameState) {
  if (g.paused) return;
  const tr = fx.track;
  const curPlayRef = g.play?.state ?? null;
  if (g.scene !== tr.prevScene || curPlayRef !== tr.playRef) {
    tr.prevScene = g.scene;
    tr.playRef = curPlayRef;
    tr.prevOnGround = true;
    tr.landSquash = 0;
    tr.prevEnraged = false;
    tr.enrageRecoil = 0;
    tr.enrageSteam = 0;
    tr.throwIsLauncher = false;
    tr.prevWalkStep = -1;
    tr.bossIntroCardTick =
      g.scene === "boss" && g.play?.kind === "boss" && g.play.state.phase === "intro" ? 0 : -1;
    tr.bossKoCardTick = -1;
    resetLocomotionVisual(tr.loco);
  }

  // Determine hitstop so cel animations freeze cleanly during impact freeze-frames!
  const hitstop =
    g.play?.kind === "room"
      ? g.play.state.hitstop
      : g.play?.kind === "boss"
        ? g.play.state.hitstop
        : 0;
  if (hitstop <= 0) {
    tr.animTick++;
  }

  if (g.scene === "room" && g.play?.kind === "room") {
    const r = g.play.state;
    const p = r.player;
    if (hitstop <= 0) {
      // Spawn varied muzzle flash at exact throw release (p.sf === 0, never colliding with enemy throws!)
      if (p.state === "throw" && p.sf === 0 && !tr.throwIsLauncher) {
        const mv = `fx_muzzle_${tr.muzzleVariant % 4}`;
        tr.muzzleVariant++;
        const dx = p.facing === "left" ? -64 : p.facing === "right" ? 64 : 0;
        const dy = p.facing === "back" ? -24 : 10;
        spawnSpriteFx(fx, mv, "room", p.x + dx, p.y + dy, 138, { mirror: p.facing === "left" });
      }
      if (p.state !== "throw") tr.throwIsLauncher = false;

      // Spawn Cuphead hollow dash dust ring at tick 2 of dodge!
      if (p.state === "dodge" && p.sf === 2) {
        const backX = p.vx >= 0 ? -36 : 36;
        spawnSpriteFx(fx, "fx_dust_dash", "room", p.x + backX, p.y + 8, 128, {
          vx: -p.vx * 0.12,
          mirror: p.vx < 0,
        });
      }
      // Subtle footstep dust puff every half-stride during Room run
      if (p.state === "walk") {
        const stepIdx = Math.floor(p.walkT / 44);
        if (stepIdx !== tr.prevWalkStep) {
          tr.prevWalkStep = stepIdx;
          spawnSpriteFx(fx, "fx_dust_step", "room", p.x - p.vx * 2, p.y + 12, 62, { vx: -p.vx * 0.15 });
        }
      }

      // Step fixed-60 Hz Sonny visual locomotion & transition controller (Room)
      const view: SonnyView = p.facing === "left" || p.facing === "right" ? "side" : p.facing;
      const baseDir: 1 | -1 = p.facing === "left" ? -1 : 1;
      const dodgeDir: 1 | -1 = Math.abs(p.vx) > 0.1 ? (p.vx > 0 ? 1 : -1) : baseDir;
      const towel =
        r.towel.phase === "open" || r.towel.phase === "late"
          ? "towel"
          : r.towel.phase === "holding"
            ? "hold"
            : null;
      const action: SonnyAction =
        p.state === "hurt"
          ? "hurt"
          : p.state === "dodge"
            ? "dodge"
            : p.state === "light"
              ? "light"
              : p.state === "heavy"
                ? "heavy"
                : p.state === "throw"
                  ? "throw"
                  : towel ?? (p.state === "walk" ? "walk" : "idle");
      stepLocomotionVisual(tr.loco, {
        playRef: r,
        view,
        dir: p.state === "dodge" ? dodgeDir : baseDir,
        action,
        facingPending: p.facingState.pending !== null,
        speedPx: Math.hypot(p.vx, p.vy),
        stridePxPerTick: P.speed,
        sf: p.sf,
        walkT: p.walkT,
        animTick: tr.animTick,
      });
    }
  } else if (g.scene === "boss" && g.play?.kind === "boss") {
    const s = g.play.state;
    const p = s.player;
    const b = s.boss;

    if (s.phase === "intro") {
      tr.bossIntroCardTick = s.phaseFrames;
    } else if (tr.bossIntroCardTick >= 0 && tr.bossIntroCardTick < 90) {
      tr.bossIntroCardTick++;
    } else {
      tr.bossIntroCardTick = -1;
    }

    // Do NOT trigger bossKoCardTick during `s.phase === "finish"` (otherwise KNOCKOUT! obscures FINISH HIM! boxes).
    // Lesser K.O. renders card_knockout cleanly inside fatalities.ts; fatal plays the 3D cinematic directly.
    tr.bossKoCardTick = -1;

    if (hitstop <= 0) {
      // Landing squash detection (cancelled immediately on jump/dodge/hurt; preserve tick 0 on landing frame!)
      const justLanded = !tr.prevOnGround && p.onGround;
      if (justLanded) {
        tr.landSquash = 6;
        spawnSpriteFx(fx, "fx_dust_step", "boss", p.x, 12, 92, { vx: -1.2 });
        spawnSpriteFx(fx, "fx_dust_step", "boss", p.x, 12, 92, { vx: 1.2, mirror: true });
      }
      tr.prevOnGround = p.onGround;
      if (p.state === "jump" || p.state === "dodge" || p.state === "hurt") {
        tr.landSquash = 0;
      } else if (!justLanded && tr.landSquash > 0) {
        tr.landSquash--;
      }

      // Sonny Boss throw/shoot muzzle flash at exact release frame p.sf === 0!
      if (p.state === "throw" && p.sf === 0 && !tr.throwIsLauncher) {
        const mv = `fx_muzzle_${tr.muzzleVariant % 4}`;
        tr.muzzleVariant++;
        spawnSpriteFx(fx, mv, "boss", p.x + 88, p.y + (p.crouching ? 76 : 128), 150);
      }
      if (p.state !== "throw") tr.throwIsLauncher = false;

      // Sonny Boss dash dust ring @ tick 2
      if (p.state === "dodge" && p.sf === 2) {
        const backX = p.vx >= 0 ? -42 : 42;
        spawnSpriteFx(fx, "fx_dust_dash", "boss", p.x + backX, p.y + 72, 138, {
          vx: -p.vx * 0.15,
          mirror: p.vx < 0,
        });
      }
      // Footstep dust puffs in Boss run
      if (p.state === "walk" && p.onGround) {
        const stepIdx = Math.floor(p.walkT / 52);
        if (stepIdx !== tr.prevWalkStep) {
          tr.prevWalkStep = stepIdx;
          spawnSpriteFx(fx, "fx_dust_step", "boss", p.x - Math.sign(p.vx) * 20, 12, 68, { vx: -p.vx * 0.15 });
        }
      }

      // Boss low shaker/bass slide floor impact dust at exact b.pf === 1
      if (b.phase === "active" && b.pattern === "slide" && b.pf === 1) {
        spawnSpriteFx(fx, "fx_dust_dash", "boss", b.x - 130, 34, 155, { vx: -2.2, mirror: true });
      }
      // Boss scuttle charge / aerial swoop launch dust strictly on subPhase === 0 (never on retreat turn-around!)
      if (b.phase === "active" && b.subPhase === 0 && (b.pattern === "charge" || b.pattern === "swoop") && b.pf === 1) {
        spawnSpriteFx(fx, "fx_dust_dash", "boss", b.x + 40, 28, 155, { vx: 1.8, mirror: false });
      }

      // Boss enrage transition (short 10f recoil + 36f non-blocking steam clouds tracking b.yOffset!)
      if (!tr.prevEnraged && b.enraged) {
        tr.enrageRecoil = 10;
        tr.enrageSteam = 36;
        spawnSpriteFx(fx, "fx_steam_burst", "boss", b.x - 70, 390 + b.yOffset, 190, { vx: -2.5, vy: 2.2, mirror: true });
        spawnSpriteFx(fx, "fx_steam_burst", "boss", b.x + 70, 390 + b.yOffset, 190, { vx: 2.5, vy: 2.2 });
      }
      tr.prevEnraged = b.enraged;
      if (tr.enrageRecoil > 0) tr.enrageRecoil--;
      if (tr.enrageSteam > 0) {
        tr.enrageSteam--;
        if (tr.enrageSteam % 10 === 0) {
          const side = (tr.enrageSteam / 10) % 2 === 0 ? -1 : 1;
          spawnSpriteFx(fx, "fx_steam_burst", "boss", b.x + side * 62, 385 + b.yOffset, 165, {
            vx: side * 2.1,
            vy: 2.4,
            mirror: side < 0,
          });
        }
      }

      // Step fixed-60 Hz Sonny visual locomotion & transition controller (Boss)
      const towel =
        s.towel.phase === "open" || s.towel.phase === "late"
          ? "towel"
          : s.towel.phase === "holding"
            ? "hold"
            : null;
      const baseAction: SonnyAction =
        p.state === "hurt"
          ? "hurt"
          : p.state === "dodge"
            ? "dodge"
            : p.state === "light"
              ? "light"
              : p.state === "heavy"
                ? "heavy"
                : p.state === "throw"
                  ? "throw"
                  : towel ?? (p.state === "walk" ? "walk" : "idle");
      const resolvedAction = p.crouching ? "crouch" : !p.onGround && p.state === "jump" ? "jump" : baseAction;
      const dir: 1 | -1 =
        resolvedAction === "dodge" || (resolvedAction === "walk" && tr.landSquash === 0) ? p.moveDir : 1;
      stepLocomotionVisual(tr.loco, {
        playRef: s,
        view: "side",
        dir,
        action: resolvedAction,
        facingPending: p.moveDirPending !== null,
        speedPx: Math.abs(p.vx),
        stridePxPerTick: PB.speed,
        sf: p.sf,
        walkT: p.walkT,
        animTick: tr.animTick,
        vy: p.vy,
        landSquash: tr.landSquash,
      });
    }
  } else if (g.scene === "labyrinth" && g.play?.kind === "labyrinth") {
    const lab = g.play.state;
    const view: SonnyView = lab.facing === "left" || lab.facing === "right" ? "side" : lab.facing;
    const dir: 1 | -1 = lab.facing === "left" ? -1 : 1;
    stepLocomotionVisual(tr.loco, {
      playRef: lab,
      labyrinthRoomIndex: lab.roomIndex,
      view,
      dir,
      action: lab.moving ? "walk" : "idle",
      facingPending: lab.facingState.pending !== null,
      speedPx: Math.hypot(lab.vx, lab.vy),
      stridePxPerTick: P.speed,
      sf: 0,
      walkT: lab.walkT,
      animTick: tr.animTick,
    });
  }
}

export function stepFx(fx: Fx) {
  for (const p of fx.parts) {
    p.x += p.vx;
    p.y += p.vy;
    if (p.kind === "shard" || p.kind === "confetti") p.vy += 0.35;
    else {
      p.vx *= 0.9;
      p.vy *= 0.9;
    }
    p.rot += p.vr;
    p.life--;
  }
  fx.parts = fx.parts.filter((p) => p.life > 0);

  for (const sp of fx.sprites) {
    sp.x += sp.vx;
    sp.y += sp.vy;
    sp.vx *= 0.92;
    sp.vy *= 0.94;
    sp.tick++;
  }
  fx.sprites = fx.sprites.filter((sp) => sp.tick < sp.maxTicks);

  if (fx.shake > 0) {
    fx.shake *= 0.85;
    if (fx.shake < 0.3) {
      fx.shake = 0;
      fx.shakeX = 0;
      fx.shakeY = 0;
    } else {
      fx.shakeX = (rnd(fx) - 0.5) * fx.shake * 2;
      fx.shakeY = (rnd(fx) - 0.5) * fx.shake * 2;
    }
  } else {
    fx.shakeX = 0;
    fx.shakeY = 0;
  }
  if (fx.flash > 0) fx.flash--;
  if (fx.banner) {
    fx.banner.life--;
    if (fx.banner.life <= 0) fx.banner = null;
  }
}

export function clearFx(fx: Fx) {
  fx.parts = [];
  fx.sprites = [];
  fx.track = defaultTrackers();
  fx.banner = null;
  fx.shake = 0;
  fx.shakeX = 0;
  fx.shakeY = 0;
  fx.flash = 0;
}

function star(ctx: Ctx, x: number, y: number, r: number, rot: number, color: string) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = rot + (i * Math.PI) / 5;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  inked(
    ctx,
    (c) => {
      c.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts) c.lineTo(p[0], p[1]);
      c.closePath();
    },
    color,
    2,
  );
}

/**
 * Draw particles & pre-drawn raster FX clips of one space; `map` converts stored coords to screen.
 * When `overhaul` images are provided (Level 1 / overhauled scenes), raster FX replace procedural stars/rings/sparks!
 */
export function drawFx(
  ctx: Ctx,
  fx: Fx,
  space: FxSpace,
  map: (x: number, y: number) => [number, number],
  font: string,
  overhaul?: OverhaulImages,
) {
  const hasRasterFx = Boolean(overhaul?.["fx-shared"]);

  // 1. Pre-drawn hand-inked raster FX sprites (muzzle flashes, hit sparks, dash rings, parry bursts, death explosions, steam!)
  if (hasRasterFx) {
    for (const sp of fx.sprites) {
      if (sp.space !== space) continue;
      const [sx, sy] = map(sp.x, sp.y);
      const fade = sp.tick > sp.maxTicks - 4 ? Math.max(0.15, (sp.maxTicks - sp.tick) / 4) : 1;
      drawOverhaulClip(ctx, overhaul, sp.clipId, sp.tick, sx, sy, {
        height: sp.height,
        mirror: sp.mirror,
        rot: sp.rot,
        alpha: fade,
      });
    }
  }

  // 2. Comic callout words (and legacy vector particles ONLY when raster FX atlas isn't active)
  for (const p of fx.parts) {
    if (p.space !== space) continue;
    if (hasRasterFx && p.kind !== "word" && p.kind !== "confetti") continue;
    const [sx, sy] = map(p.x, p.y);
    const a = Math.min(1, p.life / 12);
    ctx.save();
    ctx.globalAlpha = a;
    if (p.kind === "star") star(ctx, sx, sy, p.size, p.rot, p.color);
    else if (p.kind === "ring") {
      const prog = 1 - p.life / p.max;
      const rad = p.size * (0.65 + prog * 2.1);
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(3, (1 - prog) * 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, (1 - prog) * 5);
      ctx.stroke();
    } else if (p.kind === "shard" || p.kind === "spark" || p.kind === "confetti")
      inked(ctx, (c) => blobPath(c, [[sx - p.size, sy], [sx, sy - p.size * 1.2], [sx + p.size * 0.8, sy + 1], [sx, sy + p.size * 0.5]], 0.1), p.color, 1.5);
    else if (p.kind === "word" && p.text) {
      const pop = 1 + Math.max(0, (p.life - p.max + 8) / 8) * 0.4;
      ctx.translate(sx, sy - 60);
      ctx.rotate(p.rot);
      ctx.scale(pop, pop);
      ctx.font = `${p.size}px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 8;
      ctx.strokeStyle = INK;
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
    }
    ctx.restore();
  }
}

export function drawBanner(
  ctx: Ctx,
  fx: Fx,
  font: string,
  w: number,
  h: number,
  overhaul?: OverhaulImages,
  reducedFlashing = false,
) {
  // Hand-lettered 1935 boss intro ("READY?" -> "LAST CALL!") & KO ("KNOCKOUT!") film title cards!
  if (overhaul?.["hud-cards"]) {
    const it = fx.track.bossIntroCardTick;
    if (it >= 0 && it < 44) {
      drawTitleCard(ctx, overhaul, "card_ready", it / 44, fx.track.animTick, reducedFlashing, w / 2, h * 0.36, 250);
      return;
    }
    if (it >= 44 && it < 86) {
      drawTitleCard(ctx, overhaul, "card_last_call", (it - 44) / 42, fx.track.animTick, reducedFlashing, w / 2, h * 0.36, 280);
      return;
    }
    const kt = fx.track.bossKoCardTick;
    if (kt >= 0 && kt < 72) {
      drawTitleCard(ctx, overhaul, "card_knockout", kt / 72, fx.track.animTick, reducedFlashing, w / 2, h * 0.30, 270);
    }
  }

  const b = fx.banner;
  if (!b) return;
  // Suppress redundant "FINISH NOW!" unconditionally (bossView draws the dedicated FINISH HIM! prompt!)
  // and suppress "FIGHT!" when raster "READY?"/"LAST CALL!" card is active.
  if (b.text === "FINISH NOW!") return;
  if (overhaul?.["hud-cards"] && b.text === "FIGHT!") return;

  const t = 1 - b.life / b.max;
  const pop = t < 0.12 ? 0.6 + (t / 0.12) * 0.5 : t > 0.85 ? 1.1 - ((t - 0.85) / 0.15) * 0.6 : 1.1 - Math.min(0.1, (t - 0.12) * 0.4);
  ctx.save();
  ctx.translate(w / 2, h * 0.36);
  ctx.scale(pop, pop);
  ctx.rotate(-0.04);
  ctx.font = `110px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 16;
  ctx.strokeStyle = INK;
  ctx.strokeText(b.text, 0, 0);
  ctx.fillStyle = "#f2c14e";
  ctx.fillText(b.text, 0, 0);
  if (b.sub) {
    ctx.font = `44px ${font}`;
    ctx.lineWidth = 8;
    ctx.strokeText(b.sub, 0, 78);
    ctx.fillStyle = "#f3e6c8";
    ctx.fillText(b.sub, 0, 78);
  }
  ctx.restore();
  void line;
}
