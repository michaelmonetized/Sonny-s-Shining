/**
 * Sonny — code-drawn rig traced over art/reference/sonny-animation-sheet.jpeg frames, coloured
 * from sonny-color-turnaround.jpeg. Coordinates are authored in the sheet-tile frame used by
 * `web/scripts/sprite-sheet.ts` (tile 440 tall, y up from the shoe soles) so the onion-skin
 * overlay can sit the rig directly on the plate frame.
 */
import { blobPath, ellipsePath, flat, hose, inked, line, type Ctx, type Pt } from "./ink";
import { INK, SONNY as C } from "./palette";

export type SonnyView = "front" | "back" | "side";
export type SonnyAction = "idle" | "walk" | "light" | "heavy" | "towel" | "hold" | "throw" | "hurt" | "dodge";

export interface SonnyDraw {
  view: SonnyView;
  /** side view only: +1 faces right, -1 faces left (drawn by mirroring; no text on the side view) */
  dir: 1 | -1;
  action: SonnyAction;
  /** walk/run cycle phase in radians */
  phase: number;
  /** action progress 0..1 */
  t: number;
  /** idle breathing time in frames */
  time: number;
  /** height in screen px of the standing figure (plate tile = 440) */
  height: number;
}

const TILE_H = 440;

/** anchor x (between the feet) per view in tile coordinates */
const ANCHOR: Record<SonnyView, number> = { front: 128, back: 118, side: 104 };

/** Visible outline widths in screen px (art contract: contour 4, interior 2). */
const OUT_PX = 3.6;
const IN_PX = 2;

export function drawSonny(ctx: Ctx, x: number, y: number, d: SonnyDraw) {
  const s = d.height / TILE_H;
  const lw = OUT_PX / s;
  const iw = IN_PX / s;
  ctx.save();
  ctx.translate(x, y);
  // squash & stretch idle (rubber-hose breathing), anchored at the soles
  const breathe = d.action === "idle" ? Math.sin(d.time * 0.08) * 0.018 : 0;
  const mirror = d.view === "side" && d.dir < 0 ? -1 : 1;
  ctx.scale(s * mirror * (1 - breathe), -s * (1 + breathe));
  ctx.translate(-ANCHOR[d.view], 0);
  if (d.action === "dodge") {
    ctx.translate(ANCHOR[d.view], 120);
    ctx.rotate(-0.5 * Math.sin(Math.PI * Math.min(1, d.t)));
    ctx.translate(-ANCHOR[d.view], -120);
  }
  if (d.view === "front") drawFront(ctx, d, lw, iw);
  else if (d.view === "back") drawBack(ctx, d, lw, iw);
  else drawSide(ctx, d, lw, iw);
  ctx.restore();
}

/* ------------------------------------------------------------------ parts */

function glove(ctx: Ctx, x: number, y: number, r: number, angle: number, lw: number, iw: number, fist = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // cuff
  inked(ctx, (c) => blobPath(c, [[-r * 0.9, -r * 0.2], [-r * 0.3, -r * 0.75], [r * 0.15, -r * 0.55], [-r * 0.35, r * 0.25]]), C.glove, lw);
  if (fist) {
    inked(ctx, (c) => blobPath(c, [[-r * 0.2, -r * 0.6], [r * 0.7, -r * 0.7], [r * 1.05, 0], [r * 0.75, r * 0.7], [0, r * 0.75], [-r * 0.45, 0.1 * r]]), C.glove, lw);
    line(ctx, (c) => {
      c.moveTo(r * 0.55, -r * 0.55);
      c.quadraticCurveTo(r * 0.85, -r * 0.1, r * 0.6, r * 0.2);
      c.moveTo(r * 0.3, r * 0.6);
      c.quadraticCurveTo(r * 0.7, r * 0.35, r * 0.75, r * 0.05);
    }, iw);
  } else {
    // open four-fingered glove
    inked(ctx, (c) =>
      blobPath(c, [
        [-r * 0.2, -r * 0.6], [r * 0.6, -r * 0.8], [r * 1.5, -r * 0.65], [r * 1.25, -r * 0.3], [r * 1.65, -r * 0.1],
        [r * 1.3, r * 0.2], [r * 1.5, r * 0.55], [r * 1.0, r * 0.55], [r * 0.9, r * 0.95], [r * 0.2, r * 0.75], [-r * 0.4, r * 0.2],
      ]), C.glove, lw);
  }
  line(ctx, (c) => {
    c.moveTo(-r * 0.15, -r * 0.45);
    c.lineTo(-r * 0.05, r * 0.1);
  }, iw);
  ctx.restore();
}

