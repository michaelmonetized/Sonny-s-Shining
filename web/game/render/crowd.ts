/**
 * Crowd for Bertie's (from the key art): seated patron busts in 4 species/colour variants,
 * fully inked dancing couples (navy gown + black suit), and the jazz trio. Local coords y-up.
 */
import { blobPath, ellipsePath, flat, hose, inked, line, type Ctx } from "./ink";
import { CROWD, INK } from "./palette";

function face(ctx: Ctx, v: (typeof CROWD)[number], lw: number, iw: number, look: number, time: number) {
  // ears by species
  if (v.kind === "mouse") {
    for (const sx of [-1, 1]) inked(ctx, (c) => ellipsePath(c, sx * 26, 62, 18, 18), v.fur, lw);
  } else {
    for (const sx of [-1, 1]) inked(ctx, (c) => blobPath(c, [[sx * 10, 58], [sx * 30, 80], [sx * 30, 46]], 0.2), v.fur, lw);
  }
  inked(ctx, (c) => ellipsePath(c, 0, 40, 28, 27), v.fur, lw);
  flat(ctx, (c) => ellipsePath(c, 10, 30, 16, 14), v.furShade);
  if (v.kind === "raccoon") flat(ctx, (c) => blobPath(c, [[-26, 44], [0, 38], [26, 44], [22, 52], [0, 46], [-22, 52]], 0.3), INK);
  // muzzle (wolf has a longer snout)
  const snout = v.kind === "wolf" ? 22 : 12;
  inked(ctx, (c) => blobPath(c, [[-12 + look * 6, 30], [12 + look * 10, 30], [look * (10 + snout), 20], [look * 8, 12], [-10 + look * 4, 18]], 0.5), v.muzzle, iw);
  flat(ctx, (c) => ellipsePath(c, look * (10 + snout) + 0.1, 24, 4, 3), INK);
  const blink = Math.sin(time * 0.05 + v.fur.length) > 0.97;
  for (const ex of [-9, 9]) {
    if (blink) line(ctx, (c) => {
      c.moveTo(ex + look * 5 - 4, 44);
      c.lineTo(ex + look * 5 + 4, 44);
    }, iw);
    else {
      inked(ctx, (c) => ellipsePath(c, ex + look * 5, 45, 5, 7), "#ffffff", iw * 0.6);
      flat(ctx, (c) => ellipsePath(c, ex + look * 7, 44, 2.6, 3.6), INK);
    }
  }
  line(ctx, (c) => {
    c.moveTo(-6 + look * 6, 18);
    c.quadraticCurveTo(look * 8, 14, 6 + look * 8, 18);
  }, iw);
}

/** Seated patron, head + shoulders. (x,y) = where the bust meets the table top (screen). */
export function drawPatronBust(ctx: Ctx, x: number, y: number, variant: number, scale: number, time: number, look: number) {
  const v = CROWD[variant % CROWD.length];
  const lw = 3 / scale;
  const iw = 1.6 / scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, -scale);
  const bob = Math.sin(time * 0.05 + variant * 1.7) * 2;
  ctx.translate(0, bob);
  inked(ctx, (c) => blobPath(c, [[-40, -10], [40, -10], [36, 26], [14, 36], [-14, 36], [-36, 26]], 0.4), v.coat, lw);
  flat(ctx, (c) => blobPath(c, [[10, -8], [38, -8], [34, 24], [14, 32]], 0.4), v.coatShade);
  inked(ctx, (c) => blobPath(c, [[-10, 34], [10, 34], [0, 6]], 0.2), "#f2ead8", iw);
  flat(ctx, (c) => blobPath(c, [[-4, 30], [4, 30], [0, 22]], 0.2), "#7c2532");
  ctx.translate(0, 30);
  face(ctx, v, lw, iw, look, time);
  ctx.restore();
}

