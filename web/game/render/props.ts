/** Props & projectiles across all 8 levels, drawn in screen space with plate ink rules (4px outer, 2px inner). */
import type { Assets } from "../engine/assets";
import { getGoldTinted } from "./cache";
import { blobPath, contactShadow, ellipsePath, flat, inked, line, type Ctx } from "./ink";
import { FOOD, INK, ROOM } from "./palette";

const LW = 3.6;
const IW = 1.8;

/** Round cocktail table seen straight-on: oval top, cloth drape, chairs behind, amber lamp. */
export function drawTableBack(ctx: Ctx, x: number, y: number) {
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
  inked(ctx, (c) => blobPath(c, [[x - 64, y - 46], [x + 64, y - 46], [x + 62, y + 2], [x + 30, y + 8], [x, y + 4], [x - 30, y + 8], [x - 62, y + 2]], 0.2), ROOM.cloth, LW);
  flat(ctx, (c) => blobPath(c, [[x + 24, y - 44], [x + 62, y - 44], [x + 60, y + 2], [x + 32, y + 6]], 0.2), ROOM.clothShade);
  line(ctx, (c) => {
    c.moveTo(x - 30, y - 30);
    c.quadraticCurveTo(x - 34, y - 10, x - 30, y + 6);
    c.moveTo(x + 4, y - 30);
    c.lineTo(x + 2, y + 2);
  }, IW * 0.8, ROOM.clothShade);
  inked(ctx, (c) => ellipsePath(c, x, y - 48, 64, 22), ROOM.cloth, LW);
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

export function drawBoothBack(ctx: Ctx, x: number, y: number, w: number, depthPx: number) {
  const top = y - 150;
  inked(ctx, (c) => blobPath(c, [[x, y - depthPx], [x + w, y - depthPx], [x + w, top - depthPx + 10], [x + w - 10, top - depthPx], [x + 10, top - depthPx], [x, top - depthPx + 10]], 0.15), ROOM.booth, LW);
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

// --- Phase 2 Level Obstacles (flat-cel + crisp #0d0a07 ink, straight-on) ---

export function drawDumpster(ctx: Ctx, x: number, bottomY: number, w: number, hScreen: number) {
  contactShadow(ctx, x + w / 2, bottomY + 4, w * 0.52, 12);
  const top = bottomY - hScreen - 76;
  inked(ctx, (c) => c.rect(x, top + 24, w, bottomY - top - 24), "#3c5442", LW);
  flat(ctx, (c) => c.rect(x + 8, top + 30, w - 16, 18), "#4f6d57");
  for (let rx = x + 28; rx < x + w - 20; rx += 38) {
    line(ctx, (c) => {
      c.moveTo(rx, top + 36);
      c.lineTo(rx, bottomY - 12);
    }, IW, "#2a3c2f");
  }
  // Angled lid
  inked(ctx, (c) => blobPath(c, [[x - 6, top + 26], [x + w + 6, top + 26], [x + w - 4, top], [x + 4, top]], 0.08), "#2c3438", LW);
}

export function drawBoxStack(ctx: Ctx, x: number, y: number, r: number) {
  contactShadow(ctx, x, y + 4, r * 1.05, 13);
  const w = r * 1.5;
  inked(ctx, (c) => c.rect(x - w / 2, y - 78, w, 78), "#b6884c", LW);
  line(ctx, (c) => {
    c.moveTo(x - w / 2 + 6, y - 72);
    c.lineTo(x + w / 2 - 6, y - 6);
    c.moveTo(x + w / 2 - 6, y - 72);
    c.lineTo(x - w / 2 + 6, y - 6);
  }, IW, "#8a6030");
  // Upper smaller crate
  inked(ctx, (c) => c.rect(x - w * 0.36, y - 126, w * 0.72, 50), "#c99c5e", LW);
  flat(ctx, (c) => c.rect(x - w * 0.32, y - 122, w * 0.64, 8), "#deba80");
}

export function drawRailing(ctx: Ctx, x: number, bottomY: number, w: number) {
  const top = bottomY - 68;
  inked(ctx, (c) => c.rect(x, top, w, 10), "#2c3138", LW * 0.8);
  inked(ctx, (c) => c.rect(x, bottomY - 10, w, 10), "#2c3138", LW * 0.8);
  for (let rx = x + 12; rx < x + w; rx += 26) {
    line(ctx, (c) => {
      c.moveTo(rx, top + 8);
      c.lineTo(rx, bottomY - 8);
    }, 3.5, "#1f242b");
  }
}

export function drawCage(ctx: Ctx, x: number, bottomY: number, w: number, hScreen: number) {
  contactShadow(ctx, x + w / 2, bottomY + 4, w * 0.5, 12);
  const top = bottomY - hScreen - 135;
  // Suspension chain from ceiling
  line(ctx, (c) => {
    c.moveTo(x + w / 2, top - 220);
    c.lineTo(x + w / 2, top);
  }, 4, "#3b383d");
  // Back velvet shadow inside cage
  flat(ctx, (c) => c.rect(x + 6, top + 12, w - 12, bottomY - top - 16), "rgba(40,12,22,0.58)");
  // Cage frame + vertical iron bars
  inked(ctx, (c) => c.rect(x, top, w, 14), "#4c4a52", LW * 0.8);
  inked(ctx, (c) => c.rect(x, bottomY - 14, w, 14), "#4c4a52", LW * 0.8);
  for (let bx = x + 10; bx <= x + w - 10; bx += 28) {
    line(ctx, (c) => {
      c.moveTo(bx, top + 12);
      c.lineTo(bx, bottomY - 12);
    }, 4, "#242228");
  }
}

export function drawPole(ctx: Ctx, x: number, y: number) {
  contactShadow(ctx, x, y + 3, 38, 10);
  inked(ctx, (c) => ellipsePath(c, x, y - 4, 34, 12), "#6e2430", LW);
  inked(ctx, (c) => c.rect(x - 8, y - 340, 16, 336), "#cfd6db", LW * 0.8);
  flat(ctx, (c) => c.rect(x - 3, y - 338, 4, 332), "#f7fafc");
}

export function drawPillar(ctx: Ctx, x: number, y: number, r: number) {
  contactShadow(ctx, x, y + 4, r * 1.1, 14);
  inked(ctx, (c) => c.rect(x - r * 0.9, y - 220, r * 1.8, 220), "#42344f", LW);
  flat(ctx, (c) => c.rect(x - r * 0.72, y - 216, r * 0.35, 212), "#624f74");
  // Art Deco gold flutes & base ring
  inked(ctx, (c) => c.rect(x - r, y - 26, r * 2, 26), "#d6a13f", LW * 0.85);
  inked(ctx, (c) => c.rect(x - r, y - 228, r * 2, 20), "#d6a13f", LW * 0.85);
}

export function drawVelvetRope(ctx: Ctx, x: number, y: number, w: number) {
  for (const px of [x + 12, x + w - 12]) {
    contactShadow(ctx, px, y + 2, 16, 5);
    inked(ctx, (c) => c.rect(px - 5, y - 62, 10, 62), "#d6a13f", IW * 1.2);
    inked(ctx, (c) => ellipsePath(c, px, y - 66, 10, 10), "#f0c560", IW * 1.2);
  }
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + 14, y - 56);
  ctx.quadraticCurveTo(x + w / 2, y - 24, x + w - 14, y - 56);
  ctx.stroke();
  ctx.strokeStyle = "#8f2232";
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();
}

export function drawCarWreck(ctx: Ctx, x: number, bottomY: number, w: number, hScreen: number) {
  contactShadow(ctx, x + w / 2, bottomY + 5, w * 0.52, 14);
  const bodyTop = bottomY - hScreen - 56;
  // Rusted 1930s coupe chassis
  inked(ctx, (c) => blobPath(c, [[x, bottomY - 12], [x + w, bottomY - 12], [x + w - 12, bodyTop + 30], [x + w * 0.72, bodyTop], [x + w * 0.25, bodyTop], [x + 12, bodyTop + 30]], 0.14), "#5b6570", LW);
  // Broken dark windshield
  inked(ctx, (c) => blobPath(c, [[x + w * 0.28, bodyTop + 8], [x + w * 0.68, bodyTop + 8], [x + w * 0.72, bodyTop + 32], [x + w * 0.24, bodyTop + 32]], 0.08), "#222930", IW);
  // Rust blotches + flat wheels
  flat(ctx, (c) => ellipsePath(c, x + w * 0.3, bottomY - 34, 24, 10), "#7d4528");
  for (const wx of [x + 48, x + w - 48]) {
    inked(ctx, (c) => ellipsePath(c, wx, bottomY - 8, 26, 22), "#1f2022", LW);
    inked(ctx, (c) => ellipsePath(c, wx, bottomY - 8, 10, 8), "#9ca0a4", IW);
  }
}

export function drawTireStack(ctx: Ctx, x: number, y: number, r: number) {
  contactShadow(ctx, x, y + 4, r * 1.05, 13);
  for (let i = 0; i < 3; i++) {
    const ty = y - 16 - i * 26;
    inked(ctx, (c) => ellipsePath(c, x, ty, r * 0.92, 18), "#222428", LW);
    flat(ctx, (c) => ellipsePath(c, x, ty - 4, r * 0.45, 7), "#131518");
  }
}

export function drawContainer(ctx: Ctx, x: number, bottomY: number, w: number, hScreen: number, label = "IMPORTS") {
  contactShadow(ctx, x + w / 2, bottomY + 5, w * 0.52, 14);
  const top = bottomY - hScreen - 110;
  inked(ctx, (c) => c.rect(x, top, w, bottomY - top), "#7c5838", LW);
  flat(ctx, (c) => c.rect(x + 8, top + 8, w - 16, 18), "#9a714a");
  for (let cx = x + 28; cx < x + w - 20; cx += 32) {
    line(ctx, (c) => {
      c.moveTo(cx, top + 16);
      c.lineTo(cx, bottomY - 12);
    }, IW, "#593d24");
  }
  // Canonical wooden crate stencil badge
  inked(ctx, (c) => c.rect(x + w * 0.24, top + (bottomY - top) * 0.38, w * 0.52, 34), "#c99c5e", IW);
  ctx.save();
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.fillText(label, x + w / 2, top + (bottomY - top) * 0.38 + 24);
  ctx.restore();
}

export function drawLuxuryCar(ctx: Ctx, x: number, bottomY: number, w: number, hScreen: number) {
  contactShadow(ctx, x + w / 2, bottomY + 5, w * 0.52, 14);
  const top = bottomY - hScreen - 56;
  inked(ctx, (c) => blobPath(c, [[x, bottomY - 10], [x + w, bottomY - 10], [x + w - 8, top + 24], [x + w * 0.72, top], [x + w * 0.28, top], [x + 8, top + 24]], 0.16), "#23364d", LW);
  flat(ctx, (c) => c.rect(x + 14, top + 28, w - 28, 7), "#d6a13f");
  for (const wx of [x + 42, x + w - 42]) {
    inked(ctx, (c) => ellipsePath(c, wx, bottomY - 6, 24, 20), "#18181b", LW);
    inked(ctx, (c) => ellipsePath(c, wx, bottomY - 6, 11, 9), "#f3e6c8", IW);
  }
}

export function drawPinRack(ctx: Ctx, x: number, bottomY: number, w: number) {
  contactShadow(ctx, x + w / 2, bottomY + 4, w * 0.52, 11);
  inked(ctx, (c) => c.rect(x, bottomY - 46, w, 46), "#6b3b22", LW);
  // Row of standing white bowling pins with red neck bands
  for (let i = 0; i < 4; i++) {
    const px = x + 24 + i * ((w - 48) / 3);
    inked(ctx, (c) => ellipsePath(c, px, bottomY - 58, 11, 20), "#fbf8f0", IW * 1.3);
    inked(ctx, (c) => ellipsePath(c, px, bottomY - 82, 7, 9), "#fbf8f0", IW * 1.3);
    flat(ctx, (c) => c.rect(px - 6, bottomY - 75, 12, 4), "#b8323a");
  }
}

export function drawFountain(ctx: Ctx, x: number, y: number, r: number, time: number) {
  contactShadow(ctx, x, y + 4, r * 1.05, 14);
  inked(ctx, (c) => ellipsePath(c, x, y - 16, r, 24), "#d6a13f", LW);
  inked(ctx, (c) => ellipsePath(c, x, y - 24, r * 0.82, 16), "#f3d58a", IW);
  inked(ctx, (c) => ellipsePath(c, x, y - 64, r * 0.58, 15), "#d6a13f", LW);
  inked(ctx, (c) => ellipsePath(c, x, y - 102, r * 0.34, 11), "#f0c560", LW);
  // Bubbling champagne arcs
  const b = Math.sin(time * 0.15) * 4;
  line(ctx, (c) => {
    c.moveTo(x - 16, y - 96);
    c.quadraticCurveTo(x - 32, y - 70 + b, x - 34, y - 26);
    c.moveTo(x + 16, y - 96);
    c.quadraticCurveTo(x + 32, y - 70 - b, x + 34, y - 26);
  }, 3, "#fff6d6");
}

// --- Floor Hazards ---

export function drawPuddle(ctx: Ctx, x: number, y: number, rx: number, ry: number, time: number) {
  inked(ctx, (c) => blobPath(c, [[x - rx, y], [x - rx * 0.5, y - ry], [x + rx * 0.6, y - ry * 0.9], [x + rx, y + ry * 0.1], [x + rx * 0.4, y + ry], [x - rx * 0.6, y + ry * 0.8]], 0.5), ROOM.puddle, IW * 1.2);
  ctx.save();
  ctx.globalAlpha = 0.6 + Math.sin(time * 0.08) * 0.2;
  flat(ctx, (c) => ellipsePath(c, x - rx * 0.3, y - ry * 0.3, rx * 0.3, ry * 0.18, -0.2), ROOM.puddleHi);
  ctx.restore();
}

export function drawOilSlick(ctx: Ctx, x: number, y: number, rx: number, ry: number) {
  inked(ctx, (c) => blobPath(c, [[x - rx, y], [x - rx * 0.5, y - ry], [x + rx * 0.6, y - ry * 0.85], [x + rx, y + ry * 0.15], [x + rx * 0.4, y + ry], [x - rx * 0.55, y + ry * 0.8]], 0.5), "#262830", IW * 1.2);
  flat(ctx, (c) => ellipsePath(c, x - rx * 0.22, y - ry * 0.22, rx * 0.28, ry * 0.16, -0.2), "#4c5c6a");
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

export function drawSparkWire(ctx: Ctx, x: number, y: number, r: number, time: number, reducedFlashing: boolean) {
  inked(ctx, (c) => ellipsePath(c, x, y, r * 0.85, r * 0.45), "#3b3532", IW);
  line(ctx, (c) => {
    c.moveTo(x - r * 0.7, y - 6);
    c.quadraticCurveTo(x, y + 10, x + r * 0.6, y - 4);
  }, 4, "#1d1a1b");
  const showSpark = reducedFlashing ? true : Math.floor(time / 12) % 2 === 0;
  if (showSpark) {
    inked(ctx, (c) => blobPath(c, [[x - 10, y - 14], [x + 2, y - 28], [x + 8, y - 10], [x + 18, y - 20], [x + 6, y], [x - 14, y - 2]], 0.1), "#f2c14e", 2);
  }
}

export function drawSteamVent(ctx: Ctx, x: number, y: number, r: number, active: boolean, warning: boolean, time: number) {
  inked(ctx, (c) => ellipsePath(c, x, y, r * 0.75, r * 0.42), "#3a3d40", LW * 0.8);
  for (let i = -2; i <= 2; i++) {
    line(ctx, (c) => {
      c.moveTo(x + i * 12, y - r * 0.3);
      c.lineTo(x + i * 12, y + r * 0.3);
    }, 2.4, "#1b1d1f");
  }
  if (warning) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    inked(ctx, (c) => ellipsePath(c, x, y - 20, r * 0.45, 16), "#e8ecea", 2);
    ctx.restore();
  }
  if (active) {
    const puff = Math.sin(time * 0.25) * 6;
    ctx.save();
    ctx.globalAlpha = 0.85;
    inked(ctx, (c) => ellipsePath(c, x, y - 46 + puff, r * 0.8, 34), "#edf2f0", 3);
    inked(ctx, (c) => ellipsePath(c, x - 18, y - 82 - puff, r * 0.55, 26), "#f7faf8", 2.5);
    inked(ctx, (c) => ellipsePath(c, x + 20, y - 96 + puff, r * 0.5, 24), "#f7faf8", 2.5);
    ctx.restore();
  }
}

// --- Pickups & Stage ---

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

/** Draw any projectile (canonical plate cutout when loaded + safe pre-tint + code-ink fallback so NEVER invisible). */
export function drawProjectile(ctx: Ctx, A: Assets, kind: string, x: number, y: number, spin: number, scale = 1) {
  if (kind === "tray") return drawTray(ctx, x, y, spin);

  const img =
    kind === "bottle"
      ? A["prop-bottle.png"]
      : kind === "shaker"
        ? A["prop-shaker.png"]
        : kind === "glass" || kind === "gold"
          ? A["prop-martini.png"]
          : undefined;

  if (img) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.scale(scale, scale);
    if (kind === "gold") {
      const tinted = getGoldTinted(img);
      if (tinted) {
        ctx.drawImage(tinted, -tinted.width / 2, -tinted.height / 2);
      } else {
        // Headless/Node fallback: crisp inked gold halo behind sprite (never source-atop on opaque canvas!)
        inked(ctx, (c) => ellipsePath(c, 0, 0, img.width * 0.56, img.height * 0.56), "#f2c14e", 3);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
      }
    } else {
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
    }
    ctx.restore();
    return;
  }

  // Canonical flat-cel code-ink rendering for code props & missing-asset fallback
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.scale(scale, scale);
  switch (kind) {
    case "bowling":
      inked(ctx, (c) => ellipsePath(c, 0, 0, 26, 26), "#18171a", 3.5);
      flat(ctx, (c) => ellipsePath(c, -8, -8, 6, 4, -0.5), "#54525a");
      for (const [fx, fy] of [[-4, 2], [4, 2], [0, 9]] as const) flat(ctx, (c) => ellipsePath(c, fx, fy, 3, 3), "#f2c14e");
      break;
    case "wrench":
      inked(ctx, (c) => blobPath(c, [[-26, -5], [20, -5], [28, -14], [34, -8], [26, 0], [34, 8], [28, 14], [20, 5], [-26, 5]], 0.15), "#adb2b8", 3);
      break;
    case "muffler":
      inked(ctx, (c) => c.roundRect(-24, -12, 48, 24, 9), "#7d563c", 3);
      inked(ctx, (c) => c.rect(-34, -5, 10, 10), "#5a463a", 2.5);
      inked(ctx, (c) => c.rect(24, -5, 10, 10), "#5a463a", 2.5);
      break;
    case "lamp":
      inked(ctx, (c) => blobPath(c, [[-18, 2], [18, 2], [10, -18], [-10, -18]], 0.18), "#d9a752", 3);
      inked(ctx, (c) => c.rect(-4, 2, 8, 18), "#6c5234", 2.5);
      inked(ctx, (c) => ellipsePath(c, 0, 20, 14, 5), "#6c5234", 2.5);
      break;
    case "stiletto":
      inked(ctx, (c) => blobPath(c, [[-22, 6], [16, 6], [24, -6], [6, -10], [-14, -4], [-18, 16], [-24, 16]], 0.15), "#1d1a22", 3);
      flat(ctx, (c) => c.rect(-14, -2, 22, 4), "#6e2430");
      break;
    case "note":
      inked(ctx, (c) => ellipsePath(c, -6, 10, 12, 9), "#f2c14e", 3);
      line(ctx, (c) => {
        c.moveTo(4, 10);
        c.lineTo(4, -22);
        c.quadraticCurveTo(20, -18, 16, -4);
      }, 5, "#f2c14e");
      break;
    case "bass":
      inked(ctx, (c) => ellipsePath(c, 0, 0, 26, 14), "#8c52b8", 3);
      inked(ctx, (c) => ellipsePath(c, 0, 0, 14, 7), "#f2c14e", 2);
      break;
    case "pan":
      inked(ctx, (c) => c.roundRect(10, -4, 22, 8, 3), "#3e4246", 2.5);
      inked(ctx, (c) => ellipsePath(c, -6, 0, 18, 16), "#4c5056", 3);
      flat(ctx, (c) => ellipsePath(c, -6, 0, 11, 10), "#2c2f34");
      break;
    case "record":
      inked(ctx, (c) => ellipsePath(c, 0, 0, 22, 22), "#1b1624", 3);
      inked(ctx, (c) => ellipsePath(c, 0, 0, 8, 8), "#d97ca6", 2);
      flat(ctx, (c) => ellipsePath(c, 0, 0, 2.5, 2.5), "#f3e6c8");
      break;
    case "vase":
      inked(ctx, (c) => blobPath(c, [[-12, -20], [12, -20], [8, -10], [18, 8], [10, 22], [-10, 22], [-18, 8], [-8, -10]], 0.35), "#4c869a", 3);
      break;
    case "pin":
      inked(ctx, (c) => blobPath(c, [[-7, -24], [7, -24], [5, -10], [14, 10], [9, 24], [-9, 24], [-14, 10], [-5, -10]], 0.35), "#fbf8f0", 3);
      flat(ctx, (c) => c.rect(-6, -12, 12, 5), "#b8323a");
      break;
    case "pearl":
      inked(ctx, (c) => ellipsePath(c, 0, 0, 14, 14), "#f7f2e8", 3);
      flat(ctx, (c) => ellipsePath(c, -4, -4, 4, 3), "#ffffff");
      break;
    case "foam":
    case "smoke":
      inked(ctx, (c) => ellipsePath(c, 0, 0, 18, 15), kind === "foam" ? "#e8f6f2" : "#9c989e", 3);
      break;
    case "gold":
      inked(ctx, (c) => ellipsePath(c, 0, 0, 20, 20), "#f2c14e", 3.5);
      break;
    default:
      inked(ctx, (c) => ellipsePath(c, 0, 0, 18, 18), "#d9a752", 3);
      break;
  }
  ctx.restore();
}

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
