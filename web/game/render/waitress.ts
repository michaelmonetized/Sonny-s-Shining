/**
 * Waitress (ensemble plate #1): black-cat maid, cream face mask, pie-cut eyes, white cap,
 * apron with ruffle, puffed sleeves, white gloves, black stockings, broom.
 * Local coords: y up from the soles, x centred, 400 units tall.
 */
import { blobPath, ellipsePath, flat, hose, inked, line, type Ctx } from "./ink";
import { INK, WAITRESS as W } from "./palette";

export type WaitressPose = "walk" | "windup" | "swing" | "throwWind" | "hurt" | "ko" | "idle";

export interface WaitressDraw {
  view: "front" | "back" | "side";
  dir: 1 | -1;
  pose: WaitressPose;
  phase: number;
  t: number;
  time: number;
  height: number;
  hitFlash?: number;
  recoilDir?: 1 | -1;
}

const H = 400;

function pieEye(ctx: Ctx, x: number, y: number, look: number, iw: number) {
  inked(ctx, (c) => ellipsePath(c, x, y, 11, 16), "#ffffff", iw * 0.8);
  // pie-cut pupil: black oval with a wedge removed (1930s eye)
  ctx.beginPath();
  ctx.moveTo(x + look * 3, y - 2);
  ctx.ellipse(x + look * 3, y - 2, 6.5, 11, 0, 0.35, Math.PI * 2 - 0.35 + 0.0001);
  ctx.closePath();
  ctx.fillStyle = INK;
  ctx.fill();
  line(ctx, (c) => {
    c.moveTo(x - 10, y + 15);
    c.lineTo(x - 15, y + 21);
    c.moveTo(x - 4, y + 17);
    c.lineTo(x - 6, y + 24);
  }, iw);
}

function broom(ctx: Ctx, a: [number, number], b: [number, number], lw: number, iw: number) {
  hose(ctx, a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, 7, W.broom, lw * 0.8);
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  ctx.save();
  ctx.translate(b[0], b[1]);
  ctx.rotate(ang - Math.PI / 2);
  inked(ctx, (c) => blobPath(c, [[-10, 0], [10, 0], [26, 54], [0, 62], [-26, 54]], 0.3), W.straw, lw);
  flat(ctx, (c) => blobPath(c, [[-6, 4], [4, 4], [8, 54], [-12, 56]], 0.3), W.strawShade);
  line(ctx, (c) => {
    for (const x of [-14, -6, 2, 10, 18]) {
      c.moveTo(x * 0.4, 6);
      c.lineTo(x, 56);
    }
    c.moveTo(-12, 12);
    c.lineTo(12, 12);
  }, iw * 0.8);
  ctx.restore();
}

