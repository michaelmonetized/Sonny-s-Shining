/** Boss-mode renderer: true side view in front of the Bertie-free canonical wall. */
import type { Assets } from "../engine/assets";
import { BOSS } from "../logic/game";
import type { GameState } from "../logic/game";
import type { BossState } from "../logic/boss";
import { stepLabel } from "../logic/fatality";
import { drawFx, type Fx } from "./fx";
import { healthBar, label, lettering, panel, playerHud, text, type Fonts } from "./hud";
import { contactShadow, type Ctx } from "./ink";
import { ROOM } from "./palette";
import { drawBertieCutout, drawClockHands } from "./roomView";

/** Boss scale keeps the room ratio (Sonny : Bertie ~ 210 : 480) at the cutout's native height. */
const BERTIE_H = 520;
const SONNY_H = 236;
import { drawSonny, type SonnyAction } from "./sonny";

export const FLOOR_Y = 900;
const WALL_SCALE = 1;

function projectile(ctx: Ctx, A: Assets, kind: string, x: number, y: number, spin: number) {
  const img = kind === "bottle" ? A["prop-bottle.png"] : kind === "shaker" ? A["prop-shaker.png"] : A["prop-martini.png"];
  if (!img) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  if (kind === "gold") {
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "rgba(242,193,78,0.6)";
    ctx.fillRect(-img.width / 2, -img.height / 2, img.width, img.height);
  }
  ctx.restore();
}

