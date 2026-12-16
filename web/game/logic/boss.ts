/**
 * Boss mode: true side view (GDD §4.1 "Fighting Game Perspective", §4.4).
 * Generic over BossDef across all 8 bosses, supporting pattern registry & multi-form enrage.
 * World: x along the stage, y = height above the floor (up is positive).
 */
import { emit, type GameEvent } from "../core/events";
import { BTN, has, type InputFrame } from "../core/input";
import { approach, clamp } from "../core/math";
import {
  bossAttackDamage,
  HURT_IFRAMES,
  LAUNCHER,
  PLAYER_BOSS as PB,
  PLAYER_ROOM as P,
  RETURN_MULT,
  TOWEL,
} from "../data/difficulty";
import { PROJECTILES } from "../data/projectiles";
import type { BossDef, BossId, PatternId, ProjKind } from "../data/types";
import { FACING_DEBOUNCE_TICKS, FACING_MIN_DWELL_TICKS } from "./facing";
import { createMatcher, stepMatcher, type SeqMatcher } from "./fatality";
import { createHealth, damage, isDead, type Health } from "./health";
import { activeSequence, computeRainTargets, STAGE_MIN_X, STAGE_W, stepActivePattern, telegraphFrames } from "./patterns";
import { addLauncherCharge, canFireLauncher, type LauncherState } from "./launcher";
import { addFlat, addHit, breakCombo, type ScoreState } from "./score";
import { clearHeld, createTowel, resolveCatch, stepTowel, tryCatch, type TowelState } from "./towel";

export { STAGE_MIN_X, STAGE_W };

export type BossPlayerState = "idle" | "walk" | "jump" | "crouch" | "light" | "heavy" | "dodge" | "hurt" | "throw";

export const BOSS_LOCO_GRACE_TICKS = 3;

export interface BossPlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facing: 1 | -1;
  /** Intentional locomotion facing for side visuals (separate from combat facing=1 for crouch block) */
  moveDir: 1 | -1;
  moveDirPending: (1 | -1) | null;
  moveDirPendingTicks: number;
  moveDirDwell: number;
  locoGrace: number;
  state: BossPlayerState;
  sf: number;
  invuln: number;
  dodgeCool: number;
  hitDone: boolean;
  crouching: boolean;
  hp: Health;
  walkT: number;
}

export type BossPose = "crossed" | "juggle" | "lean" | "hurt" | "dazed";

export interface BossActor {
  x: number;
  /** Vertical elevation during aerial patterns (swoop); 0 on the floor */
  yOffset: number;
  dir: 1 | -1;
  hp: Health;
  form: number;
  pattern: PatternId;
  seqIndex: number;
  phase: "telegraph" | "active" | "recover" | "transform";
  pf: number;
  subPhase: number;
  spawned: number;
  pose: BossPose;
  flash: number;
  enraged: boolean;
  shake: number;
  /** ground warning x positions for active `rain` telegraph */
  rainTargets: number[];
  /** Harry's ceiling pendulum hook */
  hookActive: boolean;
  hookX: number;
  hookY: number;
}

export interface BossProj {
  id: number;
  kind: ProjKind;
  owner: "boss" | "player";
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  r: number;
  dmg: number;
  catchable: boolean;
  grace: number;
  life: number;
  spin: number;
  inside?: number;
  waveBaseY?: number;
  waveAmp?: number;
  waveFreq?: number;
  waveAge?: number;
}

export interface BossState {
  bossId: BossId;
  frame: number;
  phase: "intro" | "fight" | "finish" | "done";
  phaseFrames: number;
  player: BossPlayer;
  towel: TowelState;
  boss: BossActor;
  projectiles: BossProj[];
  hitstop: number;
  matcher: SeqMatcher | null;
  /** Locked boss side captured when entering the finish phase (prevents direction flip mid-sequence). */
  finishBossOnRight?: boolean;
  result: "fatal" | "lesser" | null;
  dead: boolean;
  nextId: number;
  catches: number;
  perfects: number;
}

