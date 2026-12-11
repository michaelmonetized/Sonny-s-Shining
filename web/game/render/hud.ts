/** Shared HUD pieces: parchment panels, health segments, score, lettering. */
import { segmentFill, type Health } from "../logic/health";
import type { ScoreState } from "../logic/score";
import { multiplier } from "../logic/score";
import type { Assets } from "../engine/assets";
import { blobPath, inked, type Ctx } from "./ink";
import { INK, PARCHMENT } from "./palette";

/** Last-used input device, set by the host; drives on-screen button labels. */
export const inputHint: { kind: "keys" | "pad" | "touch" } = { kind: "keys" };

export function label(action: "light" | "heavy" | "towel" | "dodge" | "confirm"): string {
  const k = inputHint.kind;
  const t = {
    light: { keys: "J", pad: "X", touch: "PUNCH" },
    heavy: { keys: "K", pad: "Y", touch: "SWING" },
    towel: { keys: "L / Q", pad: "LB", touch: "TOWEL" },
    dodge: { keys: "SPACE", pad: "A", touch: "DODGE" },
    confirm: { keys: "ENTER", pad: "A", touch: "PUNCH" },
  } as const;
  return t[action][k];
}

export interface Fonts {
  display: string;
  hand: string;
}

export function panel(ctx: Ctx, x: number, y: number, w: number, h: number, fill = PARCHMENT.light) {
  inked(ctx, (c) => blobPath(c, [[x, y + 6], [x + 6, y], [x + w - 6, y], [x + w, y + 6], [x + w, y + h - 6], [x + w - 6, y + h], [x + 6, y + h], [x, y + h - 6]], 0.08), fill, 4);
  // static paper wear at panel edges only (<=5%)
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = PARCHMENT.stain;
  ctx.fillRect(x + 4, y + h - 10, w - 8, 6);
  ctx.restore();
}

export function text(ctx: Ctx, s: string, x: number, y: number, size: number, font: string, opts: { color?: string; align?: CanvasTextAlign; outline?: number; baseline?: CanvasTextBaseline } = {}) {
  ctx.save();
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = opts.align ?? "left";
  ctx.textBaseline = opts.baseline ?? "alphabetic";
  if (opts.outline) {
    ctx.lineJoin = "round";
    ctx.lineWidth = opts.outline;
    ctx.strokeStyle = INK;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = opts.color ?? INK;
  ctx.fillText(s, x, y);
  ctx.restore();
}

export function healthBar(ctx: Ctx, h: Health, x: number, y: number, segW = 74, segH = 26, color = "#e0a83a") {
  const segs = Math.round(h.max / 6);
  for (let i = 0; i < segs; i++) {
    const sx = x + i * (segW + 8);
    inked(ctx, (c) => c.roundRect(sx, y, segW, segH, 8), "#2b2420", 3);
    const f = segmentFill(h, i);
    if (f > 0) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(sx + 3, y + 3, (segW - 6) * f, segH - 6, 6);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(sx + 8, y + 6, Math.max(0, (segW - 16) * f), 4);
    }
  }
}

export function lettering(ctx: Ctx, A: Assets, id: "letter-sonny" | "letter-bertie" | "letter-berties", x: number, y: number, h: number, color?: string) {
  const img = A[`${id}.png`];
  if (!img) return 0;
  const w = (img.width / img.height) * h;
  if (color) {
    // tint ink lettering (e.g. cream on dark backgrounds) via a temp canvas
    const c = tintCache(img, color);
    ctx.drawImage(c, x, y, w, h);
  } else ctx.drawImage(img, x, y, w, h);
  return w;
}

const tints = new Map<string, HTMLCanvasElement>();
function tintCache(img: HTMLImageElement, color: string) {
  const key = img.src + color;
  let c = tints.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const x = c.getContext("2d")!;
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    tints.set(key, c);
  }
  return c;
}

export function playerHud(ctx: Ctx, A: Assets, F: Fonts, hp: Health, lives: number, score: ScoreState, extra?: string) {
  panel(ctx, 24, 20, 380, 116);
  lettering(ctx, A, "letter-sonny", 40, 28, 52);
  healthBar(ctx, hp, 44, 90);
  text(ctx, `x${lives}`, 340, 72, 44, F.hand, { align: "center" });
  panel(ctx, 1520, 20, 376, extra ? 116 : 80);
  text(ctx, `SCORE ${String(score.score).padStart(6, "0")}`, 1708, 70, 42, F.hand, { align: "center" });
  if (extra) text(ctx, extra, 1708, 116, 30, F.hand, { align: "center", color: "#6e2430" });
  if (score.combo >= 2) {
    text(ctx, `${score.combo} HIT COMBO  x${multiplier(score).toFixed(1)}`, 1708, extra ? 168 : 136, 36, F.display, { align: "center", color: "#f2c14e", outline: 7 });
  }
}
