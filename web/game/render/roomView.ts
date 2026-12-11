/** Room-mode renderer: straight-on, front-facing playfield over the canonical Bertie's wall. */
import type { Assets } from "../engine/assets";
import type { GameState } from "../logic/game";
import { LEVEL } from "../logic/game";
import { FLOOR_SY } from "../logic/projection";
import { dancerPositions, enemiesLeft, type RoomState } from "../logic/room";
import { TOWEL } from "../data/difficulty";
import { drawCouple, drawMusician, drawPatronBust } from "./crowd";
import { drawFx, type Fx } from "./fx";
import { label, panel, playerHud, text, type Fonts } from "./hud";
import { contactShadow, type Ctx } from "./ink";
import { ROOM } from "./palette";
import {
  drawBoothBack,
  drawBoothFront,
  drawCurtain,
  drawGlassShards,
  drawHotdog,
  drawPie,
  drawPlant,
  drawPuddle,
  drawStage,
  drawStool,
  drawTableBack,
  drawTableFront,
  drawTray,
} from "./props";
import { drawSonny, type SonnyAction, type SonnyView } from "./sonny";
import { drawWaitress, type WaitressPose } from "./waitress";

export const SONNY_H = 210;
export const WAITRESS_H = 190;
export const BERTIE_H = 480;
const WALL_SRC_H = 635; // wall-room.jpg height (source y 100..735)
const CLOCK = { x: 942, srcY: 198 };

export function sonnyLook(facing: string): { view: SonnyView; dir: 1 | -1 } {
  if (facing === "left") return { view: "side", dir: -1 };
  if (facing === "right") return { view: "side", dir: 1 };
  return { view: facing === "back" ? "back" : "front", dir: 1 };
}