export interface BossCtx {
  def: BossDef;
  rng: { rng: number };
  score: ScoreState;
  events: GameEvent[];
  launcher?: LauncherState;
}

export const INTRO_FRAMES = 80;
export const TRANSFORM_FRAMES = 75;

/** True when the boss stands on Sonny's right (locked on entering `finish` so arrows never invert mid-sequence). */
export function isBossOnRight(s: BossState): boolean {
  return s.finishBossOnRight ?? s.matcher?.bossOnRight ?? s.boss.x >= s.player.x;
}

/** Sonny's boss-mode health pool: exact parity with the boss's max HP. */
export function createBossHealth(def: BossDef): Health {
  return createHealth(1, def.hp);
}

/**
 * Create a boss encounter state. Sonny defaults to full boss-mode parity HP (`def.hp / def.hp`).
 * Any explicit `hp` override (tests only) must use the `0..def.hp` scale.
 */
export function createBoss(def: BossDef, hp?: Health): BossState {
  const seq = activeSequence(def, 0);
  return {
    bossId: def.id,
    frame: 0,
    phase: "intro",
    phaseFrames: 0,
    player: {
      x: 420,
      y: 0,
      vx: 0,
      vy: 0,
      onGround: true,
      facing: 1,
      moveDir: 1,
      moveDirPending: null,
      moveDirPendingTicks: 0,
      moveDirDwell: FACING_MIN_DWELL_TICKS,
      locoGrace: 0,
      state: "idle",
      sf: 0,
      invuln: 0,
      dodgeCool: 0,
      hitDone: false,
      crouching: false,
      hp: hp ?? createBossHealth(def),
      walkT: 0,
    },
    towel: createTowel(),
    boss: {
      x: def.startX,
      yOffset: 0,
      dir: -1,
      hp: createHealth(1, def.hp),
      form: 0,
      pattern: seq[0],
      seqIndex: 0,
      phase: "telegraph",
      pf: 0,
      subPhase: 0,
      spawned: 0,
      pose: "crossed",
      flash: 0,
      enraged: false,
      shake: 0,
      rainTargets: [],
      hookActive: false,
      hookX: 1320,
      hookY: 420,
    },
    projectiles: [],
    hitstop: 0,
    matcher: null,
    result: null,
    dead: false,
    nextId: 1,
    catches: 0,
    perfects: 0,
  };
}

/** Player hurtbox (x-centre, bottom, top). */
export function playerBox(p: BossPlayer) {
  const h = p.crouching ? PB.crouchHeight : PB.height;
  return { x0: p.x - PB.width / 2, x1: p.x + PB.width / 2, y0: p.y, y1: p.y + h };
}

/** Boss hurtbox (receives player melee/projectiles). */
export function bossBox(def: BossDef, b: BossActor) {
  return {
    x0: b.x - def.hurtbox.w / 2,
    x1: b.x + def.hurtbox.w / 2,
    y0: b.yOffset,
    y1: b.yOffset + def.hurtbox.h,
  };
}

/** Active attack hitbox during `charge` (low lunge <= 96px) or `swoop` (elevated >= 152px). */
export function bossAttackBox(def: BossDef, b: BossActor) {
  if (b.phase !== "active") return null;
  if (b.pattern === "charge" && b.subPhase === 0 && def.patterns.charge) {
    const c = def.patterns.charge;
    return { x0: b.x - c.hitW / 2, x1: b.x + c.hitW / 2, y0: 0, y1: c.hitH, dmg: bossAttackDamage(c.dmg, def.hp) };
  }
  if (b.pattern === "swoop" && b.subPhase === 0 && def.patterns.swoop) {
    const sw = def.patterns.swoop;
    return {
      x0: b.x - 95,
      x1: b.x + 95,
      y0: Math.max(sw.y0, b.yOffset),
      y1: Math.max(sw.y1, b.yOffset + 160),
      dmg: bossAttackDamage(sw.dmg, def.hp),
    };
  }
  return null;
}

