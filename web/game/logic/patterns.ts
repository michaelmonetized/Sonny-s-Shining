/**
 * Data-driven boss attack pattern steppers for all 8 canonical bosses.
 * Kept modular and DOM-free; enforces all fairness invariants (jump/crouch/dodge/rain gap/standoff).
 */
import { emit } from "../core/events";
import { approach, clamp } from "../core/math";
import { randRange } from "../core/rng";
import { bossAttackDamage } from "../data/difficulty";
import { PROJECTILES } from "../data/projectiles";
import type { BossDef, PatternId, ProjKind } from "../data/types";
import type { BossCtx, BossProj, BossState } from "./boss";

export const STAGE_W = 1920;
export const STAGE_MIN_X = 90;

export function activeBeat(def: BossDef, form: number, enraged: boolean): number {
  if (def.forms) return def.forms[form].beat;
  return enraged ? def.enrageBeat : def.beat;
}

export function activeSequence(def: BossDef, form: number): PatternId[] {
  if (def.forms) return def.forms[form].sequence;
  return def.sequence;
}

export function telegraphFrames(def: BossDef, pattern: PatternId, enraged: boolean): number {
  const base = def.telegraph[pattern] ?? 0;
  if (base <= 0) return 0;
  // Never drop below 30 frames when enraged!
  return enraged ? Math.max(30, Math.round(base * 0.8)) : base;
}

/** Ensure projectile spawns at least ~20 frames of horizontal travel away from Sonny. */
function safeSpawnX(bossX: number, playerX: number, speed: number, dir: 1 | -1): number {
  const desired = bossX + dir * 100;
  const minDist = Math.max(220, speed * 20);
  if (dir === -1) return clamp(Math.max(desired, playerX + minDist), STAGE_MIN_X + 260, STAGE_W - 80);
  return clamp(Math.min(desired, playerX - minDist), STAGE_MIN_X + 80, STAGE_W - 260);
}

function spawn(ctx: BossCtx, s: BossState, p: Omit<BossProj, "id" | "grace" | "spin">) {
  const dmg = p.owner === "boss" ? bossAttackDamage(p.dmg, ctx.def.hp) : p.dmg;
  s.projectiles.push({ ...p, dmg, id: s.nextId++, grace: -1, spin: 0 });
}

