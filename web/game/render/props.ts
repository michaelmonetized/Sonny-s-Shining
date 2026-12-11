/** Props for Bertie's, drawn in screen space (y down) with plate ink rules. */
import { blobPath, contactShadow, ellipsePath, flat, inked, line, type Ctx } from "./ink";
import { FOOD, INK, ROOM } from "./palette";

const LW = 3.6;
const IW = 1.8;

/** Round cocktail table seen straight-on: oval top, cloth drape, chairs behind, amber lamp. */
export function drawTableBack(ctx: Ctx, x: number, y: number) {
  // two chairs behind the table (drawn before patrons)
  for (const sx of [-1, 1]) {
    const cx = x + sx * 46;
    inked(ctx, (c) => blobPath(c, [[cx - 16, y - 20], [cx + 16, y - 20], [cx + 18, y - 92], [cx - 18, y - 92]], 0.2), ROOM.wood, LW);
    line(ctx, (c) => {
      c.moveTo(cx - 10, y - 30);
      c.lineTo(cx - 10, y - 84);
      c.moveTo(cx + 10, y - 30);
      c.lineTo(cx + 10, y - 84);
    }, IW, ROOM.woodShade);
  }
}

export function drawTableFront(ctx: Ctx, x: number, y: number, time: number, seed: number) {
  contactShadow(ctx, x, y + 4, 66, 14);
  // drape
  inked(ctx, (c) => blobPath(c, [[x - 64, y - 46], [x + 64, y - 46], [x + 62, y + 2], [x + 30, y + 8], [x, y + 4], [x - 30, y + 8], [x - 62, y + 2]], 0.2), ROOM.cloth, LW);
  flat(ctx, (c) => blobPath(c, [[x + 24, y - 44], [x + 62, y - 44], [x + 60, y + 2], [x + 32, y + 6]], 0.2), ROOM.clothShade);
  line(ctx, (c) => {
    c.moveTo(x - 30, y - 30);
    c.quadraticCurveTo(x - 34, y - 10, x - 30, y + 6);
    c.moveTo(x + 4, y - 30);
    c.lineTo(x + 2, y + 2);
  }, IW * 0.8, ROOM.clothShade);
  // top
  inked(ctx, (c) => ellipsePath(c, x, y - 48, 64, 22), ROOM.cloth, LW);
  // lamp
  inked(ctx, (c) => blobPath(c, [[x - 4, y - 50], [x + 4, y - 50], [x + 3, y - 70], [x - 3, y - 70]], 0.1), ROOM.brass, IW);
  const flick = 0.9 + Math.sin(time * 0.2 + seed) * 0.05;
  inked(ctx, (c) => blobPath(c, [[x - 12, y - 68], [x + 12, y - 68], [x + 7, y - 86], [x - 7, y - 86]], 0.2), ROOM.lampShade, IW);
  ctx.save();
  ctx.globalAlpha = 0.18 * flick;
  ctx.fillStyle = ROOM.amber;
  ctx.beginPath();
  ctx.ellipse(x, y - 60, 46, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // martini glass
  if (seed % 2 === 0) {
    const gx = x + 30;
    line(ctx, (c) => {
      c.moveTo(gx - 9, y - 66);
      c.lineTo(gx, y - 56);
      c.lineTo(gx + 9, y - 66);
      c.closePath();
      c.moveTo(gx, y - 56);
      c.lineTo(gx, y - 48);
      c.moveTo(gx - 5, y - 48);
      c.lineTo(gx + 5, y - 48);
    }, IW);
  }
}

export function drawStool(ctx: Ctx, x: number, y: number) {
  contactShadow(ctx, x, y + 2, 22, 6);
  inked(ctx, (c) => blobPath(c, [[x - 5, y], [x + 5, y], [x + 4, y - 52], [x - 4, y - 52]], 0.1), ROOM.woodShade, LW);
  inked(ctx, (c) => ellipsePath(c, x, y - 2, 16, 5), ROOM.woodShade, IW);
  inked(ctx, (c) => blobPath(c, [[x - 24, y - 52], [x + 24, y - 52], [x + 22, y - 66], [x - 22, y - 66]], 0.4), ROOM.booth, LW);
  flat(ctx, (c) => ellipsePath(c, x - 4, y - 62, 12, 3), ROOM.boothHi);
}

/** Burgundy high-back booth seen straight-on (left wall run). */
export function drawBoothBack(ctx: Ctx, x: number, y: number, w: number, depthPx: number) {
  const top = y - 150;
  inked(ctx, (c) => blobPath(c, [[x, y - depthPx], [x + w, y - depthPx], [x + w, top - depthPx + 10], [x + w - 10, top - depthPx], [x + 10, top - depthPx], [x, top - depthPx + 10]], 0.15), ROOM.booth, LW);
  // tufting
  for (let i = 1; i < 4; i++) {
    line(ctx, (c) => {
      c.moveTo(x + (w * i) / 4, top - depthPx + 14);
      c.lineTo(x + (w * i) / 4, y - depthPx - 50);
    }, IW, ROOM.boothShade);
  }
  flat(ctx, (c) => c.rect(x + 8, top - depthPx + 8, w - 16, 10), ROOM.boothHi);
}

export function drawBoothFront(ctx: Ctx, x: number, y: number, w: number) {
  contactShadow(ctx, x + w / 2, y + 4, w / 2, 10);
  inked(ctx, (c) => blobPath(c, [[x, y], [x + w, y], [x + w, y - 52], [x, y - 52]], 0.1), ROOM.boothShade, LW);
  inked(ctx, (c) => blobPath(c, [[x - 4, y - 50], [x + w + 4, y - 50], [x + w, y - 66], [x, y - 66]], 0.2), ROOM.booth, LW);
  // little booth table
  inked(ctx, (c) => ellipsePath(c, x + w / 2, y - 76, w * 0.34, 10), ROOM.cloth, IW * 1.4);
}

export function drawPlant(ctx: Ctx, x: number, y: number, time: number) {
  contactShadow(ctx, x, y + 2, 28, 7);
  inked(ctx, (c) => blobPath(c, [[x - 18, y], [x + 18, y], [x + 24, y - 60], [x - 24, y - 60]], 0.2), ROOM.brass, LW);
  flat(ctx, (c) => blobPath(c, [[x + 4, y - 2], [x + 18, y - 2], [x + 22, y - 58], [x + 6, y - 58]], 0.2), ROOM.brassShade);
  const sw = Math.sin(time * 0.03) * 3;
  for (const [dx, h, a] of [[-20, 90, -0.5], [-6, 120, -0.15], [8, 110, 0.2], [20, 86, 0.55]] as const) {
    ctx.save();
    ctx.translate(x + dx * 0.4, y - 58);
    ctx.rotate(a + sw * 0.01);
    inked(ctx, (c) => blobPath(c, [[0, 0], [8, -h * 0.5], [0, -h], [-8, -h * 0.5]], 0.5), "#5b7a3a", IW);
    ctx.restore();
  }
}

export function drawPuddle(ctx: Ctx, x: number, y: number, rx: number, ry: number, time: number) {
  inked(ctx, (c) => blobPath(c, [[x - rx, y], [x - rx * 0.5, y - ry], [x + rx * 0.6, y - ry * 0.9], [x + rx, y + ry * 0.1], [x + rx * 0.4, y + ry], [x - rx * 0.6, y + ry * 0.8]], 0.5), ROOM.puddle, IW * 1.2);
  ctx.save();
  ctx.globalAlpha = 0.6 + Math.sin(time * 0.08) * 0.2;
  flat(ctx, (c) => ellipsePath(c, x - rx * 0.3, y - ry * 0.3, rx * 0.3, ry * 0.18, -0.2), ROOM.puddleHi);
  ctx.restore();
}

export function drawGlassShards(ctx: Ctx, x: number, y: number, r: number, seed: number) {
  for (let i = 0; i < 7; i++) {
    const a = seed * 1.3 + i * 0.9;
    const d = (i / 7) * r;
    const gx = x + Math.cos(a) * d;
    const gy = y + Math.sin(a) * d * 0.55;
    inked(ctx, (c) => blobPath(c, [[gx - 6, gy], [gx, gy - 9], [gx + 7, gy + 1], [gx, gy + 4]], 0.1), ROOM.glass, 1.4);
  }
}

export function drawHotdog(ctx: Ctx, x: number, y: number, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  inked(ctx, (c) => blobPath(c, [[-30, 0], [-26, -10], [26, -10], [30, 0], [26, 8], [-26, 8]], 0.4), FOOD.bun, LW);
  inked(ctx, (c) => blobPath(c, [[-34, -6], [-30, -14], [30, -14], [34, -6], [30, -2], [-30, -2]], 0.5), FOOD.sausage, IW * 1.3);
  line(ctx, (c) => {
    c.moveTo(-22, -9);
    for (let i = 0; i < 6; i++) c.quadraticCurveTo(-18 + i * 8, -14 + (i % 2) * 8, -14 + i * 8, -9);
  }, 2.4, FOOD.mustard);
  ctx.restore();
}

export function drawPie(ctx: Ctx, x: number, y: number, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  inked(ctx, (c) => blobPath(c, [[-28, 4], [28, 4], [10, -26], [0, -28]], 0.2), FOOD.crust, LW);
  flat(ctx, (c) => blobPath(c, [[-22, 2], [22, 2], [8, -18], [0, -20]], 0.2), FOOD.filling);
  line(ctx, (c) => {
    c.moveTo(-28, 4);
    c.lineTo(28, 4);
  }, 5, FOOD.crust);
  ctx.restore();
}

export function drawTray(ctx: Ctx, x: number, y: number, spin: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.45 + Math.abs(Math.sin(spin)) * 0.4);
  inked(ctx, (c) => ellipsePath(c, 0, 0, 26, 26), "#c9c9c4", 3);
  flat(ctx, (c) => ellipsePath(c, -6, -6, 14, 12), "#ededea");
  line(ctx, (c) => ellipsePath(c, 0, 0, 19, 19), 1.4, "#9a9a95");
  ctx.restore();
}

