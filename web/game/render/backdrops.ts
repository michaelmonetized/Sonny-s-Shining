/**
 * Canonical flat-cel + crisp-ink (#0d0a07) backdrops & floors for all 8 levels (Room + Boss side-view).
 * Cached in the bounded 2-slot 1x logical offscreen cache (zero shadowBlur, zero filter, headless-safe).
 */
import type { BossId, LevelDef } from "../data/types";
import type { Assets } from "../engine/assets";
import { FLOOR_SY } from "../logic/projection";
import { getCachedBackdrop, getCachedVignette } from "./cache";
import { blobPath, ellipsePath, flat, inked, line, type Ctx } from "./ink";
import { INK, PARCHMENT, ROOM } from "./palette";

export const BOSS_FLOOR_Y = 900;
const WALL_SRC_H = 635;
const CLOCK = { x: 942, srcY: 198 };

export function drawClockHands(ctx: Ctx, cx: number, cy: number, minutes: number) {
  const m = minutes % 60;
  const h = 11 + Math.floor(minutes / 60);
  const ma = (m / 60) * Math.PI * 2 - Math.PI / 2;
  const ha = (((h % 12) + m / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineCap = "round";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ha) * 22, cy + Math.sin(ha) * 22);
  ctx.stroke();
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ma) * 33, cy + Math.sin(ma) * 33);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBrickWall(ctx: Ctx, x: number, y: number, w: number, h: number, base: string, mortar: string) {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = mortar;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let row = 0; y + row * 34 < y + h; row++) {
    const yy = y + row * 34;
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy);
    const off = (row % 2) * 44;
    for (let bx = x + off; bx < x + w; bx += 88) {
      ctx.moveTo(bx, yy);
      ctx.lineTo(bx, Math.min(y + h, yy + 34));
    }
  }
  ctx.stroke();
}