function boxesOverlap(
  a: { x0: number; x1: number; y0: number; y1: number },
  b: { x0: number; x1: number; y0: number; y1: number },
) {
  return a.x1 > b.x0 && a.x0 < b.x1 && a.y1 > b.y0 && a.y0 < b.y1;
}

function iframes(p: BossPlayer) {
  return p.invuln > 0 || (p.state === "dodge" && p.sf >= P.dodgeIframes[0] && p.sf <= P.dodgeIframes[1]);
}

/** Apply already-scaled boss-mode damage to Sonny (respects 1/3 crouch blockFactor). */
function hurtPlayer(ctx: BossCtx, s: BossState, amount: number, blockable: boolean) {
  const p = s.player;
  if (iframes(p)) return false;
  const blocking = blockable && p.crouching && p.onGround && p.facing === 1;
  const dmg = blocking ? Math.max(1, Math.round(amount * PB.blockFactor)) : amount;
  damage(p.hp, dmg);
  p.invuln = blocking ? 24 : HURT_IFRAMES;
  if (!blocking) {
    p.state = "hurt";
    p.sf = 0;
    p.locoGrace = 0;
    p.vx = -7;
    if (s.towel.phase === "holding") clearHeld(s.towel);
    s.towel.phase = "idle";
    breakCombo(ctx.score);
  }
  s.hitstop = 4;
  emit(ctx, { t: "hurt", x: p.x, y: p.y + 100 });
  if (isDead(p.hp)) s.dead = true;
  return true;
}

function hitBoss(ctx: BossCtx, s: BossState, amount: number, power: number, x: number, y: number) {
  const b = s.boss;
  if (b.phase === "transform") return;
  const threshold = Math.ceil(b.hp.max * ctx.def.enrageAt);
  const hasFormSwap = !!ctx.def.forms && b.form === 0;
  // Clamp HP at the form-swap threshold so no single combined hit skips Kewpie's Form 2!
  if (hasFormSwap && !b.enraged && b.hp.hp - amount <= threshold) {
    b.hp.hp = threshold;
  } else {
    damage(b.hp, amount);
  }
  b.flash = 8;
  b.shake = 6 + power * 4;
  addHit(ctx.score, 80 + power * 60);
  s.hitstop = Math.max(s.hitstop, 3 + power * 2);
  emit(ctx, { t: "bossHit", x, y, power });

  if (!b.enraged && b.hp.hp <= threshold) {
    b.enraged = true;
    emit(ctx, { t: "announce", text: ctx.def.enrageText, sub: ctx.def.enrageSub });
    if (hasFormSwap) {
      b.form = 1;
      b.seqIndex = 0;
      b.phase = "transform";
      b.pf = 0;
      b.subPhase = 0;
      b.yOffset = 0;
      b.hookActive = false;
      b.rainTargets = [];
      for (const pr of s.projectiles) {
        if (pr.owner === "boss") pr.life = 0;
      }
      s.projectiles = s.projectiles.filter((pr) => pr.owner === "player");
      emit(ctx, { t: "transform", name: ctx.def.name });
      return;
    }
  }
  if (isDead(b.hp)) {
    const bossOnRight = b.x >= s.player.x;
    s.phase = "finish";
    s.phaseFrames = 0;
    s.finishBossOnRight = bossOnRight;
    s.projectiles = [];
    b.yOffset = 0;
    b.hookActive = false;
    b.rainTargets = [];
    b.pose = "dazed";
    // Stop Sonny's slide/dodge momentum immediately so he never slides past the boss mid-sequence
    s.player.vx = 0;
    if (s.player.state === "dodge" || s.player.state === "hurt") {
      s.player.state = s.player.onGround ? "idle" : "jump";
      s.player.sf = 0;
    }
    s.matcher = createMatcher(ctx.def.finisher, ctx.def.finisherWindow, bossOnRight);
    emit(ctx, { t: "announce", text: "FINISH NOW!" });
  }
}

