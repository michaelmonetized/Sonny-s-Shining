/** Shared HUD pieces: parchment panels, health segments, score, Ball Launcher meter, plate lettering. */
import { BTN } from "../core/input";
import { BOSS_HP_SEGMENTS, LAUNCHER } from "../data/difficulty";
import type { Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { resolveStep } from "../logic/fatality";
import { segmentFill, type Health } from "../logic/health";
import type { LauncherState } from "../logic/launcher";
import type { ScoreState } from "../logic/score";
import { multiplier } from "../logic/score";
import { OVERHAUL_FRAMES } from "./atlasData";
import { makeOffscreen, registerCacheCleaner } from "./cache";
import { blobPath, ellipsePath, inked, type Ctx } from "./ink";
import { INK, PARCHMENT } from "./palette";

/** Last-used input device, set by the host; drives on-screen button labels everywhere. */
export const inputHint: { kind: "keys" | "pad" | "touch" } = { kind: "keys" };

export type ActionLabel =
  | "light"
  | "heavy"
  | "towel"
  | "dodge"
  | "confirm"
  | "jump"
  | "special"
  | "back"
  | "ram"
  | "brake";

export function label(action: ActionLabel): string {
  const k = inputHint.kind;
  const t: Record<ActionLabel, { keys: string; pad: string; touch: string }> = {
    light: { keys: "J", pad: "X", touch: "PUNCH" },
    heavy: { keys: "K", pad: "Y", touch: "SWING" },
    towel: { keys: "L / Q", pad: "LB", touch: "TOWEL" },
    dodge: { keys: "SPACE", pad: "A", touch: "DODGE" },
    confirm: { keys: "ENTER", pad: "A", touch: "OK" },
    jump: { keys: "W / ↑", pad: "B", touch: "JUMP" },
    special: { keys: "E / U", pad: "RT", touch: "LAUNCH" },
    back: { keys: "ESC", pad: "B", touch: "BACK" },
    ram: { keys: "SPACE", pad: "A", touch: "RAM" },
    brake: { keys: "S / ↓", pad: "↓", touch: "BRAKE" },
  };
  return t[action][k];
}

/** Device-aware label for any boss finisher step (handles →, ←, J, K, L, E cleanly on all devices). */
export function finisherStepLabel(step: "F" | "B" | number, bossOnRight = true): string {
  const b = resolveStep(step, bossOnRight);
  if (b === BTN.RIGHT) return "→";
  if (b === BTN.LEFT) return "←";
  if (b === BTN.LIGHT) return label("light");
  if (b === BTN.HEAVY) return label("heavy");
  if (b === BTN.TOWEL) return label("towel");
  if (b === BTN.SPECIAL) return label("special");
  return "?";
}

export function finisherSequenceText(steps: ("F" | "B" | number)[], bossOnRight = true): string {
  return steps.map((st) => finisherStepLabel(st, bossOnRight)).join(" ");
}

export interface Fonts {
  display: string;
  hand: string;
}

export type LetterId =
  | "letter-sonny"
  | "letter-lucy"
  | "letter-berties"
  | "letter-bertie"
  | "letter-charlie"
  | "letter-desi"
  | "letter-tippi"
  | "letter-bessie"
  | "letter-harry"
  | "letter-ivy"
  | "letter-kewpie";

const LETTER_FALLBACK: Record<LetterId, string> = {
  "letter-sonny": "SONNY",
  "letter-lucy": "LUCY",
  "letter-berties": "BERTIE'S",
  "letter-bertie": "BERTIE",
  "letter-charlie": "CHARLIE",
  "letter-desi": "DESI",
  "letter-tippi": "TIPPI",
  "letter-bessie": "BESSIE",
  "letter-harry": "HARRY",
  "letter-ivy": "IVY",
  "letter-kewpie": "KEWPIE",
};

export function panel(ctx: Ctx, x: number, y: number, w: number, h: number, fill = PARCHMENT.light, overhaul?: OverhaulImages) {
  const hudImg = overhaul?.["hud-cards"];
  const pf = OVERHAUL_FRAMES["hud-cards"]?.hud_plaque;
  if (hudImg && pf) {
    // 9-slice hud_plaque (386x220; ornate corners sit cleanly within 86x74px from each corner,
    // leaving straight double-gold border rails and uniform parchment interior in the middle).
    const dx = Math.round(x - 10);
    const dy = Math.round(y - 8);
    const dw = Math.round(w + 20);
    const dh = Math.round(h + 16);
    const sL = 86;
    const sR = 86;
    const sT = 74;
    const sB = 74;
    const sCW = pf.w - sL - sR;
    const sCH = pf.h - sT - sB;
    if (sCW > 0 && sCH > 0) {
      const dcH = Math.min(46, Math.max(16, Math.floor(dh * 0.34)));
      const dcW = Math.min(Math.round(dcH * (sL / sT)), Math.floor(dw * 0.34));
      const dCW = Math.max(0, dw - dcW * 2);
      const dCH = Math.max(0, dh - dcH * 2);
      // Center fill (+1px seam overlap so fractional DPR scaling never shows hairlines)
      if (dCW > 0 && dCH > 0) {
        ctx.drawImage(hudImg, pf.x + sL, pf.y + sT, sCW, sCH, dx + dcW - 1, dy + dcH - 1, dCW + 2, dCH + 2);
      }
      // Top & bottom straight rails
      if (dCW > 0) {
        ctx.drawImage(hudImg, pf.x + sL, pf.y, sCW, sT, dx + dcW - 1, dy, dCW + 2, dcH);
        ctx.drawImage(hudImg, pf.x + sL, pf.y + pf.h - sB, sCW, sB, dx + dcW - 1, dy + dh - dcH, dCW + 2, dcH);
      }
      // Left & right straight rails
      if (dCH > 0) {
        ctx.drawImage(hudImg, pf.x, pf.y + sT, sL, sCH, dx, dy + dcH - 1, dcW, dCH + 2);
        ctx.drawImage(hudImg, pf.x + pf.w - sR, pf.y + sT, sR, sCH, dx + dw - dcW, dy + dcH - 1, dcW, dCH + 2);
      }
      // 4 fixed-proportion Art Deco corner flourishes on top
      ctx.drawImage(hudImg, pf.x, pf.y, sL, sT, dx, dy, dcW, dcH);
      ctx.drawImage(hudImg, pf.x + pf.w - sR, pf.y, sR, sT, dx + dw - dcW, dy, dcW, dcH);
      ctx.drawImage(hudImg, pf.x, pf.y + pf.h - sB, sL, sB, dx, dy + dh - dcH, dcW, dcH);
      ctx.drawImage(hudImg, pf.x + pf.w - sR, pf.y + pf.h - sB, sR, sB, dx + dw - dcW, dy + dh - dcH, dcW, dcH);
    } else {
      ctx.drawImage(hudImg, pf.x, pf.y, pf.w, pf.h, dx, dy, dw, dh);
    }
    return;
  }
  inked(
    ctx,
    (c) =>
      blobPath(
        c,
        [
          [x, y + 6],
          [x + 6, y],
          [x + w - 6, y],
          [x + w, y + 6],
          [x + w, y + h - 6],
          [x + w - 6, y + h],
          [x + 6, y + h],
          [x, y + h - 6],
        ],
        0.08,
      ),
    fill,
    4,
  );
  // static paper wear at panel edges only (<=5%)
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = PARCHMENT.stain;
  ctx.fillRect(x + 4, y + h - 10, w - 8, 6);
  ctx.restore();
}

export function text(
  ctx: Ctx,
  s: string,
  x: number,
  y: number,
  size: number,
  font: string,
  opts: {
    color?: string;
    align?: CanvasTextAlign;
    outline?: number;
    baseline?: CanvasTextBaseline;
    maxWidth?: number;
  } = {},
) {
  ctx.save();
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = opts.align ?? "left";
  ctx.textBaseline = opts.baseline ?? "alphabetic";
  if (opts.outline) {
    ctx.lineJoin = "round";
    ctx.lineWidth = opts.outline;
    ctx.strokeStyle = INK;
    ctx.strokeText(s, x, y, opts.maxWidth);
  }
  ctx.fillStyle = opts.color ?? INK;
  ctx.fillText(s, x, y, opts.maxWidth);
  ctx.restore();
}

export function healthBar(
  ctx: Ctx,
  h: Health,
  x: number,
  y: number,
  segW = 74,
  segH = 26,
  color = "#e0a83a",
  overhaul?: OverhaulImages,
) {
  const hudImg = overhaul?.["hud-cards"];
  const pip = OVERHAUL_FRAMES["hud-cards"]?.hud_hp_pip;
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
    if (hudImg && pip && f > 0) {
      const ph = segH + 8;
      const pw = (pip.w / pip.h) * ph;
      ctx.drawImage(hudImg, pip.x, pip.y, pip.w, pip.h, sx + segW - pw * 0.72, y - 5, pw, ph);
    }
  }
}