function drawVintageSign(ctx: Ctx, x: number, y: number, w: number, h: number, label: string, bg: string, fg: string) {
  inked(ctx, (c) => c.roundRect(x, y, w, h, 10), bg, 4);
  ctx.save();
  ctx.font = `bold ${Math.round(h * 0.56)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = fg;
  ctx.fillText(label, x + w / 2, y + h / 2 + 2);
  ctx.restore();
}

/** Paint the straight-on back wall for levels 2..8 in flat cel + crisp ink. */
function paintBackWall(ctx: Ctx, id: BossId, A: Assets, wallBase: number) {
  if (id === "bertie") {
    ctx.fillStyle = ROOM.cornice;
    ctx.fillRect(0, 0, 1920, wallBase);
    const wall = A["wall-room.jpg"];
    if (wall) ctx.drawImage(wall, 0, wallBase - WALL_SRC_H);
    return;
  }

  switch (id) {
    case "charlie": {
      // Moonlit brick alley back wall + iron fence + garbage truck silhouette
      ctx.fillStyle = "#1d2233";
      ctx.fillRect(0, 0, 1920, wallBase);
      inked(ctx, (c) => ellipsePath(c, 960, 120, 74, 74), "#f3e6c8", 3);
      drawBrickWall(ctx, 0, 120, 420, wallBase - 120, "#5c352c", "#3a201b");
      drawBrickWall(ctx, 1500, 120, 420, wallBase - 120, "#5c352c", "#3a201b");
      // Alley fence + Cantina service door on left
      inked(ctx, (c) => c.rect(120, wallBase - 280, 180, 280), "#3f463d", 4);
      drawVintageSign(ctx, 64, wallBase - 356, 290, 58, "CHARLIE'S", "#2b2420", "#f2c14e");
      // Garbage truck silhouette behind iron fence at center
      inked(ctx, (c) => c.rect(540, wallBase - 260, 840, 220), "#2e3d35", 4);
      inked(ctx, (c) => c.rect(620, wallBase - 190, 680, 140), "#1b2420", 4);
      // Warm predator headlights
      for (const hx of [580, 1340]) inked(ctx, (c) => ellipsePath(c, hx, wallBase - 90, 28, 22), "#f2c14e", 3);
      // Iron alley fence pickets across front
      for (let fx = 420; fx <= 1500; fx += 36) {
        line(ctx, (c) => {
          c.moveTo(fx, wallBase - 160);
          c.lineTo(fx, wallBase);
        }, 4, "#1a1c20");
      }
      // Hanging bare bulb
      line(ctx, (c) => {
        c.moveTo(960, 0);
        c.lineTo(960, 195);
      }, 3, INK);
      inked(ctx, (c) => ellipsePath(c, 960, 210, 18, 22), "#f7e39c", 3);
      break;
    }

    case "desi": {
      // Straight-on brownstone rooftop facade against full moon sky
      ctx.fillStyle = "#191f34";
      ctx.fillRect(0, 0, 1920, wallBase);
      inked(ctx, (c) => ellipsePath(c, 1520, 130, 86, 86), "#f3e6c8", 3);
      // Brownstone building top + cornice
      drawBrickWall(ctx, 120, 180, 1680, wallBase - 180, "#754234", "#4a271f");
      inked(ctx, (c) => c.rect(100, 156, 1720, 38), "#4c2c22", 4);
      drawVintageSign(ctx, 730, 220, 460, 70, "DESI'S · VACANCY", "#28222a", "#f2c14e");
      // Lit apartment windows with blinds
      for (const wx of [260, 520, 1240, 1500]) {
        inked(ctx, (c) => c.rect(wx, 320, 140, 190), "#f3d58a", 4);
        line(ctx, (c) => {
          c.moveTo(wx + 70, 320);
          c.lineTo(wx + 70, 510);
          c.moveTo(wx, 415);
          c.lineTo(wx + 140, 415);
        }, 4, INK);
      }
      // Clotheslines strung across upper wall
      line(ctx, (c) => {
        c.moveTo(120, 260);
        c.quadraticCurveTo(960, 310, 1800, 260);
      }, 3, INK);
      break;
    }

    case "tippi": {
      // Crimson cabaret studio + Art Deco brass arches + golden elevator doors at center-back
      ctx.fillStyle = "#5c1824";
      ctx.fillRect(0, 0, 1920, wallBase);
      // Striped crimson velvet wallpaper panels
      for (let x = 0; x < 1920; x += 96) {
        flat(ctx, (c) => c.rect(x, 0, 48, wallBase), "#4d121d");
      }
      inked(ctx, (c) => c.rect(0, 0, 1920, 44), "#2b161b", 4);
      // Faceted disco ball hanging top-center
      line(ctx, (c) => {
        c.moveTo(960, 0);
        c.lineTo(960, 118);
      }, 4, INK);
      inked(ctx, (c) => ellipsePath(c, 960, 154, 54, 54), "#cfd6db", 4);
      for (let i = -36; i <= 36; i += 18) {
        line(ctx, (c) => {
          c.moveTo(960 + i, 108);
          c.lineTo(960 + i, 200);
          c.moveTo(914, 154 + i);
          c.lineTo(1006, 154 + i);
        }, 1.8, "#585f66");
      }
      // Golden Art Deco elevator doors at center
      inked(ctx, (c) => c.rect(760, wallBase - 340, 400, 340), "#b88a32", 4);
      inked(ctx, (c) => c.rect(790, wallBase - 312, 166, 312), "#d6a13f", 3.5);
      inked(ctx, (c) => c.rect(964, wallBase - 312, 166, 312), "#d6a13f", 3.5);
      drawVintageSign(ctx, 810, wallBase - 394, 300, 50, "ELEVATOR", "#23191d", "#f3e6c8");
      // Art Deco sconces on flanks
      for (const sx of [320, 1600]) {
        inked(ctx, (c) => blobPath(c, [[sx - 50, 260], [sx + 50, 260], [sx + 30, 420], [sx - 30, 420]], 0.15), "#8c2638", 4);
        inked(ctx, (c) => ellipsePath(c, sx, 250, 26, 16), "#f0c560", 3);
      }
      break;
    }

    case "bessie": {
      // Art Deco nightclub hall + sunrise glass double doors + speaker stacks
      ctx.fillStyle = "#261b34";
      ctx.fillRect(0, 0, 1920, wallBase);
      inked(ctx, (c) => c.rect(0, 0, 1920, 46), "#181122", 4);
      // Giant Art Deco sunburst behind DJ altar
      for (let i = -5; i <= 5; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#38274d" : "#2f2042";
        ctx.beginPath();
        ctx.moveTo(960, wallBase);
        ctx.lineTo(960 + i * 240, 46);
        ctx.lineTo(960 + (i + 1) * 240, 46);
        ctx.closePath();
        ctx.fill();
      }
      // Locked Art Deco sunrise glass double doors
      inked(ctx, (c) => c.rect(720, wallBase - 350, 480, 350), "#4b3860", 4);
      inked(ctx, (c) => c.rect(752, wallBase - 322, 200, 322), "#8cc6cc", 3.5);
      inked(ctx, (c) => c.rect(968, wallBase - 322, 200, 322), "#8cc6cc", 3.5);
      // Golden sunrise rays on doors
      for (let a = 0; a < 5; a++) {
        const ang = -Math.PI + ((a + 1) * Math.PI) / 6;
        line(ctx, (c) => {
          c.moveTo(960, wallBase - 40);
          c.lineTo(960 + Math.cos(ang) * 200, wallBase - 40 + Math.sin(ang) * 220);
        }, 3, "#d6a13f");
      }
      // Speaker stacks left & right
      for (const sx of [220, 1460]) {
        inked(ctx, (c) => c.rect(sx, wallBase - 360, 240, 360), "#25202a", 4);
        inked(ctx, (c) => ellipsePath(c, sx + 120, wallBase - 250, 74, 74), "#3c3544", 3.5);
        inked(ctx, (c) => ellipsePath(c, sx + 120, wallBase - 250, 26, 26), "#18151d", 3);
        inked(ctx, (c) => ellipsePath(c, sx + 120, wallBase - 96, 62, 62), "#3c3544", 3.5);
      }
      drawVintageSign(ctx, 640, 72, 640, 68, "BESSIE'S BOUNCING BALLROOM", "#1c1526", "#f2c14e");
      break;
    }

    case "harry": {
      // Corrugated steel airplane hangar + open moonlight bay doors + tool pegboards
      ctx.fillStyle = "#3f464e";
      ctx.fillRect(0, 0, 1920, wallBase);
      for (let x = 0; x < 1920; x += 36) {
        line(ctx, (c) => {
          c.moveTo(x, 0);
          c.lineTo(x, wallBase);
        }, 2, "#2c3138");
      }
      // Steel truss roof beam
      inked(ctx, (c) => c.rect(0, 0, 1920, 56), "#292d33", 4);
      // Open moonlight bay doors center
      inked(ctx, (c) => c.rect(680, 140, 560, wallBase - 140), "#192030", 4);
      inked(ctx, (c) => ellipsePath(c, 830, 240, 56, 56), "#f3e6c8", 3);
      // Yellow-black industrial hazard stripe along wall base
      for (let x = 0; x < 1920; x += 64) {
        flat(ctx, (c) => c.rect(x, wallBase - 36, 32, 36), "#d6a13f");
        flat(ctx, (c) => c.rect(x + 32, wallBase - 36, 32, 36), "#1d1a1b");
      }
      // Pegboard tool racks left & right
      for (const tx of [140, 1420]) {
        inked(ctx, (c) => c.rect(tx, 190, 360, 240), "#5e3d28", 4);
        for (let k = 0; k < 4; k++) {
          inked(ctx, (c) => c.rect(tx + 44 + k * 78, 230, 18, 120), "#9da3aa", 3);
        }
      }
      drawVintageSign(ctx, 680, 72, 560, 60, "HARRY'S HOLY HAULERS", "#23262b", "#f2c14e");
      break;
    }

    case "ivy": {
      // Dark night waterfront + harbor skyline + Kewpie's distant lit yacht + container crow's-nest tower
      ctx.fillStyle = "#161d2e";
      ctx.fillRect(0, 0, 1920, wallBase);
      // Moon & harbor water band
      inked(ctx, (c) => ellipsePath(c, 320, 130, 62, 62), "#f3e6c8", 3);
      flat(ctx, (c) => c.rect(0, wallBase - 180, 1920, 180), "#1e2c42");
      // Kewpie's distant yacht lit up like a casino on right horizon
      inked(ctx, (c) => blobPath(c, [[1320, wallBase - 120], [1820, wallBase - 120], [1780, wallBase - 180], [1360, wallBase - 180]], 0.1), "#e8dcc2", 3);
      inked(ctx, (c) => c.rect(1440, wallBase - 230, 260, 52), "#f3e6c8", 3);
      for (let lx = 1380; lx <= 1760; lx += 38) flat(ctx, (c) => ellipsePath(c, lx, wallBase - 196, 6, 6), "#f2c14e");
      // Stacked riveted shipping containers forming Ivy's crow's-nest tower at center
      for (const [cx, cy, cw, ch, col] of [
        [680, wallBase - 160, 560, 160, "#7c5838"],
        [740, wallBase - 310, 440, 150, "#5c6a72"],
        [800, wallBase - 440, 320, 130, "#8c6440"],
      ] as const) {
        inked(ctx, (c) => c.rect(cx, cy, cw, ch), col, 4);
        for (let vx = cx + 32; vx < cx + cw - 20; vx += 36) {
          line(ctx, (c) => {
            c.moveTo(vx, cy + 12);
            c.lineTo(vx, cy + ch - 12);
          }, 2, INK);
        }
      }
      drawVintageSign(ctx, 780, wallBase - 260, 360, 54, "IVY'S IMPORTS", "#2b221a", "#f2c14e");
      break;
    }

    case "kewpie": {
      // Opulent Art Deco yacht stern & salon facade under party string bulbs + porthole with glimpse of red hair
      ctx.fillStyle = "#182138";
      ctx.fillRect(0, 0, 1920, wallBase);
      // Warm yacht salon white-and-gold superstructure
      inked(ctx, (c) => c.rect(120, 150, 1680, wallBase - 150), "#efe3c6", 4);
      inked(ctx, (c) => c.rect(100, 120, 1720, 36), "#d6a13f", 4);
      // Art Deco mahogany cabin double doors center
      inked(ctx, (c) => c.rect(760, wallBase - 310, 400, 310), "#5e2830", 4);
      inked(ctx, (c) => c.rect(790, wallBase - 280, 165, 280), "#7c323d", 3.5);
      inked(ctx, (c) => c.rect(965, wallBase - 280, 165, 280), "#7c323d", 3.5);
      // Upper porthole with glowing cabin light & silhouette of red curls (Lucy!)
      inked(ctx, (c) => ellipsePath(c, 960, 224, 58, 58), "#d6a13f", 4);
      inked(ctx, (c) => ellipsePath(c, 960, 224, 46, 46), "#f6d78a", 3);
      flat(ctx, (c) => ellipsePath(c, 966, 228, 22, 26), "#c85224");
      // Festive string lights across deck
      line(ctx, (c) => {
        c.moveTo(120, 155);
        c.quadraticCurveTo(960, 230, 1800, 155);
      }, 3, INK);
      for (let i = 1; i < 16; i++) {
        const t = i / 16;
        const bx = 120 + t * 1680;
        const by = 155 + Math.sin(t * Math.PI) * 38;
        inked(ctx, (c) => ellipsePath(c, bx, by + 10, 8, 10), i % 2 === 0 ? "#f2c14e" : "#fbf8f0", 2);
      }
      drawVintageSign(ctx, 640, 42, 640, 62, "KEWPIE'S KICKING KLIPPER", "#5e2830", "#f2c14e");
      break;
    }
  }
}

/** Paint static room wall + floor into one cached 1920xH offscreen surface (rebuilt only on stage change). */
function paintRoomBackdrop(ctx: Ctx, L: LevelDef, A: Assets) {
  const totalH = Math.ceil(L.wallBase + L.depth * FLOOR_SY);
  paintBackWall(ctx, L.id, A, L.wallBase);

  const y0 = L.wallBase;
  const floorH = totalH - y0;

  if (L.id === "bertie") {
    const rowH = 100 * FLOOR_SY;
    const rows = Math.ceil(L.depth / 100);
    for (let r = 0; r < rows; r++) {
      const ry0 = Math.round(y0 + r * rowH);
      const ry1 = Math.round(y0 + (r + 1) * rowH);
      for (let c = 0; c < 20; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? ROOM.tileCream : ROOM.tileBlack;
        ctx.fillRect(c * 96, ry0, 96, ry1 - ry0);
      }
    }
    ctx.strokeStyle = ROOM.grout;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let r = 0; r <= rows; r++) {
      const yy = Math.round(y0 + r * rowH) + 0.5;
      ctx.moveTo(0, yy);
      ctx.lineTo(1920, yy);
    }
    for (let c = 0; c <= 20; c++) {
      ctx.moveTo(c * 96 + 0.5, y0);
      ctx.lineTo(c * 96 + 0.5, totalH);
    }
    ctx.stroke();
  } else if (L.id === "charlie") {
    // Wet alley cobblestones
    ctx.fillStyle = "#3f434a";
    ctx.fillRect(0, y0, 1920, floorH);
    ctx.strokeStyle = "#24272c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let r = 0; r * 44 < floorH; r++) {
      const yy = y0 + r * 44;
      ctx.moveTo(0, yy);
      ctx.lineTo(1920, yy);
      const off = (r % 2) * 48;
      for (let x = off; x < 1920; x += 96) {
        ctx.moveTo(x, yy);
        ctx.lineTo(x, Math.min(totalH, yy + 44));
      }
    }
    ctx.stroke();
  } else if (L.id === "desi") {
    // Straight-on dark iron fire-escape grating over open night sky & brownstone facade!
    // 1. Paint iron grating across the whole playfield
    ctx.fillStyle = "#383e48";
    ctx.fillRect(0, y0, 1920, floorH);
    ctx.strokeStyle = "#22262e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let yy = y0; yy < totalH; yy += 24) {
      ctx.moveTo(120, yy);
      ctx.lineTo(1800, yy);
    }
    for (let xx = 120; xx <= 1800; xx += 48) {
      ctx.moveTo(xx, y0);
      ctx.lineTo(xx, totalH);
    }
    ctx.stroke();
    // 2. Paint `void` bands as open night sky (flanks) and brick brownstone facade with lit windows (between landings)!
    for (const o of L.obstacles) {
      if (o.kind !== "void") continue;
      const vx = o.x;
      const vy = y0 + o.y * FLOOR_SY;
      const vw = o.w ?? 0;
      const vh = (o.h ?? 0) * FLOOR_SY;
      if (vx === 0 || vx >= 1800) {
        ctx.fillStyle = "#191f34";
        ctx.fillRect(vx, vy, vw, vh);
      } else {
        drawBrickWall(ctx, vx, vy, vw, vh, "#6d3d30", "#46251d");
        for (let wx = vx + 110; wx < vx + vw - 140; wx += 310) {
          inked(ctx, (c) => c.rect(wx, vy + 12, 110, Math.max(40, vh - 24)), "#f3d58a", 3.5);
        }
        // Heavy iron girder border along landing edges
        inked(ctx, (c) => c.rect(vx, vy, vw, 10), "#252930", 3);
        inked(ctx, (c) => c.rect(vx, vy + vh - 10, vw, 10), "#252930", 3);
      }
    }
  } else if (L.id === "tippi") {
    // Dark crimson-lacquered cabaret floorboards
    ctx.fillStyle = "#4d232b";
    ctx.fillRect(0, y0, 1920, floorH);
    ctx.strokeStyle = "#2a1218";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let yy = y0; yy < totalH; yy += 44) {
      ctx.moveTo(0, yy);
      ctx.lineTo(1920, yy);
    }
    ctx.stroke();
  } else if (L.id === "bessie") {
    // Art Deco purple-and-cream ballroom checkerboard
    const rowH = 100 * FLOOR_SY;
    const rows = Math.ceil(L.depth / 100);
    for (let r = 0; r < rows; r++) {
      const ry0 = Math.round(y0 + r * rowH);
      const ry1 = Math.round(y0 + (r + 1) * rowH);
      for (let c = 0; c < 20; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#433258" : "#221a2d";
        ctx.fillRect(c * 96, ry0, 96, ry1 - ry0);
      }
    }
  } else if (L.id === "harry") {
    // Industrial hangar concrete slabs
    ctx.fillStyle = "#6c6f72";
    ctx.fillRect(0, y0, 1920, floorH);
    ctx.strokeStyle = "#484b4e";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let yy = y0; yy < totalH; yy += 120) {
      ctx.moveTo(0, yy);
      ctx.lineTo(1920, yy);
    }
    for (let xx = 0; xx <= 1920; xx += 240) {
      ctx.moveTo(xx, y0);
      ctx.lineTo(xx, totalH);
    }
    ctx.stroke();
  } else if (L.id === "ivy") {
    // Weathered timber wharf planks
    ctx.fillStyle = "#5c4a38";
    ctx.fillRect(0, y0, 1920, floorH);
    ctx.strokeStyle = "#33281d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let yy = y0; yy < totalH; yy += 38) {
      ctx.moveTo(0, yy);
      ctx.lineTo(1920, yy);
    }
    ctx.stroke();
  } else if (L.id === "kewpie") {
    // Ten polished maple bowling lanes with dark teak gutters!
    ctx.fillStyle = "#5e3820";
    ctx.fillRect(0, y0, 1920, floorH);
    for (let lane = 0; lane < 10; lane++) {
      const lx = 140 + lane * 164;
      ctx.fillStyle = lane % 2 === 0 ? "#e6c382" : "#ddb671";
      ctx.fillRect(lx, y0, 146, floorH);
      ctx.strokeStyle = "#946f38";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx + 0.5, y0, 145, floorH);
      // Classic bowling arrows every 280 px
      ctx.fillStyle = "#5e3820";
      for (let ay = y0 + 180; ay < totalH; ay += 320) {
        ctx.beginPath();
        ctx.moveTo(lx + 73, ay - 16);
        ctx.lineTo(lx + 83, ay + 6);
        ctx.lineTo(lx + 63, ay + 6);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Crisp horizon floor seam
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, y0);
  ctx.lineTo(1920, y0);
  ctx.stroke();
}

export function drawRoomBackdrop(ctx: Ctx, L: LevelDef, A: Assets, camY: number, clockMin: number) {
  const totalH = Math.ceil(L.wallBase + L.depth * FLOOR_SY);
  const key = `${L.id}:room:${A["wall-room.jpg"] ? 1 : 0}`;
  const cached = getCachedBackdrop(key, 1920, totalH, (c) => paintRoomBackdrop(c, L, A));
  if (cached) {
    const sy = Math.max(0, Math.min(totalH - 1080, Math.round(camY)));
    const sh = Math.min(1080, totalH - sy);
    ctx.drawImage(cached, 0, sy, 1920, sh, 0, 0, 1920, sh);
  } else {
    ctx.save();
    ctx.translate(0, -Math.round(camY));
    paintRoomBackdrop(ctx, L, A);
    ctx.restore();
  }
  if (L.id === "bertie") {
    const wallTop = L.wallBase - WALL_SRC_H - Math.round(camY);
    drawClockHands(ctx, CLOCK.x, wallTop + CLOCK.srcY - 100, clockMin);
  }
}

/** Paint true side-view boss stage (wall + perspective floor strip + vignette) into cached 1920x1080 surface. */
function paintBossStage(ctx: Ctx, id: BossId, A: Assets) {
  const wallTop = BOSS_FLOOR_Y - 140 - WALL_SRC_H;
  const floorTop = wallTop + WALL_SRC_H + 60;

  if (id === "kewpie") {
    // Below-deck industrial engine room (SCRIPT Scene 20: pipes, brass boilers, steam gauges)
    ctx.fillStyle = "#2b292e";
    ctx.fillRect(0, 0, 1920, 1080);
    for (let x = 120; x < 1860; x += 340) {
      inked(ctx, (c) => c.rect(x, 80, 180, floorTop - 80), "#464148", 4);
      inked(ctx, (c) => ellipsePath(c, x + 90, 260, 48, 48), "#d6a13f", 4);
      inked(ctx, (c) => ellipsePath(c, x + 90, 260, 34, 34), PARCHMENT.light, 3);
      line(ctx, (c) => {
        c.moveTo(x + 90, 260);
        c.lineTo(x + 112, 240);
      }, 4, "#b8323a");
    }
    // Overhead copper steam pipes
    for (const py of [110, 165]) {
      inked(ctx, (c) => c.rect(0, py, 1920, 28), "#a66238", 4);
      flat(ctx, (c) => c.rect(0, py + 5, 1920, 6), "#cf8756");
    }
  } else {
    paintBackWall(ctx, id, A, wallTop + WALL_SRC_H);
    if (id === "bertie" && A["wall-barfront.png"]) {
      ctx.drawImage(A["wall-barfront.png"], 390, wallTop + 540);
    }
  }

  // Slight-perspective boss floor strip (GDD §4.4)
  const floorColors: Record<BossId, [string, string]> = {
    bertie: [ROOM.tileCream, ROOM.tileBlack],
    charlie: ["#474c54", "#353940"],
    desi: ["#3e4450", "#2c303a"],
    tippi: ["#5e2632", "#421822"],
    bessie: ["#4a3664", "#241b33"],
    harry: ["#727578", "#585b5e"],
    ivy: ["#68523d", "#4e3d2c"],
    kewpie: ["#454850", "#2f323a"],
  };
  const [colA, colB] = floorColors[id];
  const rows = 7;
  const vp = 960;
  for (let r = 0; r < rows; r++) {
    const ta = r / rows;
    const tb = (r + 1) / rows;
    const ya = floorTop + (1080 - floorTop) * (ta * ta * 0.5 + ta * 0.5);
    const yb = floorTop + (1080 - floorTop) * (tb * tb * 0.5 + tb * 0.5);
    const sa = 1 + ta * 0.6;
    const sb = 1 + tb * 0.6;
    for (let c = -14; c < 14; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? colA : colB;
      ctx.beginPath();
      ctx.moveTo(vp + c * 96 * sa, ya);
      ctx.lineTo(vp + (c + 1) * 96 * sa, ya);
      ctx.lineTo(vp + (c + 1) * 96 * sb, yb);
      ctx.lineTo(vp + c * 96 * sb, yb);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.fillStyle = "#1c1815";
  ctx.fillRect(0, wallTop + WALL_SRC_H, 1920, 60);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, floorTop);
  ctx.lineTo(1920, floorTop);
  ctx.stroke();

  // Static soft vignette baked once into the stage cache
  const vg = ctx.createRadialGradient(960, 600, 480, 960, 600, 1150);
  vg.addColorStop(0, "rgba(20,10,4,0)");
  vg.addColorStop(1, "rgba(20,10,4,0.44)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, 1920, 1080);
}

export function drawBossStageBackdrop(ctx: Ctx, id: BossId, A: Assets, clockMin: number) {
  const key = `${id}:boss:${A["wall-room.jpg"] ? 1 : 0}:${A["wall-barfront.png"] ? 1 : 0}`;
  const cached = getCachedBackdrop(key, 1920, 1080, (c) => paintBossStage(c, id, A));
  if (cached) {
    ctx.drawImage(cached, 0, 0);
  } else {
    paintBossStage(ctx, id, A);
  }
  if (id === "bertie") {
    const wallTop = BOSS_FLOOR_Y - 140 - WALL_SRC_H;
    drawClockHands(ctx, CLOCK.x, wallTop + 98, clockMin);
  }
}

/** Pre-baked 480x270 room vignette (16x cheaper fill rate than 1920x1080 radial gradient per frame). */
export function drawRoomVignette(ctx: Ctx, warm: boolean) {
  const key = warm ? "vig-warm" : "vig-cool";
  const c = getCachedVignette(key, (vc, w, h) => {
    if (warm) {
      for (const lx of [102, 372]) {
        const grd = vc.createRadialGradient(lx, 96, 6, lx, 96, 130);
        grd.addColorStop(0, "rgba(255,184,74,0.16)");
        grd.addColorStop(1, "rgba(255,184,74,0)");
        vc.fillStyle = grd;
        vc.fillRect(0, 0, w, h);
      }
    }
    const vg = vc.createRadialGradient(w / 2, h * 0.52, w * 0.27, w / 2, h * 0.52, w * 0.6);
    vg.addColorStop(0, "rgba(20,10,4,0)");
    vg.addColorStop(1, "rgba(20,10,4,0.40)");
    vc.fillStyle = vg;
    vc.fillRect(0, 0, w, h);
  });
  if (c) ctx.drawImage(c, 0, 0, 1920, 1080);
}
