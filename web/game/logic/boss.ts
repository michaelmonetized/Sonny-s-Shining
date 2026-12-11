/**
 * Boss mode: true side view (GDD §4.1 "Fighting Game Perspective", §4.4).
 * Generic over BossDef; Bertie's patterns are the first registered set.
 * World: x along the stage, y = height above the floor (up is positive).
 */
import { emit, type GameEvent } from "../core/events";
import { BTN, has, type InputFrame } from "../core/input";
import { approach, clamp } from "../core/math";
import { randRange } from "../core/rng";
import { HURT_IFRAMES, PLAYER_BOSS as PB, PLAYER_ROOM as P, RETURN_MULT, TOWEL } from "../data/difficulty";
import type { BossDef, PatternId } from "../data/bosses/bertie";
import { createMatcher, stepMatcher, type SeqMatcher } from "./fatality";
import { createHealth, damage, isDead, type Health } from "./health";
import { addFlat, addHit, breakCombo, type ScoreState } from "./score";
import { clearHeld, createTowel, stepTowel, tryCatch, type TowelState } from "./towel";

export const STAGE_W = 1920;
export const STAGE_MIN_X = 90;

export type BossPlayerState = "idle" | "walk" | "jump" | "crouch" | "light" | "heavy" | "dodge" | "hurt" | "throw";

export interface BossPlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facing: 1 | -1;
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
  hp: Health;
  pattern: PatternId;
  seqIndex: number;
  phase: "telegraph" | "active" | "recover";
  pf: number;
  spawned: number;
  pose: BossPose;
  flash: number;
  enraged: boolean;
  shake: number;
}

export interface BossProj {
  id: number;
  kind: "bottle" | "shaker" | "glass" | "gold";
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
}

export interface BossState {
  bossId: string;
  frame: number;
  phase: "intro" | "fight" | "finish" | "done";
  phaseFrames: number;
  player: BossPlayer;
  towel: TowelState;
  boss: BossActor;
  projectiles: BossProj[];
  hitstop: number;
  matcher: SeqMatcher | null;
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
}

export function createBoss(def: BossDef, hp?: Health): BossState {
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
      state: "idle",
      sf: 0,
      invuln: 0,
      dodgeCool: 0,
      hitDone: false,
      crouching: false,
      hp: hp ?? createHealth(),
      walkT: 0,
    },
    towel: createTowel(),
    boss: {
      x: def.startX,
      hp: createHealth(1, def.hp),
      pattern: def.sequence[0],
      seqIndex: 0,
      phase: "telegraph",
      pf: 0,
      spawned: 0,
      pose: "crossed",
      flash: 0,
      enraged: false,
      shake: 0,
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

export const INTRO_FRAMES = 80;

/** Player hurtbox (x-centre, bottom, top). */
export function playerBox(p: BossPlayer) {
  const h = p.crouching ? PB.crouchHeight : PB.height;
  return { x0: p.x - PB.width / 2, x1: p.x + PB.width / 2, y0: p.y, y1: p.y + h };
}

export function bossBox(def: BossDef, b: BossActor) {
  return { x0: b.x - def.hurtbox.w / 2, x1: b.x + def.hurtbox.w / 2, y0: 0, y1: def.hurtbox.h };
}

function iframes(p: BossPlayer) {
  return p.invuln > 0 || (p.state === "dodge" && p.sf >= P.dodgeIframes[0] && p.sf <= P.dodgeIframes[1]);
}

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
  damage(b.hp, amount);
  b.flash = 8;
  b.shake = 6 + power * 4;
  addHit(ctx.score, 80 + power * 60);
  s.hitstop = Math.max(s.hitstop, 3 + power * 2);
  emit(ctx, { t: "bossHit", x, y, power });
  if (!b.enraged && b.hp.hp <= b.hp.max * ctx.def.enrageAt) {
    b.enraged = true;
    emit(ctx, { t: "announce", text: "BERTIE'S STEAMED!", sub: "faster rhythm" });
  }
  if (isDead(b.hp)) {
    s.phase = "finish";
    s.phaseFrames = 0;
    s.projectiles = [];
    b.pose = "dazed";
    s.matcher = createMatcher(ctx.def.finisher, ctx.def.finisherWindow);
    emit(ctx, { t: "announce", text: "FINISH HIM!" });
  }
}

