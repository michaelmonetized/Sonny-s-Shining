/** Generalized Boss-mode renderer: true side view across all 8 canonical bosses. */
import { getBoss } from "../data/bosses";
import type { BossId } from "../data/types";
import type { AssetId, Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { BossState } from "../logic/boss";
import type { GameState } from "../logic/game";
import { activeBeat } from "../logic/patterns";
import { BOSS_FLOOR_Y, drawBossStageBackdrop } from "./backdrops";
import { drawBertieBoss } from "./bertie";
import { drawBessieBoss } from "./bessie";
import { drawCharlieBoss } from "./charlie";
import { drawDesiBoss } from "./desi";
import { drawFx, type Fx } from "./fx";
import { drawHarryBoss } from "./harry";
import { finisherStepLabel, launcherHud, lettering, panel, playerHud, text, type Fonts, type LetterId } from "./hud";
import { contactShadow, ellipsePath, inked, line, type Ctx } from "./ink";
import { drawIvyBoss } from "./ivy";
import { drawKewpieBoss } from "./kewpie";
import { drawLevel1BossBackdrop, drawLevel1ForegroundOverlay } from "./level1Layer";
import { drawLevel2BossBackdrop, drawLevel2ForegroundOverlay } from "./level2Layer";
import { drawLevel3BossBackdrop, drawLevel3ForegroundOverlay } from "./level3Layer";
import { drawLevel4BossBackdrop, drawLevel4ForegroundOverlay } from "./level4Layer";
import { drawLevel5BossBackdrop, drawLevel5ForegroundOverlay } from "./level5Layer";
import { drawLevel7BossBackdrop, drawLevel7ForegroundOverlay, drawLevel7WinchHook } from "./level7Layer";
import { drawLevel8BossBackdrop, drawLevel8ForegroundOverlay } from "./level8Layer";
import { drawLevel9BossBackdrop, drawLevel9ForegroundOverlay } from "./level9Layer";
import { drawStageProjectile } from "./overhaulShared";
import { INK, ROOM } from "./palette";
import { drawProjectile } from "./props";
import { drawBossCutout } from "./roomView";
import { drawSonny, type SonnyAction } from "./sonny";
import { drawSonnyOverhaul } from "./sonnySprite";
import { drawTippiBoss } from "./tippi";

export const FLOOR_Y = BOSS_FLOOR_Y;
const SONNY_H = 236;

export function drawBossStage(ctx: Ctx, A: Assets, time: number, clockMin: number, bossId: BossId = "bertie") {
  drawBossStageBackdrop(ctx, bossId, A, clockMin);
  void time;
}

export function drawBoss(
  ctx: Ctx,
  g: GameState,
  s: BossState,
  A: Assets,
  fx: Fx,
  F: Fonts,
  time: number,
  overhaul?: OverhaulImages,
) {
  const def = getBoss(s.bossId);
  const fDef = def.forms ? def.forms[s.boss.form] : def;
  const b = s.boss;
  const p = s.player;
  const reduced = g.save.settings.reducedFlashing;
  const animTick = fx.track.animTick;
  const inIntro = s.phase === "intro";

  const paintedArena =
    (def.id === "bertie" && drawLevel1BossBackdrop(ctx, overhaul, p.x, 58 + s.frame / 3600, animTick, reduced)) ||
    (def.id === "charlie" && drawLevel2BossBackdrop(ctx, overhaul, p.x, animTick, reduced)) ||
    (def.id === "desi" && drawLevel3BossBackdrop(ctx, overhaul, p.x, animTick, reduced)) ||
    (def.id === "tippi" && drawLevel4BossBackdrop(ctx, overhaul, p.x, animTick, reduced)) ||
    (def.id === "bessie" && drawLevel5BossBackdrop(ctx, overhaul, p.x, animTick, reduced)) ||
    (def.id === "harry" && drawLevel7BossBackdrop(ctx, overhaul, p.x, animTick, reduced)) ||
    (def.id === "ivy" && drawLevel8BossBackdrop(ctx, overhaul, p.x, animTick, reduced)) ||
    (def.id === "kewpie" && drawLevel9BossBackdrop(ctx, overhaul, p.x, animTick, reduced));
  if (!paintedArena) {
    drawBossStageBackdrop(ctx, def.id, A, 58 + s.frame / 3600);
  }

  // Rain ground warning target rings (Desi / Ivy)
  if (b.rainTargets.length > 0) {
    ctx.save();
    for (const tx of b.rainTargets) {
      inked(ctx, (c) => ellipsePath(c, tx, FLOOR_Y, 44, 14), "rgba(242,193,78,0.45)", 3);
      text(ctx, "▼", tx, FLOOR_Y - 26, 36, F.display, { align: "center", color: "#f2c14e", outline: 6 });
    }
    ctx.restore();
  }

  // Harry's swinging ceiling winch tow-hook (painted steel pulley hook + cable when Level 7 overhaul loaded!)
  if (b.hookActive) {
    const hx = b.hookX;
    const hy = FLOOR_Y - b.hookY;
    if (!drawLevel7WinchHook(ctx, overhaul, hx, hy, p.x)) {
      line(ctx, (c) => {
        c.moveTo(860, 0);
        c.lineTo(hx, hy - 22);
      }, 6, "#2c2f34");
      inked(ctx, (c) => ellipsePath(c, hx, hy - 14, 18, 18), "#8f949a", 4);
      line(ctx, (c) => {
        c.moveTo(hx, hy + 2);
        c.arc(hx, hy + 24, 24, -Math.PI / 2, Math.PI * 0.75);
      }, 9, "#c4c9cf");
    }
  }

  // Legacy persistent booth cutout only for un-overhauled bosses (Bessie renders her own un-mirrored painted DJ booth!)
  const poseKey: "a" | "b" = b.pose === "juggle" ? "a" : "b";
  if (def.id !== "bessie" && def.boothCutout && poseKey === "b") {
    const booth = A[def.boothCutout as AssetId];
    if (booth) {
      ctx.drawImage(booth, def.startX + 40 - booth.width * 0.45, FLOOR_Y - booth.height * 0.92, booth.width * 0.92, booth.height * 0.92);
    }
  }

  // Boss figure (whole-figure transforms only; NEVER flips text-bearing cutouts at runtime!)
  const beat = activeBeat(def, b.form, b.enraged);
  const bob = Math.sin((s.frame / beat) * Math.PI) * 6;
  const tele = b.phase === "telegraph";
  const flashFrac = Math.max(0, Math.min(1, b.flash / 8));
  const baseLean =
    b.phase === "transform"
      ? Math.sin(b.pf * 0.7) * 0.1
      : tele
        ? -0.06 - Math.sin(b.pf * 0.5) * 0.02
        : b.pose === "lean"
          ? -0.08
          : b.pose === "dazed"
            ? Math.sin(time * 0.08) * 0.08
            : 0;
  // Additive recoil lean & rubber-hose hit squash (preserves telegraph/dazed leans!)
  const lean = baseLean + flashFrac * 0.06;
  const baseSquash = b.phase === "active" && b.pf % beat < 6 && b.pose === "juggle" ? 0.04 : 0;
  const squash = baseSquash + flashFrac * 0.08;
  const shake = b.shake > 0 ? Math.sin(b.shake * 3) * b.shake : 0;
  const bossH = poseKey === "a" ? fDef.heightA : fDef.heightB;
  const bossFeetY = FLOOR_Y - b.yOffset + bob * 0.3;

  contactShadow(ctx, b.x, FLOOR_Y, Math.max(70, 150 - b.yOffset * 0.35), 22);
  const drewOverhaulBoss =
    (def.id === "bertie" &&
      drawBertieBoss(ctx, overhaul, b, beat, b.x, FLOOR_Y - b.yOffset, Math.min(500, def.heightA), animTick, fx.track.enrageRecoil, reduced, inIntro)) ||
    (def.id === "charlie" &&
      drawCharlieBoss(ctx, overhaul, b, beat, b.x, FLOOR_Y - b.yOffset, Math.min(430, def.heightA), animTick, fx.track.enrageRecoil, reduced, inIntro)) ||
    (def.id === "desi" &&
      drawDesiBoss(ctx, overhaul, b, beat, b.x, FLOOR_Y - b.yOffset, Math.min(480, def.heightA), animTick, fx.track.enrageRecoil, reduced, inIntro)) ||
    (def.id === "tippi" &&
      drawTippiBoss(ctx, overhaul, b, beat, b.x, FLOOR_Y - b.yOffset, Math.min(470, def.heightA), animTick, fx.track.enrageRecoil, reduced, inIntro)) ||
    (def.id === "bessie" &&
      drawBessieBoss(ctx, overhaul, b, beat, b.x, FLOOR_Y - b.yOffset, Math.min(460, def.heightA), animTick, fx.track.enrageRecoil, reduced, inIntro)) ||
    (def.id === "harry" &&
      drawHarryBoss(ctx, overhaul, b, beat, b.x, FLOOR_Y - b.yOffset, Math.min(475, def.heightA), animTick, fx.track.enrageRecoil, reduced, inIntro)) ||
    (def.id === "ivy" &&
      drawIvyBoss(ctx, overhaul, b, beat, b.x, FLOOR_Y - b.yOffset, Math.min(470, def.heightA), animTick, fx.track.enrageRecoil, reduced, inIntro)) ||
    (def.id === "kewpie" &&
      drawKewpieBoss(ctx, overhaul, b, beat, b.x, FLOOR_Y - b.yOffset, Math.min(480, fDef.heightA), animTick, fx.track.enrageRecoil, reduced, inIntro));

  if (!drewOverhaulBoss) {
    drawBossCutout(ctx, A, def.id, poseKey, b.x + shake, bossFeetY, bossH + bob, squash, lean, b.form);
    if (b.flash > 0 && !reduced) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.globalCompositeOperation = "lighter";
      drawBossCutout(ctx, A, def.id, poseKey, b.x + shake, bossFeetY, bossH + bob, squash, lean, b.form);
      ctx.restore();
    }
  }

  if (b.pose === "dazed") {
    for (let i = 0; i < 4; i++) {
      const a = time * 0.12 + (i * Math.PI) / 2;
      text(ctx, "★", b.x + Math.cos(a) * 90, bossFeetY - bossH + 30 + Math.sin(a) * 20, 44, F.display, {
        align: "center",
        color: "#f2c14e",
        outline: 6,
      });
    }
  }
  if (tele && b.pattern !== "taunt") {
    const cue = b.pattern === "charge" ? "JUMP! !" : b.pattern === "swoop" || b.pattern === "hook" ? "DUCK! !" : "!";
    text(ctx, cue, b.x - 40, bossFeetY - bossH - 14, cue.length > 2 ? 56 : 90, F.display, {
      align: "center",
      color: "#f2c14e",
      outline: 10,
    });
  }
  if (b.pattern === "taunt" && b.phase === "active") {
    text(ctx, "OPEN! HIT NOW!", b.x, bossFeetY - bossH - 20, 46, F.display, { align: "center", color: "#86e4e0", outline: 8 });
  }

  // Sonny (side view, canonical code rig)
  contactShadow(ctx, p.x, FLOOR_Y, 44, 12);
  const towel = s.towel.phase === "open" || s.towel.phase === "late" ? "towel" : s.towel.phase === "holding" ? "hold" : null;
  const action: SonnyAction =
    p.state === "hurt"
      ? "hurt"
      : p.state === "dodge"
        ? "dodge"
        : p.state === "light"
          ? "light"
          : p.state === "heavy"
            ? "heavy"
            : p.state === "throw"
              ? "throw"
              : towel ?? (p.state === "walk" ? "walk" : "idle");
  const t =
    p.state === "light"
      ? p.sf / 16
      : p.state === "heavy"
        ? p.sf / 32
        : p.state === "throw"
          ? p.sf / 12
          : p.state === "dodge"
            ? p.sf / 18
            : 0;
  ctx.save();
  if (p.invuln > 0 && p.state !== "hurt") {
    if (g.save.settings.reducedFlashing) ctx.globalAlpha = 0.65;
    else if (Math.floor(time / 12) % 2 === 0) ctx.globalAlpha = 0.45;
  }
  const drewOverhaulSonny = drawSonnyOverhaul(ctx, overhaul, p.x, FLOOR_Y - p.y, {
    view: "side",
    dir: p.state === "dodge" ? (p.vx >= 0 ? 1 : -1) : 1,
    action: p.crouching ? "crouch" : !p.onGround && p.state === "jump" ? "jump" : action,
    sf: p.sf,
    walkT: p.walkT,
    animTick,
    vy: p.vy,
    height: Math.round(SONNY_H * 1.18),
    flashAlpha: !reduced && p.state === "hurt" ? 0.5 : 0,
    landSquash: fx.track.landSquash,
  });
  if (!drewOverhaulSonny) {
    const crouch = p.crouching ? 0.62 : 1;
    ctx.translate(p.x, FLOOR_Y - p.y);
    ctx.scale(1, crouch);
    drawSonny(ctx, 0, 0, { view: "side", dir: 1, action: p.crouching ? "idle" : action, phase: p.walkT * 0.05, t, time, height: SONNY_H });
  }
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
  if (s.towel.phase === "holding" && s.towel.heldKind) {
    if (!drawStageProjectile(ctx, overhaul, def.id, s.towel.heldKind, p.x + 10, FLOOR_Y - p.y - SONNY_H - 30, 0, 1, animTick, false, reduced)) {
      drawProjectile(ctx, A, s.towel.heldKind, p.x + 10, FLOOR_Y - p.y - SONNY_H - 30, 0);
    }
  }

  for (const pr of s.projectiles) {
    contactShadow(ctx, pr.x, FLOOR_Y, 16, 5);
    if (!drawStageProjectile(ctx, overhaul, def.id, pr.kind, pr.x, FLOOR_Y - pr.y, pr.spin, 1, animTick, pr.catchable, reduced)) {
      drawProjectile(ctx, A, pr.kind, pr.x, FLOOR_Y - pr.y, pr.spin);
    }
  }
  drawFx(ctx, fx, "boss", (x, y) => [x, FLOOR_Y - y], F.display, overhaul);

  // Layer 2 (Near Foreground Overlay) with subtle horizontal parallax across Levels 1-5 & 7-9 Boss Arenas
  const fgPx = (960 - p.x) * 0.045;
  if (paintedArena) {
    if (def.id === "bertie") drawLevel1ForegroundOverlay(ctx, overhaul, animTick, fgPx, 0);
    else if (def.id === "charlie") drawLevel2ForegroundOverlay(ctx, overhaul, animTick, fgPx, 0);
    else if (def.id === "desi") drawLevel3ForegroundOverlay(ctx, overhaul, animTick, fgPx, 0);
    else if (def.id === "tippi") drawLevel4ForegroundOverlay(ctx, overhaul, fgPx, 0);
    else if (def.id === "bessie") drawLevel5ForegroundOverlay(ctx, overhaul, fgPx, 0);
    else if (def.id === "harry") drawLevel7ForegroundOverlay(ctx, overhaul, fgPx, 0);
    else if (def.id === "ivy") drawLevel8ForegroundOverlay(ctx, overhaul, fgPx, 0);
    else if (def.id === "kewpie") drawLevel9ForegroundOverlay(ctx, overhaul, fgPx, 0);
  }

  // HUD: player bar + Ball Launcher meter + segmented Boss HP bar with clamped plate lettering
  playerHud(ctx, A, F, p.hp, g.lives, g.score, undefined, undefined, overhaul);
  launcherHud(ctx, F, g.launcher, overhaul);

  panel(ctx, 1110, 980, 790, 80, undefined, overhaul);
  const letterId = `letter-${def.id}` as LetterId;
  lettering(ctx, A, letterId, 1124, 988, 60, undefined, 164, F.display);
  const segs = 7;
  const per = b.hp.max / segs;
  for (let i = 0; i < segs; i++) {
    const f = Math.max(0, Math.min(1, (b.hp.hp - i * per) / per));
    const x = 1300 + i * 82;
    ctx.fillStyle = "#2b2420";
    ctx.beginPath();
    ctx.roundRect(x, 1000, 74, 34, 8);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    if (f > 0) {
      ctx.fillStyle = b.enraged ? "#e8743b" : "#b8323a";
      ctx.beginPath();
      ctx.roundRect(x + 3, 1003, 68 * f, 28, 6);
      ctx.fill();
    }
  }

  // Device-aware FINISH HIM! sequence prompt (handles →, ←, J, K, L, E cleanly across keyboard/pad/touch!)
  if (s.phase === "finish" && s.matcher) {
    const m = s.matcher;
    panel(ctx, 520, 130, 880, 175);
    text(ctx, "FINISH HIM!", 960, 198, 72, F.display, { align: "center", color: "#b8323a", outline: 8 });
    const stepW = m.steps.length > 3 ? 115 : 130;
    m.steps.forEach((st, i) => {
      const x = 960 + (i - (m.steps.length - 1) / 2) * stepW;
      const done = i < m.index;
      ctx.fillStyle = done ? "#5fa04e" : "#f3e6c8";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x - 46, 218, 92, 58, 10);
      ctx.fill();
      ctx.stroke();
      const lb = finisherStepLabel(st, true);
      text(ctx, lb, x, 260, lb.length > 2 ? 24 : 42, F.hand, { align: "center" });
    });
    const left = Math.max(0, 1 - m.frames / m.window);
    ctx.fillStyle = "#b8323a";
    ctx.fillRect(570, 288, 780 * left, 8);
  }
}