function shoe(ctx: Ctx, x: number, y: number, toe: 1 | -1, lw: number, iw: number, soleUp = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(toe, 1);
  if (soleUp) {
    inked(ctx, (c) => blobPath(c, [[-30, 4], [-10, 30], [30, 34], [44, 14], [28, -6], [-18, -10]]), INK, lw);
    flat(ctx, (c) => ellipsePath(c, -14, 8, 12, 10, 0.3), C.cream);
    ctx.restore();
    return;
  }
  // big rounded saddle shoe: cream toe + heel, oxblood saddle
  inked(ctx, (c) => blobPath(c, [[-34, 2], [-36, 22], [-12, 34], [16, 32], [42, 22], [46, 6], [30, -2], [-20, -3]]), C.cream, lw);
  flat(ctx, (c) => blobPath(c, [[-12, 0], [-14, 30], [8, 34], [12, 0]]), C.shoe);
  line(ctx, (c) => {
    c.moveTo(-34, 4);
    c.lineTo(44, 4);
  }, iw * 1.4);
  line(ctx, (c) => {
    c.moveTo(-6, 24);
    c.lineTo(4, 26);
    c.moveTo(-5, 18);
    c.lineTo(5, 20);
  }, iw, C.cream);
  ctx.restore();
}

function towelCloth(ctx: Ctx, pts: readonly Pt[], lw: number, iw: number) {
  inked(ctx, (c) => blobPath(c, pts, 0.25), C.towel, lw);
  // frayed edge darker tone + # stitches (plate detail)
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  line(ctx, (c) => {
    c.moveTo(cx - 6, cy - 4);
    c.lineTo(cx + 6, cy - 2);
    c.moveTo(cx - 6, cy + 4);
    c.lineTo(cx + 6, cy + 6);
    c.moveTo(cx - 3, cy + 9);
    c.lineTo(cx - 1, cy - 9);
    c.moveTo(cx + 3, cy + 10);
    c.lineTo(cx + 5, cy - 8);
  }, iw);
}