function startPattern(ctx: BossCtx, s: BossState, seqIndex: number) {
  const b = s.boss;
  const seq = activeSequence(ctx.def, b.form);
  b.seqIndex = seqIndex % seq.length;
  b.pattern = seq[b.seqIndex];
  b.phase = "telegraph";
  b.pf = 0;
  b.subPhase = 0;
  b.spawned = 0;
  b.hookActive = false;
  b.rainTargets = [];
  if (b.pattern === "rain" && ctx.def.patterns.rain) {
    const count = b.enraged ? ctx.def.patterns.rain.enrageCount : ctx.def.patterns.rain.count;
    b.rainTargets = computeRainTargets(ctx, s, count);
  }
  const tel = telegraphFrames(ctx.def, b.pattern, b.enraged);
  if (tel > 0) emit(ctx, { t: "telegraph", kind: b.pattern });
}

function stepBossActor(ctx: BossCtx, s: BossState) {
  const def = ctx.def;
  const b = s.boss;
  const p = s.player;
  b.pf++;
  if (b.flash > 0) b.flash--;
  if (b.shake > 0) b.shake--;

  if (b.phase === "transform") {
    b.pose = "juggle";
    b.x = approach(b.x, def.startX, 6);
    b.shake = 4;
    if (b.pf >= TRANSFORM_FRAMES) startPattern(ctx, s, 0);
    return;
  }

  const tel = telegraphFrames(def, b.pattern, b.enraged);
  if (b.phase === "telegraph") {
    b.pose = b.pattern === "taunt" ? "crossed" : b.pattern === "slide" || b.pattern === "fan" || b.pattern === "hook" ? "lean" : "juggle";
    if (b.pf >= tel) {
      b.phase = "active";
      b.pf = 0;
    }
    return;
  }
  if (b.phase === "recover") {
    b.pose = "crossed";
    b.yOffset = approach(b.yOffset, 0, 12);
    const target = clamp(p.x + 760, def.minX, def.maxX);
    b.x = approach(b.x, target, 2.2);
    if (b.pf >= def.recover) startPattern(ctx, s, b.seqIndex + 1);
    return;
  }
  stepActivePattern(ctx, s);
}

function stepBossMoveDir(p: BossPlayer, mx: -1 | 0 | 1, fighting: boolean, immediate = false) {
  p.moveDirDwell = Math.min(999, p.moveDirDwell + 1);
  if (!fighting || mx === 0) {
    p.moveDirPending = null;
    p.moveDirPendingTicks = 0;
    return;
  }
  const desired: 1 | -1 = mx < 0 ? -1 : 1;
  if (desired === p.moveDir) {
    p.moveDirPending = null;
    p.moveDirPendingTicks = 0;
    return;
  }
  if (immediate) {
    p.moveDir = desired;
    p.moveDirPending = null;
    p.moveDirPendingTicks = 0;
    p.moveDirDwell = 0;
    return;
  }
  if (p.moveDirPending === desired) {
    p.moveDirPendingTicks++;
  } else {
    p.moveDirPending = desired;
    p.moveDirPendingTicks = 1;
  }
  if (p.moveDirPendingTicks >= FACING_DEBOUNCE_TICKS && p.moveDirDwell >= FACING_MIN_DWELL_TICKS) {
    p.moveDir = desired;
    p.moveDirPending = null;
    p.moveDirPendingTicks = 0;
    p.moveDirDwell = 0;
  }
}