export function drawBossStage(ctx: Ctx, A: Assets, time: number, clockMin: number) {
  ctx.fillStyle = ROOM.cornice;
  ctx.fillRect(0, 0, 1920, 1080);
  const wall = A["wall-room.jpg"];
  const top = FLOOR_Y - 140 - 635 * WALL_SCALE;
  if (wall) ctx.drawImage(wall, 0, top, 1920, 635 * WALL_SCALE);
  drawClockHands(ctx, 942, top + 98 * WALL_SCALE, clockMin);
  const bar = A["wall-barfront.png"];
  if (bar) ctx.drawImage(bar, 390, top + 540 * WALL_SCALE);
  // perspective checkerboard strip ("slight perspective" for depth, GDD §4.4)
  const y0 = top + 635 * WALL_SCALE + 60;
  const rows = 7;
  const vp = 960;
  for (let r = 0; r < rows; r++) {
    const ta = r / rows;
    const tb = (r + 1) / rows;
    const ya = y0 + (1080 - y0) * (ta * ta * 0.5 + ta * 0.5);
    const yb = y0 + (1080 - y0) * (tb * tb * 0.5 + tb * 0.5);
    const sa = 1 + ta * 0.6;
    const sb = 1 + tb * 0.6;
    for (let c = -14; c < 14; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? ROOM.tileCream : ROOM.tileBlack;
      ctx.beginPath();
      ctx.moveTo(vp + c * 96 * sa, ya);
      ctx.lineTo(vp + (c + 1) * 96 * sa, ya);
      ctx.lineTo(vp + (c + 1) * 96 * sb, yb);
      ctx.lineTo(vp + c * 96 * sb, yb);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.fillStyle = ROOM.tileBlack;
  ctx.fillRect(0, top + 635 * WALL_SCALE, 1920, 60);
  ctx.strokeStyle = "#0d0a07";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, y0);
  ctx.lineTo(1920, y0);
  ctx.stroke();
  const vg = ctx.createRadialGradient(960, 600, 480, 960, 600, 1150);
  vg.addColorStop(0, "rgba(20,10,4,0)");
  vg.addColorStop(1, "rgba(20,10,4,0.45)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, 1920, 1080);
  void time;
}

export function drawBoss(ctx: Ctx, g: GameState, s: BossState, A: Assets, fx: Fx, F: Fonts, time: number) {
  drawBossStage(ctx, A, time, 58 + s.frame / 3600);
  const b = s.boss;
  const p = s.player;
  const def = BOSS;

  // Bertie: whole-figure transforms only (bob on the beat, squash on throw, lean on telegraph, hit flash, shake)
  const beat = b.enraged ? def.enrageBeat : def.beat;
  const bob = Math.sin((s.frame / beat) * Math.PI) * 6;
  const tele = b.phase === "telegraph";
  const lean = tele ? -0.06 - Math.sin(b.pf * 0.5) * 0.02 : b.pose === "lean" ? -0.08 : b.pose === "dazed" ? Math.sin(time * 0.08) * 0.08 : 0;
  const squash = b.phase === "active" && b.pf % beat < 6 && b.pose === "juggle" ? 0.04 : 0;
  const shake = b.shake > 0 ? Math.sin(b.shake * 3) * b.shake : 0;
  const pose = b.pose === "juggle" ? "juggle" : "crossed";
  contactShadow(ctx, b.x, FLOOR_Y, 150, 22);
  drawBertieCutout(ctx, A, pose, b.x + shake, FLOOR_Y + bob * 0.3, BERTIE_H + bob, true, squash, lean);
  if (b.flash > 0 && !g.save.settings.reducedFlashing) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.globalCompositeOperation = "lighter";
    drawBertieCutout(ctx, A, pose, b.x + shake, FLOOR_Y + bob * 0.3, BERTIE_H + bob, true, squash, lean);
    ctx.restore();
  }
  if (b.pose === "dazed") {
    for (let i = 0; i < 4; i++) {
      const a = time * 0.12 + (i * Math.PI) / 2;
      text(ctx, "★", b.x + Math.cos(a) * 90, FLOOR_Y - BERTIE_H + 30 + Math.sin(a) * 20, 44, F.display, { align: "center", color: "#f2c14e", outline: 6 });
    }
  }
  if (tele && b.pattern !== "taunt") text(ctx, "!", b.x - 40, FLOOR_Y - BERTIE_H - 10, 90, F.display, { align: "center", color: "#f2c14e", outline: 10 });
  if (b.pattern === "taunt" && b.phase === "active") text(ctx, "OPEN! HIT HIM!", b.x, FLOOR_Y - BERTIE_H - 20, 46, F.display, { align: "center", color: "#86e4e0", outline: 8 });

  // Sonny: side view, same rig and same 210 px scale as room mode
  contactShadow(ctx, p.x, FLOOR_Y, 44, 12);
  const towel = s.towel.phase === "open" || s.towel.phase === "late" ? "towel" : s.towel.phase === "holding" ? "hold" : null;
  const action: SonnyAction =
    p.state === "hurt" ? "hurt" : p.state === "dodge" ? "dodge" : p.state === "light" ? "light" : p.state === "heavy" ? "heavy" : p.state === "throw" ? "throw" : towel ?? (p.state === "walk" ? "walk" : "idle");
  const t = p.state === "light" ? p.sf / 16 : p.state === "heavy" ? p.sf / 32 : p.state === "throw" ? p.sf / 12 : p.state === "dodge" ? p.sf / 18 : 0;
  ctx.save();
  if (p.invuln > 0 && p.state !== "hurt" && Math.floor(time / 4) % 2 === 0) ctx.globalAlpha = 0.45;
  const crouch = p.crouching ? 0.62 : 1;
  ctx.translate(p.x, FLOOR_Y - p.y);
  ctx.scale(1, crouch);
  drawSonny(ctx, 0, 0, { view: "side", dir: 1, action: p.crouching ? "idle" : action, phase: p.walkT * 0.05, t, time, height: SONNY_H });
  ctx.restore();
  if (p.crouching) text(ctx, "BLOCK", p.x, FLOOR_Y - 150, 28, F.hand, { align: "center", color: "#86e4e0", outline: 5 });
  if (s.towel.phase === "open") {
    ctx.save();
    ctx.strokeStyle = ROOM.neon;
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(p.x, FLOOR_Y - p.y - SONNY_H / 2, 108, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (s.towel.phase === "holding" && s.towel.heldKind) projectile(ctx, A, s.towel.heldKind, p.x + 10, FLOOR_Y - p.y - SONNY_H - 30, 0);

  for (const pr of s.projectiles) {
    contactShadow(ctx, pr.x, FLOOR_Y, 16, 5);
    projectile(ctx, A, pr.kind, pr.x, FLOOR_Y - pr.y, pr.spin);
  }
  drawFx(ctx, fx, "boss", (x, y) => [x, FLOOR_Y - y], F.display);

  // HUD: green 3-segment player bar, red segmented boss bar (GDD §4.1)
  playerHud(ctx, A, F, p.hp, g.lives, g.score);
  panel(ctx, 1110, 980, 790, 80);
  lettering(ctx, A, "letter-bertie", 1126, 986, 64);
  const segs = 7;
  const per = b.hp.max / segs;
  for (let i = 0; i < segs; i++) {
    const f = Math.max(0, Math.min(1, (b.hp.hp - i * per) / per));
    const x = 1300 + i * 82;
    ctx.fillStyle = "#2b2420";
    ctx.beginPath();
    ctx.roundRect(x, 1000, 74, 34, 8);
    ctx.fill();
    ctx.strokeStyle = "#0d0a07";
    ctx.lineWidth = 3;
    ctx.stroke();
    if (f > 0) {
      ctx.fillStyle = b.enraged ? "#e8743b" : "#b8323a";
      ctx.beginPath();
      ctx.roundRect(x + 3, 1003, 68 * f, 28, 6);
      ctx.fill();
    }
  }
  void healthBar;

  if (s.phase === "finish" && s.matcher) {
    const m = s.matcher;
    panel(ctx, 560, 140, 800, 150);
    text(ctx, "FINISH HIM!", 960, 205, 72, F.display, { align: "center", color: "#b8323a", outline: 8 });
    m.steps.forEach((st, i) => {
      const x = 960 + (i - (m.steps.length - 1) / 2) * 110;
      const done = i < m.index;
      ctx.fillStyle = done ? "#5fa04e" : "#f3e6c8";
      ctx.strokeStyle = "#0d0a07";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x - 40, 224, 80, 56, 10);
      ctx.fill();
      ctx.stroke();
      const lb = stepLabel(st, true);
      text(ctx, lb === "J" ? label("light") : lb, x, 266, lb === "J" && label("light").length > 2 ? 26 : 44, F.hand, { align: "center" });
    });
    const left = 1 - m.frames / m.window;
    ctx.fillStyle = "#b8323a";
    ctx.fillRect(600, 292, 720 * left, 8);
  }
}