/** Stage platform with curtain (right side of the room). */
export function drawStage(ctx: Ctx, x: number, top: number, w: number, frontY: number) {
  contactShadow(ctx, x + w / 2, frontY + 4, w / 2, 10);
  inked(ctx, (c) => blobPath(c, [[x, frontY], [x + w, frontY], [x + w, top], [x, top]], 0.05), ROOM.stage, LW);
  for (let yy = top + 30; yy < frontY - 30; yy += 30) {
    line(ctx, (c) => {
      c.moveTo(x + 6, yy);
      c.lineTo(x + w - 6, yy);
    }, IW, ROOM.woodShade);
  }
  inked(ctx, (c) => blobPath(c, [[x, frontY], [x + w, frontY], [x + w, frontY - 34], [x, frontY - 34]], 0.05), ROOM.woodShade, LW);
}

export function drawCurtain(ctx: Ctx, x: number, top: number, w: number, h: number) {
  inked(ctx, (c) => blobPath(c, [[x, top], [x + w, top], [x + w, top + h], [x + w * 0.6, top + h * 0.85], [x + w * 0.3, top + h], [x, top + h * 0.9]], 0.2), ROOM.curtain, LW);
  for (let i = 1; i < 5; i++) {
    line(ctx, (c) => {
      c.moveTo(x + (w * i) / 5, top + 6);
      c.quadraticCurveTo(x + (w * i) / 5 - 6, top + h * 0.5, x + (w * i) / 5, top + h * 0.85);
    }, IW, "#561520");
  }
}

export { INK };