function stepPlayer(ctx: BossCtx, s: BossState, input: InputFrame) {
  const def = ctx.def;
  const p = s.player;
  p.sf++;
  if (p.invuln > 0) p.invuln--;
  if (p.dodgeCool > 0) p.dodgeCool--;
  if (ctx.launcher && ctx.launcher.cooldown > 0) ctx.launcher.cooldown--;
  const fighting = s.phase === "fight";

  const throwNow = stepTowel(
    s.towel,
    has(input.held, BTN.TOWEL) && fighting,
    has(input.pressed, BTN.TOWEL) && fighting && p.state !== "hurt",
  );
  if (throwNow && s.towel.heldKind) {
    const q = s.towel.heldQuality ?? "good";
    const kind = s.towel.heldKind as ProjKind;
    // Always use PROJECTILES[kind].returnBase (never towel.heldDamage, which stores scaled boss projectile damage).
    const base = PROJECTILES[kind]?.returnBase ?? 4;
    s.projectiles.push({
      id: s.nextId++,
      kind,
      owner: "player",
      x: p.x + 50,
      y: p.crouching ? 70 : 120 + p.y,
      vx: TOWEL.throwSpeed + 2,
      vy: 0,
      gravity: 0,
      r: 22,
      dmg: base * RETURN_MULT[q],
      catchable: false,
      grace: -1,
      life: 140,
      spin: 0,
    });
    clearHeld(s.towel);
    p.state = "throw";
    p.sf = 0;
    p.locoGrace = 0;
    emit(ctx, { t: "throw", x: p.x, y: p.y + 120 });
  }

  const busy = p.state === "light" || p.state === "heavy" || p.state === "dodge" || p.state === "hurt";
  const mx = input.mx > 0.3 ? 1 : input.mx < -0.3 ? -1 : 0;
  // Angular-sector crouch: prevents diagonal walk drift from triggering unwanted crouches!
  const analogDown = input.my > 0.6 && Math.abs(input.my) > 1.3 * Math.abs(input.mx);
  const wantsCrouch = fighting && (has(input.held, BTN.DOWN) || analogDown);
  p.crouching = wantsCrouch && p.onGround && !busy;

  if (!busy && fighting) {
    if (has(input.pressed, BTN.SPECIAL) && canFireLauncher(ctx.launcher)) {
      ctx.launcher.shots--;
      ctx.launcher.cooldown = LAUNCHER.cooldown;
      s.projectiles.push({
        id: s.nextId++,
        kind: "bowling",
        owner: "player",
        x: p.x + 56,
        y: p.crouching ? 80 : 130 + p.y,
        vx: LAUNCHER.speed,
        vy: 0,
        gravity: 0,
        r: 26,
        dmg: LAUNCHER.bossDamage,
        catchable: false,
        grace: -1,
        life: 140,
        spin: 0,
      });
      p.state = "throw";
      p.sf = 0;
      p.locoGrace = 0;
      emit(ctx, { t: "launcher", x: p.x, y: p.y + 120 });
    } else if (has(input.pressed, BTN.DODGE) && p.dodgeCool === 0) {
      p.state = "dodge";
      p.sf = 0;
      p.locoGrace = 0;
      p.dodgeCool = P.dodgeCooldown;
      const dDir: 1 | -1 = mx !== 0 ? (mx < 0 ? -1 : 1) : -1;
      p.moveDir = dDir;
      p.moveDirPending = null;
      p.moveDirPendingTicks = 0;
      p.moveDirDwell = 0;
      p.vx = dDir * P.dodgeSpeed;
      emit(ctx, { t: "dodge" });
    } else if ((has(input.pressed, BTN.UP) || has(input.pressed, BTN.JUMP)) && p.onGround) {
      p.vy = PB.jumpV;
      p.onGround = false;
      p.state = "jump";
      p.sf = 0;
      p.locoGrace = 0;
    } else if (has(input.pressed, BTN.LIGHT) && s.towel.phase !== "holding") {
      p.state = "light";
      p.sf = 0;
      p.locoGrace = 0;
      p.hitDone = false;
      emit(ctx, { t: "swing", heavy: false });
    } else if (has(input.pressed, BTN.HEAVY) && s.towel.phase !== "holding") {
      p.state = "heavy";
      p.sf = 0;
      p.locoGrace = 0;
      p.hitDone = false;
      emit(ctx, { t: "swing", heavy: true });
    }
  }

  const moveIntent = fighting && mx !== 0 && !wantsCrouch && p.onGround;
  let grace = false;
  if (p.onGround && (p.state === "idle" || p.state === "walk") && fighting && !wantsCrouch) {
    if (moveIntent) {
      p.locoGrace = BOSS_LOCO_GRACE_TICKS;
    } else if (p.locoGrace > 0) {
      grace = true;
      p.locoGrace--;
    }
  } else {
    p.locoGrace = 0;
  }

  const resolveBossGround = (wasWalking: boolean): "crouch" | "walk" | "idle" => {
    if (wantsCrouch) {
      p.crouching = true;
      p.locoGrace = 0;
      return "crouch";
    }
    const moving = moveIntent || (wasWalking && grace) || Math.abs(p.vx) > (wasWalking ? 0.35 : 0.65);
    return moving ? "walk" : "idle";
  };
  let exitedAction = false;
  if (p.state === "dodge") {
    if (!fighting) p.vx = approach(p.vx, 0, 1.6);
    if (p.sf >= P.dodgeFrames) {
      p.state = p.onGround ? resolveBossGround(true) : "jump";
      exitedAction = true;
    }
  } else if (p.state === "hurt") {
    p.vx = fighting ? p.vx * 0.85 : approach(p.vx, 0, 1.6);
    if (p.sf >= 16) {
      p.state = p.onGround ? resolveBossGround(false) : "jump";
      exitedAction = true;
    }
  } else {
    const slow = p.state === "light" ? 0.3 : p.state === "heavy" ? 0.1 : p.crouching ? 0 : 1;
    p.vx = approach(p.vx, fighting ? mx * PB.speed * slow : 0, 1.6);
    if (p.state === "light" && p.sf >= P.lightFrames) {
      p.state = p.onGround ? resolveBossGround(false) : "jump";
      exitedAction = true;
    }
    if (p.state === "heavy" && p.sf >= P.heavyFrames) {
      p.state = p.onGround ? resolveBossGround(false) : "jump";
      exitedAction = true;
    }
    if (p.state === "throw" && p.sf >= 12) {
      p.state = p.onGround ? resolveBossGround(false) : "jump";
      exitedAction = true;
    }
    if (p.onGround && (p.state === "idle" || p.state === "walk" || p.state === "jump" || p.state === "crouch")) {
      if (exitedAction && moveIntent) p.locoGrace = BOSS_LOCO_GRACE_TICKS;
      p.state = p.crouching ? "crouch" : resolveBossGround(p.state === "walk");
    }
  }
  p.x += p.vx;
  if (p.state === "walk" && p.onGround) p.walkT += Math.min(PB.speed, Math.abs(p.vx));
  if (!p.onGround) {
    p.vy -= PB.gravity;
    p.y += p.vy;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.onGround = true;
      if (p.state === "jump") {
        p.state = resolveBossGround(false);
        exitedAction = true;
      }
    }
  }
  if (p.state === "walk" || p.state === "idle") {
    stepBossMoveDir(p, mx, fighting, exitedAction);
    if (p.state === "idle" && !moveIntent) {
      p.moveDir = 1;
    }
  } else if (!fighting) {
    p.moveDirPending = null;
    p.moveDirPendingTicks = 0;
  }

  // Boss body collision:
  // During active `charge`/`swoop` or non-fighting phases (`finish`), skip the 1D playerWall so
  // Sonny cleanly jumps/crouches and NEVER teleports across a left-side boss during `finish`!
  const bypassWall =
    !fighting || (s.boss.phase === "active" && (s.boss.pattern === "charge" || s.boss.pattern === "swoop"));
  if (bypassWall) {
    const atk = bossAttackBox(def, s.boss);
    if (fighting && atk && boxesOverlap(playerBox(p), atk)) {
      hurtPlayer(ctx, s, atk.dmg, false);
    }
  } else {
    const wall = s.boss.x - def.hurtbox.w / 2 - PB.width / 2 - 10;
    if (p.x > wall) {
      p.x = wall;
      if (fighting && s.boss.phase !== "telegraph" && s.boss.phase !== "transform" && p.state !== "dodge") {
        hurtPlayer(ctx, s, bossAttackDamage(def.contactDmg, def.hp), false);
      }
      p.vx = Math.min(p.vx, -4);
    }
  }

  // Harry's swinging ceiling hook hitbox (y >= 152 -> crouchable!)
  if (fighting && s.boss.hookActive && def.patterns.hook) {
    const hb = { x0: s.boss.hookX - 38, x1: s.boss.hookX + 38, y0: s.boss.hookY - 18, y1: s.boss.hookY + 50 };
    if (boxesOverlap(playerBox(p), hb)) {
      hurtPlayer(ctx, s, bossAttackDamage(def.patterns.hook.dmg, def.hp), true);
    }
  }

  p.x = clamp(p.x, STAGE_MIN_X, STAGE_W - 90);
  p.facing = 1;

  // melee
  if ((p.state === "light" || p.state === "heavy") && !p.hitDone && fighting && s.boss.phase !== "transform") {
    const heavy = p.state === "heavy";
    const [a, b] = heavy ? P.heavyActive : P.lightActive;
    const range = heavy ? P.heavyRange : P.lightRange;
    if (p.sf >= a && p.sf <= b && p.x + PB.width / 2 + range >= s.boss.x - def.hurtbox.w / 2) {
      p.hitDone = true;
      const vulnerable = s.boss.pattern === "taunt" && s.boss.phase === "active";
      const dmg = vulnerable ? (heavy ? def.meleeTaunt.heavy : def.meleeTaunt.light) : def.meleeChip;
      // Only taunt-window hits charge the Ball Launcher (NEVER off-window meleeChip!)
      if (vulnerable) addLauncherCharge(ctx, LAUNCHER.chargeBossTauntHit);
      hitBoss(ctx, s, dmg, vulnerable && heavy ? 1 : 0, s.boss.x - def.hurtbox.w / 2, 200 + p.y);
    }
  }
}