function nextPattern(ctx: BossCtx, s: BossState) {
  const b = s.boss;
  b.seqIndex = (b.seqIndex + 1) % ctx.def.sequence.length;
  b.pattern = ctx.def.sequence[b.seqIndex];
  b.phase = "telegraph";
  b.pf = 0;
  b.spawned = 0;
  const tel = ctx.def.telegraph[b.pattern];
  if (tel > 0) emit(ctx, { t: "telegraph", kind: b.pattern });
}

function spawn(s: BossState, p: Omit<BossProj, "id" | "grace" | "spin">) {
  s.projectiles.push({ ...p, id: s.nextId++, grace: -1, spin: 0 });
}

function stepBossActor(ctx: BossCtx, s: BossState) {
  const def = ctx.def;
  const b = s.boss;
  const p = s.player;
  b.pf++;
  if (b.flash > 0) b.flash--;
  if (b.shake > 0) b.shake--;
  const beat = b.enraged ? def.enrageBeat : def.beat;
  const tel = Math.round(def.telegraph[b.pattern] * (b.enraged ? 0.8 : 1));
  if (b.phase === "telegraph") {
    b.pose = b.pattern === "juggle" ? "juggle" : b.pattern === "taunt" ? "crossed" : "lean";
    if (b.pf >= tel) {
      b.phase = "active";
      b.pf = 0;
    }
    return;
  }
  if (b.phase === "recover") {
    b.pose = "crossed";
    // drift toward a spacing target between patterns
    const target = clamp(p.x + 760, def.minX, def.maxX);
    b.x = approach(b.x, target, 2.2);
    if (b.pf >= def.recover) nextPattern(ctx, s);
    return;
  }
  const dir = -1; // Bertie throws toward the player on his left
  switch (b.pattern) {
    case "juggle": {
      b.pose = "juggle";
      const count = b.enraged ? def.enrageVolley : def.volley;
      if (b.spawned < count && b.pf % beat === 1) {
        const T = def.bottleFlight;
        const g = 0.6;
        const x0 = b.x - 90;
        const y0 = 400;
        const tx = clamp(p.x + randRange(ctx.rng, -60, 60), STAGE_MIN_X + 40, b.x - 200);
        spawn(s, {
          kind: "bottle",
          owner: "boss",
          x: x0,
          y: y0,
          vx: (tx - x0) / T,
          vy: (g * T * T * 0.5 - y0) / T,
          gravity: g,
          r: 22,
          dmg: def.bottleDmg,
          catchable: true,
          life: T + 40,
        });
        b.spawned++;
        emit(ctx, { t: "throw", x: x0, y: y0 });
      }
      if (b.spawned >= count && b.pf > count * beat + 10) {
        b.phase = "recover";
        b.pf = 0;
      }
      break;
    }
    case "slide": {
      b.pose = "lean";
      if (b.spawned === 0) {
        spawn(s, {
          kind: "shaker",
          owner: "boss",
          x: b.x - 110,
          y: 28,
          vx: dir * def.slideSpeed,
          vy: 0,
          gravity: 0,
          r: 26,
          dmg: def.slideDmg,
          catchable: false,
          life: 240,
        });
        b.spawned = 1;
        emit(ctx, { t: "throw", x: b.x, y: 30 });
      }
      if (b.pf > 30) {
        b.phase = "recover";
        b.pf = 0;
      }
      break;
    }
    case "fan": {
      b.pose = "lean";
      const gap = def.fanGap;
      if (b.spawned < def.fan.length && b.pf % gap === 1) {
        const f = def.fan[b.spawned];
        spawn(s, {
          kind: f.gold ? "gold" : "glass",
          owner: "boss",
          x: b.x - 100,
          y: f.y,
          vx: dir * def.glassSpeed,
          vy: 0,
          gravity: 0,
          r: 18,
          dmg: def.glassDmg,
          catchable: f.gold,
          life: 240,
        });
        b.spawned++;
        emit(ctx, { t: "throw", x: b.x, y: f.y });
      }
      if (b.spawned >= def.fan.length && b.pf > def.fan.length * gap + 10) {
        b.phase = "recover";
        b.pf = 0;
      }
      break;
    }
    case "taunt":
      b.pose = "crossed";
      if (b.pf >= def.tauntFrames) {
        b.phase = "recover";
        b.pf = 0;
      }
      break;
  }
}