/** Dancing couple (full figures): navy gown + black suit, as in the key art. */
export function drawCouple(ctx: Ctx, x: number, y: number, phase: number, height: number, time: number) {
  const s = height / 200;
  const lw = 3.2 / s;
  const iw = 1.7 / s;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, -s);
  const sway = Math.sin(phase * 6) * 6;
  ctx.rotate(Math.sin(phase * 6) * 0.06);
  // man (left): black suit, grey wolf
  const man = CROWD[0];
  hose(ctx, [-22, 80], [-24, 40], [-26, 8], 16, "#1a1a1e", lw);
  hose(ctx, [-6, 80], [-4, 40], [-2 + sway * 0.5, 8], 16, "#1a1a1e", lw);
  inked(ctx, (c) => ellipsePath(c, -30, 6, 12, 6), INK, lw);
  inked(ctx, (c) => ellipsePath(c, 2, 6, 12, 6), INK, lw);
  inked(ctx, (c) => blobPath(c, [[-36, 78], [8, 78], [10, 130], [-14, 142], [-38, 130]], 0.3), "#1d1d22", lw);
  inked(ctx, (c) => blobPath(c, [[-18, 140], [-8, 140], [-13, 112]], 0.2), "#f2ead8", iw);
  ctx.save();
  ctx.translate(-14, 132);
  ctx.scale(0.75, 0.75);
  face(ctx, man, lw / 0.75, iw / 0.75, 1, time);
  ctx.restore();
  // woman (right): navy gown, tabby cat
  const her = CROWD[1];
  inked(ctx, (c) => blobPath(c, [[8, 120], [34, 120], [44, 60], [56, 4], [0, 2], [10, 60]], 0.3), "#232c4d", lw);
  flat(ctx, (c) => blobPath(c, [[30, 116], [36, 116], [50, 8], [36, 6]], 0.3), "#171d36");
  inked(ctx, (c) => blobPath(c, [[10, 118], [34, 118], [32, 138], [12, 138]], 0.3), her.fur, lw);
  ctx.save();
  ctx.translate(24, 132);
  ctx.scale(0.72, 0.72);
  face(ctx, her, lw / 0.72, iw / 0.72, -1, time + 40);
  ctx.restore();
  // joined arms
  hose(ctx, [2, 124], [18, 112], [30, 104], 9, "#1d1d22", lw);
  hose(ctx, [30, 126], [10, 140], [-2, 150], 9, her.fur, lw);
  inked(ctx, (c) => ellipsePath(c, -2, 150, 6, 6), "#ffffff", iw);
  ctx.restore();
}

/** Jazz trio musician bust with instrument (trumpet, sax, or drum). */
export function drawMusician(ctx: Ctx, x: number, y: number, kind: 0 | 1 | 2, scale: number, time: number) {
  const v = CROWD[(kind + 2) % CROWD.length];
  const lw = 3 / scale;
  const iw = 1.6 / scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, -scale);
  const beat = Math.abs(Math.sin(time * 0.13 + kind));
  ctx.translate(0, beat * 4);
  // standing body
  hose(ctx, [-10, 70], [-12, 36], [-12, 4], 15, "#22232a", lw);
  hose(ctx, [10, 70], [12, 36], [12, 4], 15, "#22232a", lw);
  inked(ctx, (c) => blobPath(c, [[-28, 66], [28, 66], [26, 130], [0, 140], [-26, 130]], 0.3), v.coat, lw);
  ctx.save();
  ctx.translate(0, 128);
  face(ctx, v, lw, iw, -1, time);
  ctx.restore();
  if (kind === 2) {
    inked(ctx, (c) => ellipsePath(c, 0, 60, 34, 26), "#f2ead8", lw);
    line(ctx, (c) => ellipsePath(c, 0, 60, 26, 18), iw, "#7c2532");
    inked(ctx, (c) => ellipsePath(c, 34, 112, 22, 5), "#c99a3e", lw * 0.7);
  } else {
    const ang = kind === 0 ? 0.25 : -0.6;
    ctx.save();
    ctx.translate(-14, 146);
    ctx.rotate(ang);
    inked(ctx, (c) => blobPath(c, [[0, 0], [-46, 4], [-58, 16], [-62, -12], [-46, -4], [0, -6]], 0.2), "#d4a33e", lw * 0.8);
    ctx.restore();
  }
  ctx.restore();
}