const tints = new Map<string, HTMLCanvasElement>();
registerCacheCleaner(() => {
  for (const c of tints.values()) {
    c.width = 0;
    c.height = 0;
  }
  tints.clear();
});

function tintCache(img: HTMLImageElement, color: string): HTMLCanvasElement | null {
  const key = `${img.src}:${color}`;
  const hit = tints.get(key);
  if (hit) return hit;
  const c = makeOffscreen(img.width, img.height);
  if (!c) return null;
  const x = c.getContext("2d");
  if (!x) {
    c.width = 0;
    c.height = 0;
    return null;
  }
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  if (tints.size >= 16) {
    const oldest = tints.keys().next().value;
    if (oldest !== undefined) {
      const old = tints.get(oldest);
      if (old) {
        old.width = 0;
        old.height = 0;
      }
      tints.delete(oldest);
    }
  }
  tints.set(key, c);
  return c;
}

/**
 * Draw canonical plate hand-lettering with optional maxW clamp (prevents wide boss names
 * overlapping the boss HP bar) and crisp display-text fallback when an image isn't loaded.
 * `x` is the anchor coordinate interpreted according to `align` ("left" | "center" | "right").
 */
export function lettering(
  ctx: Ctx,
  A: Assets,
  id: LetterId,
  x: number,
  y: number,
  h: number,
  color?: string,
  maxW?: number,
  fallbackFont = "serif",
  align: CanvasTextAlign = "left",
) {
  const img = A[`${id}.png`];
  if (!img) {
    const word = LETTER_FALLBACK[id];
    const sz = Math.min(h * 0.78, maxW ? (maxW / Math.max(1, word.length)) * 1.45 : h * 0.78);
    text(ctx, word, x, y + h / 2, sz, fallbackFont, {
      color: color ?? INK,
      align,
      baseline: "middle",
      maxWidth: maxW,
    });
    return maxW ?? sz * word.length * 0.6;
  }
  let w = (img.width / img.height) * h;
  let dh = h;
  let dy = y;
  if (maxW && w > maxW) {
    const s = maxW / w;
    w = maxW;
    dh = h * s;
    dy = y + (h - dh) / 2;
  }
  const dx = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
  if (color) {
    const c = tintCache(img, color);
    if (c) ctx.drawImage(c, dx, dy, w, dh);
    else ctx.drawImage(img, dx, dy, w, dh);
  } else {
    ctx.drawImage(img, dx, dy, w, dh);
  }
  return w;
}