function stepPlayer(ctx: BossCtx, s: BossState, input: InputFrame) {
  const def = ctx.def;
  const p = s.player;
  p.sf++;
  if (p.invuln > 0) p.invuln--;
  if (p.dodgeCool > 0) p.dodgeCool--;
  const fighting = s.phase === "fight";

  const throwNow = stepTowel(s.towel, has(input.held, BTN.TOWEL) && fighting, has(input.pressed, BTN.TOWEL) && fighting && p.state !== "hurt");
  if (throwNow && s.towel.heldKind) {
    const q = s.towel.heldQuality ?? "good";
    const base = def.returnBase[s.towel.heldKind] ?? 4;
    spawn(s, {
      kind: s.towel.heldKind as BossProj["kind"],
      owner: "player",
      x: p.x + 50,
      y: p.crouching ? 70 : 120 + p.y,
      vx: TOWEL.throwSpeed + 2,
      vy: 0,
      gravity: 0,
      r: 22,
      dmg: base * RETURN_MULT[q],
      catchable: false,
      life: 140,
    });
    clearHeld(s.towel);
    p.state = "throw";
    p.sf = 0;
    emit(ctx, { t: "throw", x: p.x, y: p.y + 120 });
  }

  const busy = p.state === "light" || p.state === "heavy" || p.state === "dodge" || p.state === "hurt";
  const mx = input.mx > 0.3 ? 1 : input.mx < -0.3 ? -1 : 0;
  p.crouching = fighting && p.onGround && !busy && (has(input.held, BTN.DOWN) || input.my > 0.5);

  if (!busy && fighting) {
    if (has(input.pressed, BTN.DODGE) && p.dodgeCool === 0) {
      p.state = "dodge";
      p.sf = 0;
      p.dodgeCool = P.dodgeCooldown;
      p.vx = (mx || -1) * P.dodgeSpeed;
      emit(ctx, { t: "dodge" });
    } else if ((has(input.pressed, BTN.UP) || has(input.pressed, BTN.JUMP)) && p.onGround) {
      p.vy = PB.jumpV;
      p.onGround = false;
      p.state = "jump";
      p.sf = 0;
    } else if (has(input.pressed, BTN.LIGHT) && s.towel.phase !== "holding") {
      p.state = "light";
      p.sf = 0;
      p.hitDone = false;
      emit(ctx, { t: "swing", heavy: false });
    } else if (has(input.pressed, BTN.HEAVY) && s.towel.phase !== "holding") {
      p.state = "heavy";
      p.sf = 0;
      p.hitDone = false;
      emit(ctx, { t: "swing", heavy: true });
    }
  }

  if (p.state === "dodge") {
    if (p.sf >= P.dodgeFrames) p.state = p.onGround ? "idle" : "jump";
  } else if (p.state === "hurt") {
    p.vx *= 0.85;
    if (p.sf >= 16) p.state = p.onGround ? "idle" : "jump";
  } else {
    const slow = p.state === "light" ? 0.3 : p.state === "heavy" ? 0.1 : p.crouching ? 0 : 1;
    p.vx = approach(p.vx, fighting ? mx * PB.speed * slow : 0, 1.6);
    if (p.state === "light" && p.sf >= P.lightFrames) p.state = "idle";
    if (p.state === "heavy" && p.sf >= P.heavyFrames) p.state = "idle";
    if (p.state === "throw" && p.sf >= 12) p.state = "idle";
    if (p.onGround && (p.state === "idle" || p.state === "walk" || p.state === "jump" || p.state === "crouch")) {
      p.state = p.crouching ? "crouch" : Math.abs(p.vx) > 0.5 ? "walk" : "idle";
    }
  }
  p.x += p.vx;
  p.walkT += Math.abs(p.vx);
  if (!p.onGround) {
    p.vy -= PB.gravity;
    p.y += p.vy;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.onGround = true;
      if (p.state === "jump") p.state = "idle";
    }
  }
  const wall = s.boss.x - def.hurtbox.w / 2 - PB.width / 2 - 10;
  if (p.x > wall) {
    p.x = wall;
    if (fighting && s.boss.phase !== "telegraph" && p.state !== "dodge") hurtPlayer(ctx, s, def.contactDmg, false);
    p.vx = Math.min(p.vx, -4);
  }
  p.x = clamp(p.x, STAGE_MIN_X, STAGE_W - 90);
  p.facing = 1;

  // melee
  if ((p.state === "light" || p.state === "heavy") && !p.hitDone && fighting) {
    const heavy = p.state === "heavy";
    const [a, b] = heavy ? P.heavyActive : P.lightActive;
    const range = heavy ? P.heavyRange : P.lightRange;
    if (p.sf >= a && p.sf <= b && p.x + PB.width / 2 + range >= s.boss.x - def.hurtbox.w / 2) {
      p.hitDone = true;
      const vulnerable = s.boss.pattern === "taunt" && s.boss.phase === "active";
      const dmg = vulnerable ? (heavy ? def.meleeTaunt.heavy : def.meleeTaunt.light) : def.meleeChip;
      hitBoss(ctx, s, dmg, vulnerable && heavy ? 1 : 0, s.boss.x - def.hurtbox.w / 2, 200 + p.y);
    }
  }
}