export function drawClockHands(ctx: Ctx, cx: number, cy: number, minutes: number) {
  const m = minutes % 60;
  const h = 11 + Math.floor(minutes / 60);
  const ma = (m / 60) * Math.PI * 2 - Math.PI / 2;
  const ha = (((h % 12) + m / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  ctx.save();
  ctx.strokeStyle = "#0d0a07";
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
  ctx.fillStyle = "#0d0a07";
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawProjectileSprite(ctx: Ctx, A: Assets, kind: string, x: number, y: number, spin: number, scale = 1) {
  if (kind === "tray") return drawTray(ctx, x, y, spin);
  const img = kind === "bottle" ? A["prop-bottle.png"] : kind === "shaker" ? A["prop-shaker.png"] : A["prop-martini.png"];
  if (!img) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  if (kind === "gold") {
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "rgba(242,193,78,0.55)";
    ctx.fillRect(-img.width / 2, -img.height / 2, img.width, img.height);
  }
  ctx.restore();
}

export function drawBertieCutout(ctx: Ctx, A: Assets, pose: "crossed" | "juggle", x: number, feetY: number, h: number, faceLeft: boolean, squash = 0, lean = 0) {
  const img = pose === "juggle" ? A["bertie-juggle.png"] : A["bertie-crossed.png"];
  if (!img) return;
  const s = h / img.height;
  ctx.save();
  ctx.translate(x, feetY);
  ctx.rotate(lean);
  ctx.scale(s * (faceLeft && pose === "juggle" ? -1 : 1) * (1 + squash), s * (1 - squash));
  ctx.drawImage(img, -img.width / 2, -img.height);
  ctx.restore();
}

interface Drawable {
  y: number;
  draw: () => void;
}

export function drawRoom(ctx: Ctx, g: GameState, room: RoomState, A: Assets, fx: Fx, F: Fonts, time: number, debug: Set<string>) {
  const L = LEVEL;
  const camY = Math.round(room.cam.y);
  const sy = (y: number, z = 0) => L.wallBase + y * FLOOR_SY - z - camY;

  ctx.fillStyle = ROOM.tileBlack;
  ctx.fillRect(0, 0, 1920, 1080);
  // flat cornice band + canonical wall layer
  ctx.fillStyle = ROOM.cornice;
  ctx.fillRect(0, 0, 1920, Math.max(0, L.wallBase - WALL_SRC_H - camY + 2));
  const wall = A["wall-room.jpg"];
  const wallTop = L.wallBase - WALL_SRC_H - camY;
  if (wall) ctx.drawImage(wall, 0, wallTop);
  drawClockHands(ctx, CLOCK.x, wallTop + CLOCK.srcY - 100, 47 + room.frame / 1500);

  // orthographic checkerboard floor (whole-pixel tiles, thin ink grout)
  const rowH = 100 * FLOOR_SY;
  const firstRow = Math.max(0, Math.floor((camY - L.wallBase) / rowH));
  const lastRow = Math.ceil(L.depth / 100);
  for (let r = firstRow; r < lastRow; r++) {
    const y0 = Math.round(sy(r * 100));
    const y1 = Math.round(sy((r + 1) * 100));
    if (y0 > 1080) break;
    for (let c = 0; c < 20; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? ROOM.tileCream : ROOM.tileBlack;
      ctx.fillRect(c * 96, y0, 96, y1 - y0);
    }
  }
  ctx.strokeStyle = ROOM.grout;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let r = firstRow; r <= lastRow; r++) {
    const yy = Math.round(sy(r * 100)) + 0.5;
    if (yy > 1080) break;
    ctx.moveTo(0, yy);
    ctx.lineTo(1920, yy);
  }
  for (let c = 0; c <= 20; c++) {
    ctx.moveTo(c * 96 + 0.5, Math.max(0, sy(0)));
    ctx.lineTo(c * 96 + 0.5, sy(L.depth));
  }
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, sy(0));
  ctx.lineTo(1920, sy(0));
  ctx.stroke();

  // floor hazards
  for (const h of room.hazards) {
    if (h.kind === "puddle") drawPuddle(ctx, h.x, sy(h.y), h.r, h.r * FLOOR_SY, time);
    else drawGlassShards(ctx, h.x, sy(h.y), h.r, Math.round(h.x + h.y));
  }

  const items: Drawable[] = [];
  const p = room.player;
  for (const o of L.obstacles) {
    if (o.kind === "table") {
      items.push({
        y: o.y,
        draw: () => {
          const x = o.x;
          const y = sy(o.y);
          drawTableBack(ctx, x, y);
          const pats = o.patrons ?? [];
          pats.forEach((v, i) => {
            const px = pats.length === 1 ? x : x + (i === 0 ? -30 : 30);
            drawPatronBust(ctx, px, y - 56, v, 0.95, time, p.x > px ? 1 : -1);
          });
          drawTableFront(ctx, x, y, time, Math.round(o.x / 10));
        },
      });
    } else if (o.kind === "stool") {
      items.push({ y: o.y, draw: () => drawStool(ctx, o.x, sy(o.y)) });
    } else if (o.kind === "plant") {
      items.push({ y: o.y, draw: () => drawPlant(ctx, o.x, sy(o.y), time) });
    } else if (o.kind === "booth") {
      items.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          const top = sy(o.y + 20);
          const bottom = sy(o.y + (o.h ?? 0));
          drawBoothBack(ctx, o.x + 6, top, (o.w ?? 0) - 12, 0);
          (o.patrons ?? []).forEach((v, i) => drawPatronBust(ctx, o.x + 52 + i * 62, bottom - 74, v, 0.9, time, 1));
          drawBoothFront(ctx, o.x + 6, bottom, (o.w ?? 0) - 12);
        },
      });
    } else if (o.kind === "stage") {
      items.push({
        y: o.y,
        draw: () => {
          drawStage(ctx, o.x, sy(o.y) - 34, o.w ?? 0, sy(o.y + (o.h ?? 0)));
          drawCurtain(ctx, o.x + 40, sy(o.y) - 300, (o.w ?? 0) - 40, 270);
        },
      });
      ([0, 1, 2] as const).forEach((k) => {
        const my = o.y + 120 + k * 170;
        items.push({ y: my, draw: () => drawMusician(ctx, o.x + 70 + (k % 2) * 60, sy(my) - 34, k, 1.1, time) });
      });
    } else if (o.kind === "bar") {
      // live Bertie stands between the wall layer and the bar-front layer
      items.push({
        y: 30,
        draw: () => {
          const lob = L.lobber!;
          const juggling = room.lobWind > 0;
          const bob = Math.sin(time * 0.07) * 3;
          // clipped at the counter so his feet never show under the bar base
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, 1920, Math.max(0, L.wallBase - 40 - camY));
          ctx.clip();
          drawBertieCutout(ctx, A, juggling ? "juggle" : "crossed", lob.x, L.wallBase - 305 + BERTIE_H - camY + bob, BERTIE_H, p.x < lob.x, juggling ? Math.sin(room.lobWind * 0.4) * 0.03 : 0);
          ctx.restore();
          const bar = A["wall-barfront.png"];
          if (bar) ctx.drawImage(bar, 390, L.wallBase - 95 - camY);
        },
      });
    }
  }
  for (const d of dancerPositions(L, room)) items.push({ y: d.y, draw: () => drawCouple(ctx, d.x, sy(d.y), d.phase, 190, time) });
  for (const k of room.pickups) {
    items.push({
      y: k.y,
      draw: () => {
        const bob = Math.sin(time * 0.1 + k.id) * 4;
        contactShadow(ctx, k.x, sy(k.y), 24, 7);
        if (k.kind === "pie") drawPie(ctx, k.x, sy(k.y, 18) + bob, 1);
        else drawHotdog(ctx, k.x, sy(k.y, 18) + bob, 1);
      },
    });
  }
  for (const e of room.enemies) {
    items.push({
      y: e.y,
      draw: () => {
        const look = sonnyLook(e.facing);
        const pose: WaitressPose = e.state === "approach" ? (Math.hypot(e.vx, e.vy) > 0.4 ? "walk" : "idle") : e.state === "windup" ? "windup" : e.state === "swing" ? "swing" : e.state === "throwWind" ? "throwWind" : e.state === "hurt" ? "hurt" : e.state === "ko" ? "ko" : "idle";
        const x = e.x;
        const y = sy(e.y);
        contactShadow(ctx, x, y, 34, 10);
        ctx.save();
        if (e.state === "ko") ctx.globalAlpha = Math.max(0, 1 - e.sf / 50);
        drawWaitress(ctx, x, y, { view: look.view, dir: look.dir, pose, phase: e.walkT * 0.06, t: e.sf / 24, time: time + e.id * 13, height: WAITRESS_H });
        if (e.hitFlash > 0) {
          ctx.globalAlpha = 0.5;
          ctx.globalCompositeOperation = "lighter";
          drawWaitress(ctx, x, y, { view: look.view, dir: look.dir, pose, phase: e.walkT * 0.06, t: e.sf / 24, time: time + e.id * 13, height: WAITRESS_H });
        }
        ctx.restore();
        if (e.state === "windup" || e.state === "throwWind") text(ctx, "!", x, y - WAITRESS_H - 18, 56, F.display, { align: "center", color: "#f2c14e", outline: 8 });
      },
    });
  }
  items.push({
    y: p.y,
    draw: () => {
      const x = p.x;
      const y = sy(p.y);
      contactShadow(ctx, x, y, 40, 11);
      if (room.towel.phase === "open") {
        ctx.save();
        ctx.strokeStyle = ROOM.neon;
        ctx.lineWidth = 4;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.ellipse(x, y - 4, TOWEL.radius, TOWEL.radius * FLOOR_SY, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const look = sonnyLook(p.facing);
      const towel = room.towel.phase === "open" || room.towel.phase === "late" ? "towel" : room.towel.phase === "holding" ? "hold" : null;
      const action: SonnyAction = p.state === "hurt" ? "hurt" : p.state === "dodge" ? "dodge" : p.state === "light" ? "light" : p.state === "heavy" ? "heavy" : p.state === "throw" ? "throw" : towel ?? (p.state === "walk" ? "walk" : "idle");
      const t = p.state === "light" ? p.sf / 16 : p.state === "heavy" ? p.sf / 32 : p.state === "throw" ? p.sf / 12 : p.state === "dodge" ? p.sf / 18 : 0;
      ctx.save();
      if (p.invuln > 0 && p.state !== "hurt" && Math.floor(time / 4) % 2 === 0) ctx.globalAlpha = 0.45;
      drawSonny(ctx, x, y, { view: look.view, dir: look.dir, action, phase: p.walkT * 0.055, t, time, height: SONNY_H });
      ctx.restore();
      if (room.towel.phase === "holding" && room.towel.heldKind) drawProjectileSprite(ctx, A, room.towel.heldKind, x, y - SONNY_H - 30, 0, 1);
    },
  });
  for (const pr of room.projectiles) {
    items.push({
      y: pr.y,
      draw: () => {
        contactShadow(ctx, pr.x, sy(pr.y), 18 * Math.max(0.4, 1 - pr.z / 400), 6);
        drawProjectileSprite(ctx, A, pr.kind, pr.x, sy(pr.y, pr.z + 40), pr.spin, 1);
      },
    });
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // warm chandelier light + vignette (static; no animated grain)
  ctx.save();
  for (const lx of [410, 1490]) {
    const gy = sy(120);
    const grd = ctx.createRadialGradient(lx, gy, 20, lx, gy, 520);
    grd.addColorStop(0, "rgba(255,184,74,0.16)");
    grd.addColorStop(1, "rgba(255,184,74,0)");
    ctx.fillStyle = grd;
    ctx.fillRect(lx - 520, gy - 520, 1040, 1040);
  }
  const vg = ctx.createRadialGradient(960, 560, 520, 960, 560, 1150);
  vg.addColorStop(0, "rgba(20,10,4,0)");
  vg.addColorStop(1, "rgba(20,10,4,0.42)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, 1920, 1080);
  ctx.restore();

  drawFx(ctx, fx, "room", (x, y) => [x, sy(y, 90)], F.display);

  if (debug.has("hitboxes")) {
    ctx.save();
    ctx.strokeStyle = "#ff00ff";
    ctx.lineWidth = 2;
    for (const o of L.obstacles) {
      ctx.beginPath();
      if (o.shape === "circle") ctx.ellipse(o.x, sy(o.y), o.r ?? 0, (o.r ?? 0) * FLOOR_SY, 0, 0, Math.PI * 2);
      else ctx.rect(o.x, sy(o.y), o.w ?? 0, (o.h ?? 0) * FLOOR_SY);
      ctx.stroke();
    }
    ctx.restore();
  }

  // HUD
  playerHud(ctx, A, F, p.hp, g.lives, g.score, `WAITRESSES LEFT: ${enemiesLeft(L, room)}`);
  if (room.tutorial === "active") {
    panel(ctx, 560, 930, 800, 110);
    text(ctx, `HOLD  ${label("towel")}  TO CATCH THE TRAY!`, 960, 985, 46, F.hand, { align: "center" });
    text(ctx, "time it as it reaches you: PERFECT = slow-mo + triple damage", 960, 1024, 26, F.hand, { align: "center", color: "#6e2430" });
  } else if (room.towel.phase === "holding" && room.catches <= 2) {
    panel(ctx, 610, 950, 700, 80);
    text(ctx, "AIM WITH MOVE, RELEASE TO THROW IT BACK!", 960, 1002, 40, F.hand, { align: "center" });
  }
  if (room.message) {
    text(ctx, room.message.text, 960, 220, 58, F.display, { align: "center", color: "#f3e6c8", outline: 10 });
  }
}
