/**
 * Render-side effects fed by sim events.
 * Enforces reducedFlashing accessibility invariants (<= 3 Hz always, 0 Hz when reducedFlashing ON)
 * and caps particle count to <= 160.
 */
import type { GameEvent } from "../core/events";
import { blobPath, inked, line, type Ctx } from "./ink";
import { INK } from "./palette";

export type FxSpace = "room" | "boss" | "chase" | "screen";

export const MAX_FX_PARTS = 160;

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
  // Smooth 48-frame cosine wave: 1.25 cycles/sec at 60 Hz (well under 3 Hz limit)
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

export interface Fx {
  parts: Particle[];
  shake: number;
  flash: number;
  banner: { text: string; sub?: string; life: number; max: number } | null;
  seed: number;
}

export function createFx(): Fx {
  return { parts: [], shake: 0, flash: 0, banner: null, seed: 1 };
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

/** Feed one sim event into visual FX. */
export function fxEvent(fx: Fx, e: GameEvent, space: FxSpace, shakeScale: number, reducedFlashing: boolean) {
  const fa = flashAmp(reducedFlashing);
  switch (e.t) {
    case "hit":
      burst(fx, space, e.x, e.y, 6 + e.power * 4, "star", "#f2c14e", 6 + e.power * 3);
      if (e.power > 0) ring(fx, space, e.x, e.y, "#f2c14e", 30);
      word(fx, space, e.x, e.y, WORDS_HIT[Math.floor(rnd(fx) * WORDS_HIT.length)], WORD_COLORS[Math.floor(rnd(fx) * 3)], 40 + e.power * 10);
      fx.shake = Math.max(fx.shake, (4 + e.power * 4) * shakeScale);
      break;
    case "bossHit":
      burst(fx, space, e.x, e.y, 10, "star", "#f2c14e", 9);
      ring(fx, space, e.x, e.y, e.power ? "#f2c14e" : "#f3e6c8", e.power ? 42 : 28);
      word(fx, space, e.x, e.y, e.power ? "KER-RASH!" : "THUD!", "#f2c14e", e.power ? 56 : 40);
      fx.shake = Math.max(fx.shake, (6 + e.power * 6) * shakeScale);
      break;
    case "hurt":
      burst(fx, space, e.x, e.y, 6, "spark", "#e8743b", 6);
      fx.shake = Math.max(fx.shake, 8 * shakeScale);
      if (fa > 0) fx.flash = Math.max(fx.flash, 6);
      break;
    case "crash":
      burst(fx, space, e.x, e.y, 12, "star", "#f2c14e", 9);
      ring(fx, space, e.x, e.y, "#e8743b", 48);
      word(fx, space, e.x, e.y, "CRASH!", "#e8743b", 62);
      fx.shake = Math.max(fx.shake, 14 * shakeScale);
      if (fa > 0) fx.flash = Math.max(fx.flash, 6);
      break;
    case "launcher":
      burst(fx, space, e.x, e.y, 8, "star", "#f2c14e", 8);
      ring(fx, space, e.x, e.y, "#f2c14e", 38);
      word(fx, space, e.x, e.y, "STRIKE!", "#f2c14e", 52);
      fx.shake = Math.max(fx.shake, 7 * shakeScale);
      break;
    case "launcherReady":
      fx.banner = { text: "LAUNCHER READY!", sub: "fire bowling balls", life: 75, max: 75 };
      break;
    case "transform":
      burst(fx, space, 1380, 260, 12, "confetti", "#fbf8f0", 9);
      burst(fx, space, 1380, 240, 8, "confetti", "#e86a82", 8);
      ring(fx, space, 1380, 240, "#f2c14e", 56);
      fx.shake = Math.max(fx.shake, 12 * shakeScale);
      if (fa > 0) fx.flash = Math.max(fx.flash, 6);
      break;
    case "catch":
      burst(fx, space, e.x, e.y, e.q === "perfect" ? 14 : 6, "spark", e.q === "perfect" ? "#86e4e0" : "#f3e6c8", 7);
      if (e.q === "perfect") ring(fx, space, e.x, e.y, "#86e4e0", 42);
      word(fx, space, e.x, e.y, e.q === "perfect" ? "PERFECT!" : "NICE CATCH", e.q === "perfect" ? "#86e4e0" : "#f3e6c8", e.q === "perfect" ? 52 : 38);
      break;
    case "shatter":
      burst(fx, space, e.x, e.y, 9, "shard", "#dff2f0", 7);
      break;
    case "ko":
      burst(fx, space, e.x, e.y, 8, "star", "#f3e6c8", 5);
      word(fx, space, e.x, e.y, "K.O.!", "#f2c14e", 50);
      break;
    case "pickup":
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
  if (fx.shake > 0) fx.shake *= 0.85;
  if (fx.shake < 0.3) fx.shake = 0;
  if (fx.flash > 0) fx.flash--;
  if (fx.banner) {
    fx.banner.life--;
    if (fx.banner.life <= 0) fx.banner = null;
  }
}

export function clearFx(fx: Fx) {
  fx.parts = [];
  fx.banner = null;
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

/** Draw particles of one space; `map` converts stored coords to screen. */
export function drawFx(ctx: Ctx, fx: Fx, space: FxSpace, map: (x: number, y: number) => [number, number], font: string) {
  for (const p of fx.parts) {
    if (p.space !== space) continue;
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

export function drawBanner(ctx: Ctx, fx: Fx, font: string, w: number, h: number) {
  const b = fx.banner;
  if (!b) return;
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