function stepProjectiles(ctx: BossCtx, s: BossState) {
  const def = ctx.def;
  const p = s.player;
  for (const pr of s.projectiles) {
    if (pr.life <= 0) continue;
    pr.spin += pr.kind === "shaker" ? 0.4 : 0.25;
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
      if (pr.catchable && near) {
        if (s.towel.phase === "open") {
          const q = tryCatch(s.towel, pr.kind, pr.dmg, (pr.inside ?? 0) > s.towel.frames);
          if (q) {
            onCatch(ctx, s, pr, q);
            continue;
          }
        } else pr.inside = (pr.inside ?? 0) + 1;
      }
      const overlap =
        pr.x + pr.r > box.x0 && pr.x - pr.r < box.x1 && pr.y + pr.r > box.y0 && pr.y - pr.r < box.y1;
      if (overlap && !iframes(p)) {
        if (pr.catchable && s.towel.phase !== "holding") {
          pr.grace = TOWEL.grace;
        } else {
          pr.life = 0;
          hurtPlayer(ctx, s, pr.dmg, true);
          if (pr.kind !== "shaker") emit(ctx, { t: "shatter", x: pr.x, y: pr.y });
        }
        continue;
      }
    } else {
      const bb = bossBox(def, s.boss);
      if (pr.x + pr.r > bb.x0 && pr.y < bb.y1 && s.phase === "fight") {
        pr.life = 0;
        hitBoss(ctx, s, pr.dmg, 1, pr.x, pr.y);
        emit(ctx, { t: "shatter", x: pr.x, y: pr.y });
        continue;
      }
    }
    pr.x += pr.vx;
    pr.vy -= pr.gravity;
    pr.y += pr.vy;
    pr.life--;
    if (pr.y <= 0 && pr.gravity > 0) {
      pr.life = 0;
      emit(ctx, { t: "shatter", x: pr.x, y: 0 });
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
  } else addFlat(ctx.score, 100);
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
      emit(ctx, { t: "telegraph", kind: s.boss.pattern });
    }
    return;
  }
  if (s.phase === "finish") {
    stepPlayer(ctx, s, input);
    const r = s.matcher ? stepMatcher(s.matcher, input.pressed, true) : "timeout";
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