/** Head in profile facing +x. (0,0) = top of the neck. */
function headProfile(ctx: Ctx, lw: number, iw: number, mood: "smug" | "hurt" | "grit" = "smug", earSwing = 0) {
  // far ear peeks under the jaw
  inked(ctx, (c) => blobPath(c, [[46, 30], [62, 22], [64, -14], [52, -26], [40, -8]]), C.ear, lw);
  const outline: Pt[] = [
    [-4, 70], [4, 102], [28, 120], [54, 114], [72, 96], [90, 70], [108, 52], [106, 34], [86, 24], [60, 12], [30, 6], [6, 22], [-6, 46],
  ];
  inked(ctx, (c) => blobPath(c, outline, 0.45), C.skin, lw);
  // cream muzzle (no ink line on the plate: colour split clipped to the head)
  ctx.save();
  ctx.beginPath();
  blobPath(ctx, outline, 0.45);
  ctx.clip();
  flat(ctx, (c) => blobPath(c, [[26, -4], [28, 50], [50, 64], [74, 76], [126, 64], [126, -4]], 0.2), C.cream);
  flat(ctx, (c) => blobPath(c, [[-8, 60], [0, 104], [14, 112], [8, 70]], 0.3), C.skinShade);
  ctx.restore();
  // nose
  inked(ctx, (c) => ellipsePath(c, 104, 42, 10, 8, -0.2), C.nose, lw * 0.6);
  flat(ctx, (c) => ellipsePath(c, 101, 46, 3.5, 2, -0.3), "#6b6b6b");
  // mouth + tooth + tongue
  if (mood === "hurt") {
    line(ctx, (c) => {
      c.moveTo(96, 26);
      c.quadraticCurveTo(76, 34, 58, 24);
    }, iw * 1.3);
  } else {
    line(ctx, (c) => {
      c.moveTo(98, 30);
      c.quadraticCurveTo(80, 18, 56, 26);
      c.quadraticCurveTo(50, 30, 48, 38);
    }, iw * 1.3);
    inked(ctx, (c) => blobPath(c, [[66, 22], [72, 21], [71, 15], [67, 15]]), "#ffffff", iw * 0.5);
    if (mood === "smug") inked(ctx, (c) => blobPath(c, [[56, 25], [62, 22], [62, 14], [57, 15]]), C.tongue, iw * 0.5);
  }
  // freckles + whisker stubble
  flat(ctx, (c) => {
    ellipsePath(c, 86, 40, 1.8, 1.8);
    ellipsePath(c, 91, 37, 1.8, 1.8);
    ellipsePath(c, 82, 35, 1.8, 1.8);
  }, INK);
  // eyes: heavy lids (plate trait)
  for (const [ex, ey, rx, ry] of [[64, 74, 9.5, 12], [81, 72, 8, 10.5]] as const) {
    inked(ctx, (c) => ellipsePath(c, ex, ey, rx, ry), C.eye, iw * 0.9);
    if (mood === "hurt") {
      line(ctx, (c) => {
        c.moveTo(ex - 5, ey - 5);
        c.lineTo(ex + 5, ey + 5);
        c.moveTo(ex - 5, ey + 5);
        c.lineTo(ex + 5, ey - 5);
      }, iw * 1.2);
    } else {
      flat(ctx, (c) => ellipsePath(c, ex + 3, ey - 4, rx * 0.42, ry * 0.42), INK);
      // lid covers the top half
      ctx.save();
      ctx.beginPath();
      ellipsePath(ctx, ex, ey, rx, ry);
      ctx.clip();
      flat(ctx, (c) => c.rect(ex - rx - 2, ey + (mood === "grit" ? -1 : -3), rx * 2 + 4, ry * 2 + 4), C.skin);
      ctx.restore();
      line(ctx, (c) => {
        c.moveTo(ex - rx, ey + (mood === "grit" ? -1 : -3));
        c.lineTo(ex + rx, ey + (mood === "grit" ? 1 : -2));
      }, iw * 1.2);
    }
  }
  // brows
  line(ctx, (c) => {
    c.moveTo(50, 90);
    c.quadraticCurveTo(62, 100, 72, 94);
    c.moveTo(76, 92);
    c.quadraticCurveTo(86, 94, 92, 84);
  }, iw * 1.7);
  // near ear hangs from the back of the skull
  ctx.save();
  ctx.translate(6, 92);
  ctx.rotate(earSwing);
  inked(ctx, (c) => blobPath(c, [[-4, 6], [16, 2], [20, -50], [14, -100], [-2, -110], [-16, -92], [-14, -40]], 0.45), C.ear, lw);
  flat(ctx, (c) => blobPath(c, [[2, -60], [12, -66], [10, -92], [0, -98], [-8, -84]], 0.4), C.earShade);
  ctx.restore();
}

/** Back of the head (back view). (0,0) = top of the neck. */
function headBack(ctx: Ctx, lw: number, swing: number) {
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(side * 24, 92);
    ctx.rotate(side * 0.06 + swing * side);
    inked(ctx, (c) => blobPath(c, [[side * -6, 6], [side * 14, 4], [side * 20, -46], [side * 14, -86], [side * -2, -90], [side * -12, -60], [side * -10, -20]], 0.45), C.ear, lw);
    ctx.restore();
  }
  inked(ctx, (c) => blobPath(c, [[-30, 60], [-30, 100], [-12, 122], [12, 122], [30, 100], [30, 60], [14, 30], [-14, 30]], 0.5), C.skin, lw);
  flat(ctx, (c) => blobPath(c, [[10, 40], [26, 64], [26, 100], [16, 110], [18, 70]], 0.4), C.skinShade);
}