export function launcherHud(ctx: Ctx, F: Fonts, l: LauncherState, overhaul?: OverhaulImages) {
  if (!l.unlocked) return;
  const ready = l.shots > 0;
  panel(ctx, 24, 146, 380, 62, ready ? "#f6e5b8" : PARCHMENT.light, overhaul);
  text(ctx, ready ? `READY [${label("special")}]` : "LAUNCHER", 40, 185, 24, F.hand, {
    color: ready ? "#6e2430" : INK,
    maxWidth: 160,
  });
  if (ready) {
    for (let i = 0; i < LAUNCHER.shotsPerCharge; i++) {
      const filled = i < l.shots;
      inked(ctx, (c) => ellipsePath(c, 266 + i * 44, 177, 15, 15), filled ? "#1d1a1b" : "#cdb486", 3);
      if (filled) {
        ctx.fillStyle = "#f2c14e";
        ctx.beginPath();
        ctx.arc(262 + i * 44, 173, 3, 0, Math.PI * 2);
        ctx.arc(270 + i * 44, 173, 3, 0, Math.PI * 2);
        ctx.arc(266 + i * 44, 180, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    const frac = Math.max(0, Math.min(1, l.charge / LAUNCHER.maxCharge));
    inked(ctx, (c) => c.roundRect(214, 165, 172, 22, 6), "#2b2420", 3);
    if (frac > 0) {
      ctx.fillStyle = "#d6a13f";
      ctx.beginPath();
      ctx.roundRect(217, 168, 166 * frac, 16, 4);
      ctx.fill();
    }
  }
}

export function playerHud(
  ctx: Ctx,
  A: Assets,
  F: Fonts,
  hp: Health,
  lives: number,
  score: ScoreState,
  extra?: string,
  launcher?: LauncherState,
  overhaul?: OverhaulImages,
) {
  panel(ctx, 24, 20, 380, 116, PARCHMENT.light, overhaul);
  lettering(ctx, A, "letter-sonny", 40, 28, 52, undefined, 220, F.display);
  healthBar(ctx, hp, 44, 90, 74, 26, "#e0a83a", overhaul);
  text(ctx, `x${lives}`, 340, 72, 44, F.hand, { align: "center" });
  if (launcher) launcherHud(ctx, F, launcher, overhaul);
  panel(ctx, 1500, 20, 396, extra ? 116 : 80, PARCHMENT.light, overhaul);
  text(ctx, `SCORE ${String(score.score).padStart(6, "0")}`, 1698, 70, 42, F.hand, { align: "center" });
  if (extra) text(ctx, extra, 1698, 116, 26, F.hand, { align: "center", color: "#6e2430", maxWidth: 368 });
  if (score.combo >= 2) {
    text(ctx, `${score.combo} HIT COMBO  x${multiplier(score).toFixed(1)}`, 1698, extra ? 182 : 148, 36, F.display, {
      align: "center",
      color: "#f2c14e",
      outline: 7,
      maxWidth: 396,
    });
  }
}

/**
 * Draw a 7-segment boss-fight health bar.
 * When `drainTowardRight` is true (Sonny on left), outer-left segments empty first and partial
 * fills stay anchored on the right edge so the bar visibly drains toward the center "VS".
 * When false (Boss on right), outer-right segments empty first and partial fills stay anchored
 * on the left edge, draining leftward toward the center "VS".
 */
function drawVersusHealthBar(
  ctx: Ctx,
  hp: Health,
  startX: number,
  segY: number,
  fillColor: string,
  drainTowardRight: boolean,
) {
  const segs = BOSS_HP_SEGMENTS;
  const maxHp = hp.max > 0 ? hp.max : 1;
  const per = maxHp / segs;
  for (let i = 0; i < segs; i++) {
    const sx = startX + i * 82;
    const k = drainTowardRight ? segs - 1 - i : i;
    const f = hp.max > 0 ? Math.max(0, Math.min(1, (hp.hp - k * per) / per)) : 0;
    ctx.fillStyle = "#2b2420";
    ctx.beginPath();
    ctx.roundRect(sx, segY, 74, 34, 8);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    if (f > 0) {
      const fillW = Math.min(68, Math.max(2, Math.round(68 * f)));
      const fillX = drainTowardRight ? sx + 3 + (68 - fillW) : sx + 3;
      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.roundRect(fillX, segY + 3, fillW, 28, Math.min(6, fillW / 2));
      ctx.fill();
      if (fillW > 10) {
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.fillRect(fillX + 5, segY + 6, fillW - 10, 4);
      }
    }
  }
}

/**
 * Street Fighter-style versus HUD for boss fights (1920x1080):
 * - Row 1 (y=20..100, mirrored around x=960): Sonny's 7-segment gold bar on left draining
 *   toward center "VS", mirrored opposite the boss's 7-segment crimson/enraged bar on right.
 * - Row 2 (y=120..176, strictly outside the centered FINISH HIM! panel [520..1400]):
 *   Lives badge + optional Ball Launcher sub-plaque on left, Score + Combo on right.
 */
export function bossVersusHud(
  ctx: Ctx,
  A: Assets,
  F: Fonts,
  playerHp: Health,
  bossHp: Health,
  bossLetterId: LetterId,
  bossEnraged: boolean,
  lives: number,
  score: ScoreState,
  launcher?: LauncherState,
  overhaul?: OverhaulImages,
) {
  // Row 1: Mirrored fighter health plaques (exact symmetry around x = 960)
  panel(ctx, 24, 20, 790, 80, PARCHMENT.light, overhaul);
  lettering(ctx, A, "letter-sonny", 120, 32, 56, undefined, 164, F.display, "center");
  drawVersusHealthBar(ctx, playerHp, 216, 43, "#e0a83a", true);

  text(ctx, "VS", 960, 60, 52, F.display, {
    align: "center",
    baseline: "middle",
    color: "#f2c14e",
    outline: 8,
  });

  panel(ctx, 1106, 20, 790, 80, PARCHMENT.light, overhaul);
  drawVersusHealthBar(ctx, bossHp, 1138, 43, bossEnraged ? "#e8743b" : "#b8323a", false);
  lettering(ctx, A, bossLetterId, 1800, 32, 56, undefined, 164, F.display, "center");

  // Row 2 Left: Lives badge (visual [14..178]) + Launcher badge (visual [186..508], clear of FINISH HIM! [520..1400])
  panel(ctx, 24, 120, 144, 56, PARCHMENT.light, overhaul);
  text(ctx, `LIVES x${lives}`, 96, 157, 26, F.hand, { align: "center", maxWidth: 120 });

  if (launcher?.unlocked) {
    const ready = launcher.shots > 0;
    panel(ctx, 196, 120, 302, 56, ready ? "#f6e5b8" : PARCHMENT.light, overhaul);
    text(ctx, ready ? `READY [${label("special")}]` : "LAUNCHER", 210, 156, 22, F.hand, {
      color: ready ? "#6e2430" : INK,
      maxWidth: 144,
    });
    if (ready) {
      for (let i = 0; i < LAUNCHER.shotsPerCharge; i++) {
        const filled = i < launcher.shots;
        const cx = 386 + i * 38;
        inked(ctx, (c) => ellipsePath(c, cx, 148, 13, 13), filled ? "#1d1a1b" : "#cdb486", 3);
        if (filled) {
          ctx.fillStyle = "#f2c14e";
          ctx.beginPath();
          ctx.arc(cx - 3.5, 144.5, 2.5, 0, Math.PI * 2);
          ctx.arc(cx + 3.5, 144.5, 2.5, 0, Math.PI * 2);
          ctx.arc(cx, 150.5, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      const frac = Math.max(0, Math.min(1, launcher.charge / LAUNCHER.maxCharge));
      inked(ctx, (c) => c.roundRect(360, 138, 124, 20, 6), "#2b2420", 3);
      if (frac > 0) {
        const fillW = Math.min(118, Math.max(2, Math.round(118 * frac)));
        ctx.fillStyle = "#d6a13f";
        ctx.beginPath();
        ctx.roundRect(363, 141, fillW, 14, Math.min(4, fillW / 2));
        ctx.fill();
      }
    }
  }

  // Row 2 Right: Score badge (visual [1510..1906], right-aligned with Boss bar) + Combo
  panel(ctx, 1520, 120, 376, 56, PARCHMENT.light, overhaul);
  text(ctx, `SCORE ${String(score.score).padStart(6, "0")}`, 1708, 160, 34, F.hand, {
    align: "center",
    maxWidth: 344,
  });
  if (score.combo >= 2) {
    text(ctx, `${score.combo} HIT COMBO  x${multiplier(score).toFixed(1)}`, 1708, 224, 34, F.display, {
      align: "center",
      color: "#f2c14e",
      outline: 7,
      maxWidth: 376,
    });
  }
}