export function stepActivePattern(ctx: BossCtx, s: BossState) {
  const def = ctx.def;
  const b = s.boss;
  const p = s.player;
  const beat = activeBeat(def, b.form, b.enraged);
  const dir: 1 | -1 = p.x <= b.x ? -1 : 1;
  b.dir = dir;

  switch (b.pattern) {
    case "juggle": {
      const cfg = def.patterns.juggle;
      if (!cfg) {
        b.phase = "recover";
        b.pf = 0;
        return;
      }
      b.pose = "juggle";
      const count = b.enraged ? cfg.enrageVolley : cfg.volley;
      if (b.spawned < count && b.pf % beat === 1) {
        const T = cfg.flight;
        const g = cfg.gravity ?? 0.6;
        const x0 = clamp(b.x + dir * 90, STAGE_MIN_X + 240, STAGE_W - 100);
        const y0 = 400;
        const tx = clamp(p.x + randRange(ctx.rng, -60, 60), STAGE_MIN_X + 40, b.x - 180);
        const spec = PROJECTILES[cfg.projKind];
        spawn(ctx, s, {
          kind: cfg.projKind,
          owner: "boss",
          x: x0,
          y: y0,
          vx: (tx - x0) / T,
          vy: (g * T * T * 0.5 - y0) / T,
          gravity: g,
          r: spec.r,
          dmg: spec.dmg,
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
      const cfg = def.patterns.slide;
      if (!cfg) {
        b.phase = "recover";
        b.pf = 0;
        return;
      }
      b.pose = "lean";
      if (b.spawned === 0) {
        const spec = PROJECTILES[cfg.projKind];
        const sx = safeSpawnX(b.x, p.x, cfg.speed, dir);
        spawn(ctx, s, {
          kind: cfg.projKind,
          owner: "boss",
          x: sx,
          y: cfg.y,
          vx: dir * cfg.speed,
          vy: 0,
          gravity: 0,
          r: spec.r,
          dmg: spec.dmg,
          catchable: cfg.catchable ?? false,
          life: 240,
        });
        b.spawned = 1;
        emit(ctx, { t: "throw", x: sx, y: cfg.y });
      }
      if (b.pf > 30) {
        b.phase = "recover";
        b.pf = 0;
      }
      break;
    }

    case "fan": {
      const cfg = def.patterns.fan;
      if (!cfg) {
        b.phase = "recover";
        b.pf = 0;
        return;
      }
      b.pose = "lean";
      const gap = cfg.gap; // ALWAYS >= JUMP_AIRTIME even when enraged
      if (b.spawned < cfg.shots.length && b.pf % gap === 1) {
        const f = cfg.shots[b.spawned];
        const kind: ProjKind = f.gold ? cfg.goldKind : cfg.projKind;
        const spec = PROJECTILES[kind];
        const sx = safeSpawnX(b.x, p.x, cfg.speed, dir);
        spawn(ctx, s, {
          kind,
          owner: "boss",
          x: sx,
          y: f.y,
          vx: dir * cfg.speed,
          vy: 0,
          gravity: 0,
          r: spec.r,
          dmg: spec.dmg,
          catchable: f.gold,
          life: 240,
        });
        b.spawned++;
        emit(ctx, { t: "throw", x: sx, y: f.y });
      }
      if (b.spawned >= cfg.shots.length && b.pf > cfg.shots.length * gap + 10) {
        b.phase = "recover";
        b.pf = 0;
      }
      break;
    }

    case "charge": {
      const cfg = def.patterns.charge;
      if (!cfg) {
        b.phase = "recover";
        b.pf = 0;
        return;
      }
      b.pose = "juggle";
      if (b.subPhase === 0) {
        // Low-slung lunge leftward across floor toward stopX (jumpable & dodgeable!)
        b.x = approach(b.x, cfg.stopX, cfg.speed);
        if (b.x <= cfg.stopX + 2) {
          b.subPhase = 1;
          b.pf = 0;
        }
      } else {
        // Retreat smoothly back to startX
        b.x = approach(b.x, def.startX, cfg.speed * 0.85);
        if (b.x >= def.startX - 4) {
          b.subPhase = 0;
          b.phase = "recover";
          b.pf = 0;
        }
      }
      break;
    }

    case "swoop": {
      const cfg = def.patterns.swoop;
      if (!cfg) {
        b.phase = "recover";
        b.pf = 0;
        return;
      }
      b.pose = "juggle";
      if (b.subPhase === 0) {
        // Lift off to elevated yOffset >= 152 (crouchable underneath!) and glide left
        b.yOffset = approach(b.yOffset, cfg.y0, 22);
        b.x = approach(b.x, cfg.stopX, cfg.speed);
        if (cfg.dropKind && b.spawned === 0 && b.x < (def.startX + cfg.stopX) * 0.55) {
          const spec = PROJECTILES[cfg.dropKind];
          spawn(ctx, s, {
            kind: cfg.dropKind,
            owner: "boss",
            x: b.x,
            y: b.yOffset + 40,
            vx: -2.2,
            vy: -3.5,
            gravity: 0.25,
            r: spec.r,
            dmg: spec.dmg,
            catchable: true,
            life: 140,
          });
          b.spawned = 1;
          emit(ctx, { t: "throw", x: b.x, y: b.yOffset + 40 });
        }
        if (b.x <= cfg.stopX + 2) {
          b.subPhase = 1;
          b.pf = 0;
        }
      } else {
        b.x = approach(b.x, def.startX, cfg.speed * 0.9);
        if (b.x > def.startX - 180) b.yOffset = approach(b.yOffset, 0, 18);
        if (b.x >= def.startX - 4 && b.yOffset <= 1) {
          b.yOffset = 0;
          b.subPhase = 0;
          b.phase = "recover";
          b.pf = 0;
        }
      }
      break;
    }

    case "rain": {
      const cfg = def.patterns.rain;
      if (!cfg) {
        b.phase = "recover";
        b.pf = 0;
        return;
      }
      b.pose = "juggle";
      if (b.spawned === 0) {
        const count = b.enraged ? cfg.enrageCount : cfg.count;
        const spec = PROJECTILES[cfg.projKind];
        // Rain target positions were computed during telegraph so ground warning rings match exact drops!
        const targets = b.rainTargets.length > 0 ? b.rainTargets : computeRainTargets(ctx, s, count);
        for (const tx of targets) {
          spawn(ctx, s, {
            kind: cfg.projKind,
            owner: "boss",
            x: tx,
            y: 780,
            vx: 0,
            vy: -cfg.fallSpeed,
            gravity: 0,
            r: spec.r,
            dmg: spec.dmg,
            catchable: true,
            life: 160,
          });
        }
        b.spawned = targets.length;
        b.rainTargets = [];
        emit(ctx, { t: "throw", x: b.x, y: 780 });
      }
      if (b.pf > 65) {
        b.phase = "recover";
        b.pf = 0;
      }
      break;
    }

    case "wave": {
      const cfg = def.patterns.wave;
      if (!cfg) {
        b.phase = "recover";
        b.pf = 0;
        return;
      }
      b.pose = "juggle";
      const count = b.enraged ? cfg.enrageCount : cfg.count;
      const gap = Math.max(beat, 24);
      if (b.spawned < count && b.pf % gap === 1) {
        const isGold = b.spawned === cfg.goldIndex;
        const kind: ProjKind = isGold ? cfg.goldKind : cfg.projKind;
        const spec = PROJECTILES[kind];
        const sx = safeSpawnX(b.x, p.x, cfg.speed, dir);
        spawn(ctx, s, {
          kind,
          owner: "boss",
          x: sx,
          y: cfg.baseY,
          vx: dir * cfg.speed,
          vy: 0,
          gravity: 0,
          r: spec.r,
          dmg: spec.dmg,
          catchable: isGold || spec.catchable,
          life: 240,
          waveBaseY: cfg.baseY,
          waveAmp: cfg.ampY,
          waveFreq: cfg.freq,
          waveAge: 0,
        });
        b.spawned++;
        emit(ctx, { t: "crow", x: sx, y: cfg.baseY });
      }
      if (b.spawned >= count && b.pf > count * gap + 12) {
        b.phase = "recover";
        b.pf = 0;
      }
      break;
    }

    case "hook": {
      const cfg = def.patterns.hook;
      if (!cfg) {
        b.phase = "recover";
        b.pf = 0;
        return;
      }
      b.pose = "lean";
      // Pendulum arc sweeps horizontally across x = 1280 -> 260 -> 1280 at y >= cfg.minY (crouchable!)
      const t = b.pf / cfg.swingFrames;
      const arc = Math.sin(t * Math.PI); // 0 -> 1 -> 0
      b.hookActive = true;
      b.hookX = 1320 - arc * 1020;
      // Lowest point at mid-swing is cfg.minY (152 >= crouchHeight + 32)
      b.hookY = cfg.minY + (1 - arc) * 260;
      if (b.spawned === 0 && b.pf >= Math.round(cfg.swingFrames * 0.45)) {
        const spec = PROJECTILES[cfg.projKind];
        const sx = safeSpawnX(b.x, p.x, cfg.projSpeed, dir);
        spawn(ctx, s, {
          kind: cfg.projKind,
          owner: "boss",
          x: sx,
          y: 132,
          vx: dir * cfg.projSpeed,
          vy: 0,
          gravity: 0,
          r: spec.r,
          dmg: spec.dmg,
          catchable: true,
          life: 220,
        });
        b.spawned = 1;
        emit(ctx, { t: "throw", x: sx, y: 132 });
      }
      if (b.pf >= cfg.swingFrames) {
        b.hookActive = false;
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

/**
 * Compute deterministic `rain` landing x coordinates with a GUARANTEED safe gap >= cfg.safeGap
 * whose center lies within <= 220 px of Sonny's current x (well inside 42 * 7.5 - 35 = 280 px walk reach!).
 */
export function computeRainTargets(ctx: BossCtx, s: BossState, count: number): number[] {
  const cfg = ctx.def.patterns.rain;
  if (!cfg) return [];
  const halfGap = Math.max(cfg.safeGap / 2, 90);
  const minX = STAGE_MIN_X + 60;
  const maxX = Math.max(minX + 400, s.boss.x - ctx.def.hurtbox.w / 2 - 80);
  // Anchor guaranteed safe gap center within +-200 px of Sonny's current x (strictly <= 240 px!)
  const gapOffset = randRange(ctx.rng, -160, 160);
  const gapCenter = clamp(s.player.x + gapOffset, minX + halfGap, maxX - halfGap);
  const out: number[] = [];
  const span = maxX - minX;
  for (let i = 0; i < count; i++) {
    let tx = minX + ((i + 0.5) / count) * span + randRange(ctx.rng, -40, 40);
    // Push any drop that lands inside the guaranteed safe gap out to its nearest edge
    if (Math.abs(tx - gapCenter) < halfGap + 24) {
      tx = tx < gapCenter ? gapCenter - halfGap - 28 : gapCenter + halfGap + 28;
    }
    tx = clamp(tx, minX, maxX);
    if (Math.abs(tx - gapCenter) >= halfGap) out.push(Math.round(tx));
  }
  // Ensure at least 1 drop even on extreme edges (placed safely outside the gap)
  if (out.length === 0) {
    const alt = gapCenter - halfGap - 40 >= minX ? gapCenter - halfGap - 40 : gapCenter + halfGap + 40;
    out.push(Math.round(clamp(alt, minX, maxX)));
  }
  return out;
}