function stepProjectiles(ctx: BossCtx, s: BossState) {
  const def = ctx.def;
  const p = s.player;
  for (const pr of s.projectiles) {
    if (pr.life <= 0) continue;
    pr.spin += pr.kind === "shaker" || pr.kind === "record" ? 0.4 : 0.25;
    if (pr.owner === "boss") {
      const box = playerBox(p);
      const cx = p.x;
      const cy = p.y + (box.y1 - box.y0) / 2;
      const near = Math.hypot(pr.x - cx, pr.y - cy) < TOWEL.radius + 30;
      if (pr.grace >= 0) {
        if (s.towel.phase === "open") {
          const q = tryCatch(s.towel, pr.kind, pr.dmg, true);
          if (q) {
            onCatch(ctx, s, pr, q);
            continue;
          }
        }
        if (pr.grace === 0) {
          pr.life = 0;
          hurtPlayer(ctx, s, pr.dmg, true);
          emit(ctx, { t: "shatter", x: pr.x, y: pr.y });
          continue;
        }
        pr.grace--;
        continue;
      }
      const q = resolveCatch(s.towel, pr, near);
      if (q) {
        onCatch(ctx, s, pr, q);
        continue;
      }
      const overlap =
        pr.x + pr.r > box.x0 && pr.x - pr.r < box.x1 && pr.y + pr.r > box.y0 && pr.y - pr.r < box.y1;
      if (overlap && !iframes(p)) {
        if (pr.catchable && s.towel.phase !== "holding") {
          pr.grace = TOWEL.grace;
        } else {
          pr.life = 0;
          hurtPlayer(ctx, s, pr.dmg, true);
          if (PROJECTILES[pr.kind].shatters) emit(ctx, { t: "shatter", x: pr.x, y: pr.y });
        }
        continue;
      }
    } else {
      const bb = bossBox(def, s.boss);
      if (pr.x + pr.r > bb.x0 && pr.x - pr.r < bb.x1 && pr.y + pr.r > bb.y0 && pr.y - pr.r < bb.y1 && s.phase === "fight") {
        pr.life = 0;
        hitBoss(ctx, s, pr.dmg, 1, pr.x, pr.y);
        emit(ctx, { t: "shatter", x: pr.x, y: pr.y });
        continue;
      }
    }
    pr.x += pr.vx;
    if (pr.waveAmp && pr.waveBaseY !== undefined && pr.waveFreq) {
      pr.waveAge = (pr.waveAge ?? 0) + 1;
      pr.y = pr.waveBaseY + Math.sin(pr.waveAge * pr.waveFreq) * pr.waveAmp;
    } else {
      pr.vy -= pr.gravity;
      pr.y += pr.vy;
    }
    pr.life--;
    // Remove ground-impacting projectiles even when gravity === 0 (e.g. `rain`)!
    if (pr.y <= 0 && (pr.gravity > 0 || pr.vy < 0)) {
      pr.life = 0;
      if (PROJECTILES[pr.kind].shatters) emit(ctx, { t: "shatter", x: pr.x, y: 0 });
    }
    if (pr.x < 0 || pr.x > STAGE_W) pr.life = 0;
  }
  s.projectiles = s.projectiles.filter((pr) => pr.life > 0);
}