function neck(ctx: Ctx, a: Pt, b: Pt, lw: number) {
  hose(ctx, a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, 24, C.skin, lw);
}

/* ------------------------------------------------------------------ views */

function drawFront(ctx: Ctx, d: SonnyDraw, lw: number, iw: number) {
  const walking = d.action === "walk";
  const ph = d.phase;
  const bob = walking ? Math.abs(Math.sin(ph)) * 8 : 0;
  const lLift = walking ? Math.max(0, Math.sin(ph)) * 26 : 0;
  const rLift = walking ? Math.max(0, -Math.sin(ph)) * 26 : 0;
  const armsUp = d.action === "towel" || d.action === "hold";
  const punch = d.action === "light" || d.action === "heavy" || d.action === "throw";
  const hurt = d.action === "hurt";

  ctx.save();
  ctx.translate(0, bob);
  // legs (slacks tubes) + cuffs
  const lHip: Pt = [106, 196];
  const rHip: Pt = [160, 196];
  const lAnk: Pt = [84, 52 + lLift];
  const rAnk: Pt = [174, 56 + rLift];
  hose(ctx, lHip, [96, 124 + lLift / 2], lAnk, 50, C.slacks, lw);
  hose(ctx, rHip, [168, 124 + rLift / 2], rAnk, 50, C.slacks, lw);
  line(ctx, (c) => {
    c.moveTo(116, 150);
    c.quadraticCurveTo(112, 110, 100, 70);
  }, iw, C.slacksShade);
  for (const [ax, ay] of [lAnk, rAnk]) {
    inked(ctx, (c) => blobPath(c, [[ax - 28, ay - 14], [ax + 28, ay - 14], [ax + 28, ay + 8], [ax - 28, ay + 8]], 0.1), C.slacks, lw);
    line(ctx, (c) => {
      c.moveTo(ax - 26, ay - 3);
      c.lineTo(ax + 26, ay - 3);
    }, iw);
  }
  ctx.restore();
  shoe(ctx, 70, 18 + lLift, -1, lw, iw);
  shoe(ctx, 184, 20 + rLift, 1, lw, iw);

  ctx.save();
  ctx.translate(0, bob);
  // towel hanging at his left hip (viewer left), in front of the leg
  if (!armsUp) {
    const sw = walking ? Math.sin(ph * 2) * 6 : Math.sin(d.time * 0.05) * 3;
    towelCloth(ctx, [[54, 212], [82, 206], [84, 160], [80 + sw, 112], [70 + sw, 124], [64 + sw, 106], [56 + sw, 122], [46 + sw, 110], [44, 150]], lw, iw);
  }
  // waistband
  inked(ctx, (c) => blobPath(c, [[80, 194], [188, 194], [188, 214], [80, 214]], 0.1), C.slacks, lw);
  // shirt
  inked(ctx, (c) =>
    blobPath(c, [
      [112, 302], [80, 294], [50, 284], [48, 252], [84, 256], [84, 208], [188, 208], [184, 256], [210, 250], [206, 286], [186, 296], [160, 302], [136, 294],
    ], 0.15), C.cream, lw);
  flat(ctx, (c) => blobPath(c, [[150, 210], [186, 210], [182, 262], [168, 268]], 0.2), C.creamShade);
  // sleeve piping (burgundy) + collar
  line(ctx, (c) => {
    c.moveTo(50, 262);
    c.lineTo(84, 266);
    c.moveTo(184, 264);
    c.lineTo(209, 260);
  }, iw * 3, C.burgundy);
  inked(ctx, (c) => blobPath(c, [[110, 304], [136, 296], [128, 280]], 0.1), C.burgundy, iw);
  inked(ctx, (c) => blobPath(c, [[162, 304], [136, 296], [146, 280]], 0.1), C.burgundy, iw);
  // placket + buttons
  line(ctx, (c) => {
    c.moveTo(137, 292);
    c.lineTo(137, 210);
  }, iw);
  flat(ctx, (c) => {
    for (const by of [282, 262, 242, 222]) ellipsePath(c, 131, by, 3, 3);
  }, INK);
  // pocket + "Sonny" script (never mirrored: front view is never flipped)
  inked(ctx, (c) => blobPath(c, [[150, 272], [176, 272], [176, 250], [150, 250]], 0.15), C.cream, iw * 0.8);
  line(ctx, (c) => {
    c.moveTo(150, 272);
    c.lineTo(176, 272);
  }, iw * 2.2, C.burgundy);
  ctx.save();
  ctx.translate(163, 282);
  ctx.scale(1, -1);
  ctx.fillStyle = INK;
  ctx.font = "italic bold 12px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("Sonny", 0, 4);
  ctx.restore();
  // suspenders
  line(ctx, (c) => {
    c.moveTo(104, 296);
    c.lineTo(108, 212);
    c.moveTo(168, 296);
    c.lineTo(164, 212);
  }, iw * 3.2, C.susp);

  // arms
  if (armsUp) {
    // towel stretched overhead between both gloves (catch stance)
    hose(ctx, [62, 262], [30, 320], [60, 380], 17, C.skin, lw);
    hose(ctx, [196, 262], [232, 320], [204, 380], 17, C.skin, lw);
    if (d.action === "towel") {
      towelCloth(ctx, [[58, 392], [206, 392], [212, 372], [200, 360], [130, 366], [64, 360], [52, 372]], lw, iw);
    }
    glove(ctx, 58, 384, 15, Math.PI / 2, lw, iw);
    glove(ctx, 206, 384, 15, Math.PI / 2, lw, iw);
  } else if (punch) {
    const ext = Math.sin(Math.PI * Math.min(1, d.t));
    hose(ctx, [62, 262], [24, 226], [70, 206], 17, C.skin, lw);
    glove(ctx, 72, 204, 15, -0.3, lw, iw);
    // punching arm comes toward the camera: glove grows
    hose(ctx, [196, 262], [214, 236 - ext * 20], [186, 200 - ext * 50], 17, C.skin, lw);
    glove(ctx, 186, 196 - ext * 50, 15 + ext * 9, -1.2, lw, iw, d.action !== "throw");
  } else {
    const sw = walking ? Math.sin(ph) * 10 : 0;
    // akimbo: fists on hips (plate idle)
    hose(ctx, [62, 262], [-14 - sw * 0.3, 232], [72, 206], 17, C.skin, lw);
    hose(ctx, [196, 262], [244 + sw * 0.3, 232], [184, 206], 17, C.skin, lw);
    glove(ctx, 72, 204, 15, -0.4, lw, iw);
    glove(ctx, 184, 204, 15, Math.PI + 0.4, lw, iw);
  }

  // neck + head (turned in profile, as on the sheet's front turnaround)
  neck(ctx, [136, 296], [138, 324], lw);
  ctx.save();
  ctx.translate(132, 318);
  if (hurt) ctx.rotate(0.25);
  else ctx.rotate(Math.sin(d.time * 0.05) * 0.02);
  headProfile(ctx, lw, iw, hurt ? "hurt" : punch ? "grit" : "smug", walking ? Math.sin(ph) * 0.08 : 0);
  ctx.restore();
  ctx.restore();
}