export function drawWaitress(ctx: Ctx, x: number, y: number, d: WaitressDraw) {
  const s = d.height / H;
  const lw = 3.4 / s;
  const iw = 1.8 / s;
  const hf = Math.max(0, Math.min(1, (d.hitFlash ?? 0) / 6));
  const jitter = hf > 0 ? Math.sin((d.hitFlash ?? 0) * 2.7) * hf * 7 : 0;
  const sx = 1 + hf * 0.16;
  const sy = 1 - hf * 0.14;
  ctx.save();
  ctx.translate(x + jitter, y);
  ctx.scale(s * (d.view === "side" ? d.dir : 1) * sx, -s * sy);
  if (d.pose === "ko") {
    ctx.translate(0, 40);
    ctx.rotate(-1.2 * Math.min(1, d.t * 2));
    ctx.translate(0, -40);
  } else if (hf > 0 || d.pose === "hurt") {
    const leanDir = d.recoilDir ?? 1;
    const tilt = hf * 0.18 * leanDir + (d.pose === "hurt" ? 0.08 * leanDir : 0);
    ctx.translate(0, 120);
    ctx.rotate(tilt);
    ctx.translate(0, -120);
  }
  const walking = d.pose === "walk";
  const ph = d.phase;
  const bob = walking ? Math.abs(Math.sin(ph)) * 10 : Math.sin(d.time * 0.09) * 2;
  const back = d.view === "back";
  const side = d.view === "side";
  const fx = side ? 14 : 0;

  // tail (behind unless back view)
  const tailSw = Math.sin(d.time * 0.12) * 14;
  if (!back) hose(ctx, [10, 180 + bob], [56 + tailSw, 210], [44 + tailSw, 262], 9, W.fur, lw);

  // legs: black stockings + pumps
  const lLift = walking ? Math.max(0, Math.sin(ph)) * 20 : 0;
  const rLift = walking ? Math.max(0, -Math.sin(ph)) * 20 : 0;
  hose(ctx, [-16, 130 + bob], [-18, 80], [-22, 22 + lLift], 15, W.fur, lw);
  hose(ctx, [16, 130 + bob], [18, 80], [22, 22 + rLift], 15, W.fur, lw);
  inked(ctx, (c) => ellipsePath(c, -26, 12 + lLift, 16, 9), W.dress, lw);
  inked(ctx, (c) => ellipsePath(c, 26, 12 + rLift, 16, 9), W.dress, lw);

  ctx.save();
  ctx.translate(0, bob);
  // skirt + petticoat ruffle
  inked(ctx, (c) => blobPath(c, [[-30, 208], [30, 208], [72, 118], [40, 108], [0, 112], [-40, 108], [-72, 118]], 0.3), W.dress, lw);
  line(ctx, (c) => {
    for (let i = -3; i <= 3; i++) {
      c.moveTo(i * 20 - 10, 114);
      c.quadraticCurveTo(i * 20, 100, i * 20 + 10, 114);
    }
  }, iw * 2.4, W.apron);
  if (!back) {
    inked(ctx, (c) => blobPath(c, [[-24, 204], [24, 204], [44, 128], [0, 122], [-44, 128]], 0.25), W.apron, lw * 0.8);
    flat(ctx, (c) => blobPath(c, [[10, 200], [24, 200], [40, 132], [18, 128]], 0.3), W.apronShade);
    line(ctx, (c) => {
      for (let i = -2; i <= 2; i++) {
        c.moveTo(i * 17 - 8, 128);
        c.quadraticCurveTo(i * 17, 118, i * 17 + 8, 128);
      }
    }, iw);
  } else {
    // apron bow at the back
    inked(ctx, (c) => blobPath(c, [[0, 212], [-30, 226], [-26, 196]], 0.3), W.apron, lw * 0.8);
    inked(ctx, (c) => blobPath(c, [[0, 212], [30, 226], [26, 196]], 0.3), W.apron, lw * 0.8);
  }
  // bodice + puffed sleeves + collar
  inked(ctx, (c) => blobPath(c, [[-28, 204], [28, 204], [30, 262], [0, 274], [-30, 262]], 0.3), W.dress, lw);
  if (!back) inked(ctx, (c) => blobPath(c, [[-13, 204], [13, 204], [12, 240], [-12, 240]], 0.2), W.apron, iw);

  // arms by pose
  const armL: [number, number] = [-34, 258];
  const armR: [number, number] = [34, 258];
  let handL: [number, number] = [-44, 196 - (walking ? Math.sin(ph) * 14 : 0)];
  let handR: [number, number] = [40, 200 + (walking ? Math.sin(ph) * 14 : 0)];
  let broomA: [number, number] | null = null;
  let broomB: [number, number] | null = null;
  const t = Math.min(1, d.t);
  if (d.pose === "windup") {
    handL = [-10, 340];
    handR = [14, 350];
    broomA = [0, 345];
    broomB = [-70 - t * 20, 420 + t * 10];
  } else if (d.pose === "swing") {
    handL = [40, 230];
    handR = [56, 220];
    broomA = [48, 226];
    broomB = [130, 120 - t * 30];
  } else if (d.pose === "throwWind") {
    handR = [40, 360];
  } else if (d.pose === "hurt" || d.pose === "ko") {
    handL = [-70, 300];
    handR = [70, 300];
  } else {
    broomA = [44, 210];
    broomB = [70, 40];
  }
  if (broomA && broomB && !back) broom(ctx, broomA, broomB, lw, iw);
  for (const [sh, hd] of [[armL, handL], [armR, handR]] as const) {
    hose(ctx, sh, [(sh[0] + hd[0]) / 2 + (sh[0] < 0 ? -12 : 12), (sh[1] + hd[1]) / 2], hd, 13, W.fur, lw);
    inked(ctx, (c) => ellipsePath(c, hd[0], hd[1], 13, 12), W.glove, lw * 0.8);
  }
  inked(ctx, (c) => ellipsePath(c, -34, 262, 17, 15), W.dress, lw);
  inked(ctx, (c) => ellipsePath(c, 34, 262, 17, 15), W.dress, lw);
  if (d.pose === "throwWind") {
    // silver serving tray held aloft
    inked(ctx, (c) => ellipsePath(c, 44, 372, 38, 10), "#c9c9c4", lw * 0.8);
    flat(ctx, (c) => ellipsePath(c, 38, 374, 26, 5), "#ededea");
  }
  if (broomA && broomB && back) broom(ctx, broomA, broomB, lw, iw);
  if (!back) inked(ctx, (c) => blobPath(c, [[-18, 272], [0, 262], [18, 272], [0, 280]], 0.3), W.apron, iw);

  // head
  ctx.save();
  ctx.translate(0, 0);
  const tilt = d.pose === "hurt" ? 0.25 : d.pose === "windup" ? -0.08 : Math.sin(d.time * 0.06) * 0.04;
  ctx.translate(0, 280);
  ctx.rotate(tilt);
  ctx.translate(0, -280);
  // ears
  for (const sx of [-1, 1] as const) {
    inked(ctx, (c) => blobPath(c, [[sx * 18, 368], [sx * 52, 414], [sx * 48, 360]], 0.2), W.fur, lw);
    if (!back) flat(ctx, (c) => blobPath(c, [[sx * 26, 370], [sx * 46, 400], [sx * 44, 366]], 0.2), W.innerEar);
  }
  inked(ctx, (c) => ellipsePath(c, 0, 330, 54, 50), W.fur, lw);
  flat(ctx, (c) => ellipsePath(c, -20, 350, 18, 12, -0.4), W.furHi);
  if (!back) {
    inked(ctx, (c) => blobPath(c, [[-40 + fx, 334], [-20 + fx, 356], [0 + fx, 346], [20 + fx, 356], [40 + fx, 334], [30 + fx, 298], [0 + fx, 284], [-30 + fx, 300]], 0.4), W.face, iw);
    const look = side ? 1 : 0;
    const hurt = d.pose === "hurt" || d.pose === "ko";
    if (hurt) {
      for (const ex of [-16, 16]) line(ctx, (c) => {
        c.moveTo(ex + fx - 8, 336);
        c.lineTo(ex + fx + 8, 324);
        c.moveTo(ex + fx - 8, 324);
        c.lineTo(ex + fx + 8, 336);
      }, iw * 1.6);
    } else {
      pieEye(ctx, -16 + fx, 330, look, iw);
      pieEye(ctx, 16 + fx, 330, look, iw);
    }
    inked(ctx, (c) => ellipsePath(c, fx, 309, 5, 3.5), W.innerEar, iw * 0.6);
    if (d.pose === "windup" || d.pose === "swing")
      inked(ctx, (c) => blobPath(c, [[-8 + fx, 300], [8 + fx, 300], [0 + fx, 290]], 0.3), W.mouth, iw);
    else line(ctx, (c) => {
      c.moveTo(-9 + fx, 301);
      c.quadraticCurveTo(fx, 294, 9 + fx, 301);
    }, iw * 1.2);
    // whiskers
    line(ctx, (c) => {
      c.moveTo(-14 + fx, 306);
      c.lineTo(-36 + fx, 310);
      c.moveTo(14 + fx, 306);
      c.lineTo(36 + fx, 310);
    }, iw * 0.8);
  }
  // frilly maid cap
  inked(ctx, (c) => {
    c.moveTo(-34, 368);
    for (let i = 0; i < 6; i++) {
      const x0 = -34 + i * 11.3;
      c.quadraticCurveTo(x0 + 5.6, 392, x0 + 11.3, 370);
    }
    c.quadraticCurveTo(0, 360, -34, 368);
  }, W.apron, iw);
  if (d.pose === "hurt") {
    const starY = 438;
    for (let k = 0; k < 2; k++) {
      const ang = d.time * 0.25 + k * Math.PI;
      const sx2 = Math.cos(ang) * 44;
      const sy2 = starY + Math.sin(ang) * 10;
      inked(ctx, (c) => blobPath(c, [[sx2 - 10, sy2], [sx2, sy2 + 10], [sx2 + 10, sy2], [sx2, sy2 - 10]], 0.1), "#f2c14e", iw * 1.1);
    }
    inked(ctx, (c) => blobPath(c, [[52, 366], [64, 384], [60, 356]], 0.35), "#86e4e0", iw);
  }
  ctx.restore();
  ctx.restore();
  ctx.restore();
}