function onCatch(ctx: BossCtx, s: BossState, pr: BossProj, q: "perfect" | "good") {
  pr.life = 0;
  s.catches++;
  if (q === "perfect") {
    s.perfects++;
    s.hitstop = TOWEL.hitstopPerfect;
    addFlat(ctx.score, 250);
    addLauncherCharge(ctx, LAUNCHER.chargePerfectCatch);
  } else {
    addFlat(ctx.score, 100);
    addLauncherCharge(ctx, LAUNCHER.chargeGoodCatch);
  }
  emit(ctx, { t: "catch", q, x: s.player.x, y: s.player.y + 110 });
}

export function stepBoss(ctx: BossCtx, s: BossState, input: InputFrame) {
  s.frame++;
  s.phaseFrames++;
  if (s.phase === "done") return;
  if (s.phase === "intro") {
    if (s.phaseFrames === 1) emit(ctx, { t: "announce", text: "FIGHT!" });
    stepPlayer(ctx, s, input);
    if (s.phaseFrames >= INTRO_FRAMES) {
      s.phase = "fight";
      s.phaseFrames = 0;
      if (s.boss.pattern === "rain" && ctx.def.patterns.rain) {
        s.boss.rainTargets = computeRainTargets(ctx, s, ctx.def.patterns.rain.count);
      }
      emit(ctx, { t: "telegraph", kind: s.boss.pattern });
    }
    return;
  }
  if (s.phase === "finish") {
    stepPlayer(ctx, s, input);
    const bossOnRight = isBossOnRight(s);
    const prevIdx = s.matcher?.index ?? 0;
    const r = s.matcher ? stepMatcher(s.matcher, input.pressed, bossOnRight, input.pressEvents) : "timeout";
    if (s.matcher && s.matcher.index > prevIdx && r !== "success") {
      emit(ctx, { t: "finisherStep", index: s.matcher.index, total: s.matcher.steps.length });
    }
    if (r) {
      s.result = r === "success" ? "fatal" : "lesser";
      s.phase = "done";
      emit(ctx, { t: "finisher", fatal: r === "success" });
    }
    return;
  }
  if (s.hitstop > 0) {
    s.hitstop--;
    return;
  }
  stepPlayer(ctx, s, input);
  stepBossActor(ctx, s);
  stepProjectiles(ctx, s);
}