function drawBack(ctx: Ctx, d: SonnyDraw, lw: number, iw: number) {
  const walking = d.action === "walk";
  const ph = d.phase;
  const bob = walking ? Math.abs(Math.sin(ph)) * 8 : 0;
  const lLift = walking ? Math.max(0, Math.sin(ph)) * 34 : 0;
  const rLift = walking ? Math.max(0, -Math.sin(ph)) * 34 : 0;
  const armsUp = d.action === "towel" || d.action === "hold";
  ctx.save();
  ctx.translate(0, bob);
  const lAnk: Pt = [92, 50 + lLift];
  const rAnk: Pt = [150, 50 + rLift];
  hose(ctx, [98, 200], [94, 120], lAnk, 50, C.slacks, lw);
  hose(ctx, [148, 200], [152, 120], rAnk, 50, C.slacks, lw);
  for (const [ax, ay] of [lAnk, rAnk]) {
    inked(ctx, (c) => blobPath(c, [[ax - 27, ay - 12], [ax + 27, ay - 12], [ax + 27, ay + 8], [ax - 27, ay + 8]], 0.1), C.slacks, lw);
  }
  ctx.restore();
  // heels toward camera; a lifted foot shows its sole
  for (const [x, lift] of [[92, lLift], [150, rLift]] as const) {
    if (lift > 12) shoe(ctx, x, 24 + lift + bob, 1, lw, iw, true);
    else {
      inked(ctx, (c) => blobPath(c, [[x - 28, 0], [x - 30, 24], [x, 34], [x + 30, 24], [x + 28, 0]], 0.3), C.cream, lw);
      flat(ctx, (c) => c.rect(x - 29, 10, 58, 12), C.shoe);
    }
  }
  ctx.save();
  ctx.translate(0, bob);
  // thin caramel tail + towel (plate: separate, both hang at the back)
  const sw = walking ? Math.sin(ph) * 14 : Math.sin(d.time * 0.05) * 4;
  hose(ctx, [124, 196], [128 + sw, 150], [146 + sw * 1.4, 108], 9, C.skin, lw);
  inked(ctx, (c) => blobPath(c, [[60, 214], [190, 214], [190, 194], [60, 194]], 0.1), C.slacks, lw);
  // back pockets
  line(ctx, (c) => {
    c.moveTo(80, 186);
    c.quadraticCurveTo(96, 176, 112, 186);
    c.moveTo(134, 186);
    c.quadraticCurveTo(150, 176, 166, 186);
  }, iw, C.slacksShade);
  if (!armsUp) towelCloth(ctx, [[150, 214], [184, 210], [190, 160], [196 + sw * 0.5, 116], [184, 126], [178, 110], [170, 124], [160, 112], [154, 150]], lw, iw);
  inked(ctx, (c) =>
    blobPath(c, [[96, 300], [60, 294], [36, 284], [34, 250], [66, 254], [64, 210], [188, 210], [186, 254], [200, 250], [202, 284], [180, 294], [146, 300], [120, 296]], 0.15), C.cream, lw);
  flat(ctx, (c) => blobPath(c, [[66, 214], [100, 214], [92, 262], [70, 258]], 0.2), C.creamShade);
  line(ctx, (c) => {
    c.moveTo(36, 260);
    c.lineTo(66, 264);
    c.moveTo(186, 264);
    c.lineTo(201, 260);
  }, iw * 3, C.burgundy);
  // single suspender strap (plate back view) + clip
  line(ctx, (c) => {
    c.moveTo(150, 298);
    c.lineTo(124, 214);
  }, iw * 3.4, C.susp);
  inked(ctx, (c) => blobPath(c, [[118, 222], [130, 222], [130, 212], [118, 212]], 0.1), "#8b8b85", iw * 0.6);
  if (armsUp) {
    hose(ctx, [48, 262], [20, 320], [52, 380], 17, C.skin, lw);
    hose(ctx, [192, 262], [222, 320], [190, 380], 17, C.skin, lw);
    if (d.action === "towel") towelCloth(ctx, [[50, 392], [192, 392], [198, 372], [186, 360], [120, 366], [56, 360], [44, 372]], lw, iw);
    glove(ctx, 50, 384, 15, Math.PI / 2, lw, iw);
    glove(ctx, 192, 384, 15, Math.PI / 2, lw, iw);
  } else {
    const as = walking ? Math.sin(ph) * 14 : 0;
    const punch = d.action === "light" || d.action === "heavy" || d.action === "throw";
    hose(ctx, [46, 262], [36, 210], [36 + as, 164 + (punch ? 30 : 0)], 17, C.skin, lw);
    hose(ctx, [194, 262], [202, 210], [196 - as, 164 + (punch ? 60 : 0)], 17, C.skin, lw);
    glove(ctx, 36 + as, 158 + (punch ? 30 : 0), 14, -Math.PI / 2, lw, iw);
    glove(ctx, 196 - as, 158 + (punch ? 60 : 0), 14, -Math.PI / 2, lw, iw);
  }
  neck(ctx, [118, 294], [116, 326], lw);
  ctx.save();
  ctx.translate(116, 318);
  headBack(ctx, lw, walking ? Math.sin(ph) * 0.06 : 0);
  ctx.restore();
  ctx.restore();
}

function legPts(hip: Pt, thigh: number, shin: number, len = 80): [Pt, Pt] {
  const knee: Pt = [hip[0] + Math.sin(thigh) * len, hip[1] - Math.cos(thigh) * len];
  const ankle: Pt = [knee[0] + Math.sin(shin) * len, knee[1] - Math.cos(shin) * len];
  return [knee, ankle];
}

/** Side view facing +x, traced from the sheet's side-right idle (top row, 6th figure). */
function drawSide(ctx: Ctx, d: SonnyDraw, lw: number, iw: number) {
  const running = d.action === "walk";
  const ph = d.phase;
  const heavy = d.action === "heavy";
  const light = d.action === "light" || d.action === "throw";
  const armsUp = d.action === "towel" || d.action === "hold";
  const hurt = d.action === "hurt";
  const ext = Math.sin(Math.PI * Math.min(1, d.t));
  const lean = running ? 0.3 : heavy ? 0.2 + ext * 0.45 : hurt ? -0.18 : light ? 0.12 : 0;
  const bob = running ? Math.abs(Math.sin(ph)) * 12 : 0;
  const drop = heavy ? ext * 34 : 0;
  const hip: Pt = [96, 200 + bob - drop];

  let fThigh = 0.06;
  let fShin = 0;
  let bThigh = -0.08;
  let bShin = -0.02;
  if (running) {
    fThigh = Math.sin(ph) * 0.85;
    fShin = fThigh - 0.15 - Math.max(0, -Math.cos(ph)) * 1.25;
    bThigh = -Math.sin(ph) * 0.85;
    bShin = bThigh - 0.15 - Math.max(0, Math.cos(ph)) * 1.25;
  } else if (heavy) {
    fThigh = 0.55 + ext * 0.45;
    fShin = 0.05;
    bThigh = -0.55 - ext * 0.45;
    bShin = -0.9 - ext * 0.5;
  } else if (light) {
    fThigh = 0.3;
    bThigh = -0.25;
    bShin = -0.2;
  }
  const len = 76;
  const [bKnee, bAnk] = legPts(hip, bThigh, bShin, len);
  const [fKnee, fAnk] = legPts(hip, fThigh, fShin, len);
  const groundL = (a: Pt) => Math.max(16, a[1] - 34);

  // thin caramel tail + towel behind
  const wave = Math.sin(d.time * 0.3) * 8;
  const trail = running ? 1 : heavy ? 0.7 : 0.15;
  hose(ctx, [60, 196 - drop], [30 - trail * 30, 170 - drop + trail * 20], [8 - trail * 50, 96 + trail * 100 - drop], 9, C.skin, lw);
  if (!armsUp)
    towelCloth(ctx, [[58, 214 - drop], [66, 194 - drop], [40 - 70 * trail, 196 + wave * trail - drop - (1 - trail) * 6], [-20 * trail + 30 * (1 - trail), 214 + wave - (1 - trail) * 100 - drop], [10 * trail + 48 * (1 - trail), 200 - (1 - trail) * 92 - drop], [52, 170 - drop]], lw, iw);

  // far leg + shoe
  hose(ctx, hip, bKnee, bAnk, 44, "#363732", lw);
  shoe(ctx, bAnk[0] + 4, groundL(bAnk), 1, lw, iw, running && bAnk[1] > 60);

  // far arm (behind the torso)
  ctx.save();
  ctx.translate(hip[0], hip[1]);
  ctx.rotate(-lean);
  ctx.translate(-hip[0], -hip[1]);
  const armSw = running ? Math.sin(ph) : 0;
  const bSh: Pt = [100, 282];
  const bHand: Pt = armsUp ? [80, 386] : heavy ? [10 - ext * 40, 262 + ext * 30] : running ? [100 - armSw * 70, 214 + Math.abs(armSw) * 30] : [118, 150];
  hose(ctx, bSh, [(bSh[0] + bHand[0]) / 2 - 16, (bSh[1] + bHand[1]) / 2], bHand, 16, C.skinShade, lw);
  glove(ctx, bHand[0], bHand[1], 14, armsUp ? Math.PI / 2 : -Math.PI / 2, lw, iw, !heavy);
  ctx.restore();

  // near leg + cuff + shoe
  hose(ctx, hip, fKnee, fAnk, 46, C.slacks, lw);
  inked(ctx, (c) => blobPath(c, [[fAnk[0] - 25, fAnk[1] - 12], [fAnk[0] + 25, fAnk[1] - 12], [fAnk[0] + 25, fAnk[1] + 10], [fAnk[0] - 25, fAnk[1] + 10]], 0.1), C.slacks, lw);
  line(ctx, (c) => {
    c.moveTo(fAnk[0] - 23, fAnk[1] - 1);
    c.lineTo(fAnk[0] + 23, fAnk[1] - 1);
  }, iw);
  shoe(ctx, fAnk[0] + 14, groundL(fAnk), 1, lw, iw);

  ctx.save();
  ctx.translate(hip[0], hip[1]);
  ctx.rotate(-lean);
  ctx.translate(-hip[0], -hip[1]);
  // torso in profile: narrow, belly forward (plate)
  inked(ctx, (c) => blobPath(c, [[60, 210], [128, 210], [134, 246], [130, 286], [112, 302], [82, 302], [60, 288], [54, 250]], 0.35), C.cream, lw);
  flat(ctx, (c) => blobPath(c, [[62, 212], [86, 212], [80, 270], [60, 262]], 0.3), C.creamShade);
  inked(ctx, (c) => blobPath(c, [[56, 214], [132, 214], [132, 196], [56, 196]], 0.1), C.slacks, lw);
  line(ctx, (c) => {
    c.moveTo(66, 192);
    c.quadraticCurveTo(78, 180, 92, 190);
  }, iw, C.slacksShade);
  line(ctx, (c) => {
    c.moveTo(112, 298);
    c.lineTo(106, 214);
  }, iw * 3.2, C.susp);
  inked(ctx, (c) => blobPath(c, [[100, 222], [112, 222], [112, 212], [100, 212]], 0.1), "#8b8b85", iw * 0.6);
  inked(ctx, (c) => blobPath(c, [[96, 304], [124, 300], [116, 284]], 0.1), C.burgundy, iw);
  // near sleeve + arm
  inked(ctx, (c) => blobPath(c, [[60, 290], [92, 292], [96, 250], [62, 246]], 0.3), C.cream, lw);
  line(ctx, (c) => {
    c.moveTo(62, 254);
    c.lineTo(96, 258);
  }, iw * 3, C.burgundy);
  const fSh: Pt = [78, 256];
  let fHand: Pt;
  if (armsUp) fHand = [140, 388];
  else if (light) fHand = [130 + ext * 120, 252 + ext * 6];
  else if (heavy) fHand = [150 + ext * 80, 150 - ext * 50];
  else if (running) fHand = [96 + armSw * 80, 214 + Math.abs(armSw) * 34];
  else fHand = [62, 138];
  hose(ctx, fSh, [(fSh[0] + fHand[0]) / 2 - 14, (fSh[1] + fHand[1]) / 2 + 6], fHand, 17, C.skin, lw);
  if (armsUp && d.action === "towel") towelCloth(ctx, [[74, 400], [148, 400], [154, 380], [112, 372], [72, 378]], lw, iw);
  glove(ctx, fHand[0], fHand[1], light ? 15 + ext * 3 : 15, armsUp ? Math.PI / 2 : light ? 0 : -Math.PI / 2, lw, iw, d.action !== "throw");
  // head (plate: larger, long snout)
  neck(ctx, [110, 296], [116, 326], lw);
  ctx.save();
  ctx.translate(108, 318);
  ctx.rotate(hurt ? 0.35 : running ? -0.14 : light ? -0.08 : 0);
  ctx.scale(1.1, 1.1);
  headProfile(ctx, lw / 1.1, iw / 1.1, hurt ? "hurt" : light || heavy ? "grit" : "smug", running ? -1.25 + Math.sin(ph * 2) * 0.15 : -0.08);
  ctx.restore();
  ctx.restore();
}
