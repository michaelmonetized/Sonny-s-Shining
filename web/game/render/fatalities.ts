/**
 * Bespoke 3-panel comic fatality cutscenes for all 8 bosses (GDD Part 1 & SCRIPT Acts 1-3).
 * Uses canonical cutouts + crisp #0d0a07 ink + parchment/night panels; honors reducedFlashing via flashAmp().
 */
import { getBoss } from "../data/bosses";
import type { BossId } from "../data/types";
import type { Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { GameState } from "../logic/game";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { drawBossStageBackdrop } from "./backdrops";
import { drawBertieFatality } from "./bertie";
import { drawBessieFatality } from "./bessie";
import { drawCharlieFatality } from "./charlie";
import { drawDesiFatality } from "./desi";
import { flashAmp } from "./fx";
import { drawHarryFatality } from "./harry";
import { finisherSequenceText, text, type Fonts } from "./hud";
import { blobPath, ellipsePath, flat, inked, line, type Ctx } from "./ink";
import { drawIvyFatality } from "./ivy";
import { drawKewpieFatality } from "./kewpie";
import { drawLevel1BossBackdrop } from "./level1Layer";
import { drawLevel2BossBackdrop } from "./level2Layer";
import { drawLevel3BossBackdrop } from "./level3Layer";
import { drawLevel4BossBackdrop } from "./level4Layer";
import { drawLevel5BossBackdrop } from "./level5Layer";
import { drawLevel7BossBackdrop } from "./level7Layer";
import { drawLevel8BossBackdrop } from "./level8Layer";
import { drawLevel9BossBackdrop } from "./level9Layer";
import { INK, PARCHMENT } from "./palette";
import { drawTitleCard } from "./postfx";
import { drawBossCutout } from "./roomView";
import { drawSonnyOverhaul } from "./sonnySprite";
import { drawTippiFatality } from "./tippi";

function stockPot(ctx: Ctx, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  inked(ctx, (c) => c.roundRect(-100, -155, 200, 155, 16), "#9aa0a6", 4);
  flat(ctx, (c) => c.rect(-82, -145, 34, 135), "#cdd3d8");
  inked(ctx, (c) => c.roundRect(-124, -125, 24, 34, 6), "#767b82", 3);
  inked(ctx, (c) => c.roundRect(100, -125, 24, 34, 6), "#767b82", 3);
  ctx.restore();
}

function drawSonnyCutout(ctx: Ctx, A: Assets, x: number, y: number, scale = 0.82) {
  const img = A["sonny-bowl.png"];
  if (img) ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
}

function drawRadialActionLines(ctx: Ctx, cx: number, cy: number, color: string, alpha: number) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 4;
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8 + 0.08;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 185, cy + Math.sin(a) * 210);
    ctx.lineTo(cx + Math.cos(a) * 440, cy + Math.sin(a) * 470);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFinisher(
  ctx: Ctx,
  g: GameState,
  A: Assets,
  F: Fonts,
  time: number,
  overhaul?: OverhaulImages,
) {
  const bossId: BossId = g.lastBossId ?? (g.stageId as BossId);
  const def = getBoss(bossId);
  const f = g.sf;
  const fa = flashAmp(g.save.settings.reducedFlashing);

  // Lesser K.O. (player missed finisher window)
  if (g.result !== "fatal") {
    const red = g.save.settings.reducedFlashing;
    const painted =
      (bossId === "bertie" && drawLevel1BossBackdrop(ctx, overhaul, 960, 59, time, red)) ||
      (bossId === "charlie" && drawLevel2BossBackdrop(ctx, overhaul, 960, time, red)) ||
      (bossId === "desi" && drawLevel3BossBackdrop(ctx, overhaul, 960, time, red)) ||
      (bossId === "tippi" && drawLevel4BossBackdrop(ctx, overhaul, 960, time, red)) ||
      (bossId === "bessie" && drawLevel5BossBackdrop(ctx, overhaul, 960, time, red)) ||
      (bossId === "harry" && drawLevel7BossBackdrop(ctx, overhaul, 960, time, red)) ||
      (bossId === "ivy" && drawLevel8BossBackdrop(ctx, overhaul, 960, time, red)) ||
      (bossId === "kewpie" && drawLevel9BossBackdrop(ctx, overhaul, 960, time, red));
    if (!painted) drawBossStageBackdrop(ctx, bossId, A, 59);
    const fall = Math.min(1, f / 40);
    ctx.save();
    ctx.translate(1320, 900);
    ctx.rotate(fall * 1.45);
    const drewKo =
      (bossId === "bertie" && drawBertieFatality(ctx, overhaul, "ko", 0, 0, Math.min(480, def.heightB), { mirror: true })) ||
      (bossId === "charlie" && drawCharlieFatality(ctx, overhaul, "ko", 0, 0, Math.min(430, def.heightB), { mirror: false })) ||
      (bossId === "desi" && drawDesiFatality(ctx, overhaul, "ko", 0, 0, Math.min(470, def.heightB))) ||
      (bossId === "tippi" && drawTippiFatality(ctx, overhaul, "ko", 0, 0, Math.min(460, def.heightB), { mirror: false })) ||
      (bossId === "bessie" && drawBessieFatality(ctx, overhaul, "ko", 0, 0, Math.min(460, def.heightB), { mirror: false })) ||
      (bossId === "harry" && drawHarryFatality(ctx, overhaul, "ko", 0, 0, Math.min(460, def.heightB))) ||
      (bossId === "ivy" && drawIvyFatality(ctx, overhaul, "ko", 0, 0, Math.min(465, def.heightB), { mirror: false })) ||
      (bossId === "kewpie" && drawKewpieFatality(ctx, overhaul, "ko", 0, 0, Math.min(465, def.heightB)));
    if (!drewKo) {
      drawBossCutout(ctx, A, bossId, "b", 0, 0, Math.min(480, def.heightB), 0, 0, def.forms ? 1 : 0);
    }
    ctx.restore();
    if (!drawTitleCard(ctx, overhaul, "card_knockout", Math.min(0.65, f / 60), f, g.save.settings.reducedFlashing, 960, 310, 270)) {
      text(ctx, "K.O.!", 960, 350, 160, F.display, { align: "center", color: "#f2c14e", outline: 20 });
    }
    const seq = finisherSequenceText(def.finisher, true);
    text(ctx, `${def.koNote} (Next time: ${seq} for ${def.finisherName})`, 960, 465, 38, F.hand, {
      align: "center",
      color: "#f3e6c8",
      outline: 7,
    });
    void time;
    return;
  }

  // FATALITY — 3 comic panels
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 1920, 1080);
  const panels = [
    { x: 30, start: 0 },
    { x: 660, start: 120 },
    { x: 1290, start: 250 },
  ];

  const reduced = g.save.settings.reducedFlashing;

  panels.forEach((pn, i) => {
    if (f < pn.start) return;
    const lf = f - pn.start;
    // Elastic cut-in stamp transform applied cleanly to BOTH panel clip AND outer ink border!
    const revealT = Math.min(1, lf / 14);
    const inv = 1 - revealT;
    const panelScale = reduced ? 1 : 1 + inv * inv * 0.14;
    const panelSlideY = reduced ? 0 : inv * inv * (i % 2 === 0 ? -42 : 42);
    const panelCx = pn.x + 300;
    const panelCy = 510;

    ctx.save();
    ctx.translate(panelCx, panelCy + panelSlideY);
    ctx.scale(panelScale, panelScale);
    ctx.translate(-panelCx, -panelCy);

    ctx.save();
    ctx.beginPath();
    ctx.rect(pn.x, 120, 600, 780);
    ctx.clip();

    if (bossId === "bertie") {
      ctx.fillStyle = i === 2 ? "#2a2f3d" : PARCHMENT.base;
      ctx.fillRect(pn.x, 120, 600, 780);
      if (i === 0) {
        if (
          !drawSonnyOverhaul(ctx, overhaul, pn.x + 175, 860, {
            view: "side",
            dir: 1,
            action: "heavy",
            sf: Math.min(20, Math.floor(lf / 2)),
            walkT: 0,
            animTick: lf,
            height: 330,
          })
        ) {
          drawSonnyCutout(ctx, A, pn.x + 20, 420, 0.85);
        }
        drawBertieFatality(ctx, overhaul, "hurt", pn.x + 455, 860, 420, {
          mirror: true,
          rot: -0.15 - Math.min(0.25, lf * 0.008),
        });
        text(ctx, "LAST CALL!", pn.x + 300, 230, 70, F.display, { align: "center", color: "#b8323a", outline: 10 });
      } else if (i === 1) {
        const squash = Math.min(1, lf / 70);
        drawBertieFatality(ctx, overhaul, "trashcan", pn.x + 300, 875, 430, {
          scaleX: 1 + squash * 0.08,
          scaleY: 1 - squash * 0.08,
        });
        text(ctx, "SCRUNCH!", pn.x + 300, 250, 72, F.display, { align: "center", color: "#f2c14e", outline: 10 });
      } else {
        ctx.fillStyle = "#3d2a24";
        ctx.fillRect(pn.x, 640, 600, 260);
        const roll = Math.min(1, lf / 90);
        const cx = pn.x + 120 + roll * 260;
        drawBertieFatality(ctx, overhaul, "trashcan", cx, 886, 370, {
          rot: Math.sin(roll * Math.PI * 3) * 0.06,
        });
        text(ctx, "...and stay out.", pn.x + 300, 230, 56, F.hand, { align: "center", color: "#f3e6c8", outline: 8 });
      }
    } else if (bossId === "charlie") {
      ctx.fillStyle = i === 2 ? "#1e2432" : PARCHMENT.base;
      ctx.fillRect(pn.x, 120, 600, 780);
      if (i === 0) {
        if (!drawSonnyOverhaul(ctx, overhaul, pn.x + 170, 860, { view: "side", dir: 1, action: "heavy", sf: Math.min(20, Math.floor(lf / 2)), walkT: 0, animTick: lf, height: 320 })) {
          drawSonnyCutout(ctx, A, pn.x + 10, 430, 0.78);
        }
        if (!drawCharlieFatality(ctx, overhaul, "hurt", pn.x + 440, 860, 320, { rot: -0.1 - Math.min(0.18, lf * 0.006) })) {
          drawBossCutout(ctx, A, "charlie", "a", pn.x + 440, 860, 310, 0.08, -0.18);
        }
        text(ctx, "TIE 'EM UP!", pn.x + 300, 225, 64, F.display, { align: "center", color: "#b8323a", outline: 10 });
      } else if (i === 1) {
        const drop = Math.min(1, lf / 65);
        if (!drawCharlieFatality(ctx, overhaul, "stockpot", pn.x + 300, 760 + drop * 115, 390, { scaleX: 1 + drop * 0.08, scaleY: 1 - drop * 0.08 })) {
          drawBossCutout(ctx, A, "charlie", "b", pn.x + 300, 560 + drop * 180, 290 * (1 - drop * 0.25), 0.12);
          stockPot(ctx, pn.x + 300, 860, 1.4);
        }
        text(ctx, "INTO THE POT!", pn.x + 300, 225, 62, F.display, { align: "center", color: "#f2c14e", outline: 10 });
      } else {
        const drive = Math.min(1, lf / 95);
        const tx = pn.x + 210 + drive * 250;
        const drewTruck = drawOverhaulFrame(ctx, overhaul, "level2-props", "prop_truck", tx, 845, { height: 280 });
        if (drewTruck) {
          drawCharlieFatality(ctx, overhaul, "stockpot", tx - 105, 640, 150, { rot: Math.sin(drive * Math.PI * 4) * 0.06 });
        } else {
          inked(ctx, (c) => c.rect(pn.x + 120 + drive * 260, 520, 380, 260), "#2e4638", 4);
          for (const wx of [180, 410]) inked(ctx, (c) => ellipsePath(c, pn.x + wx + drive * 260, 790, 34, 34), "#1c1c20", 4);
          stockPot(ctx, pn.x + 170 + drive * 260, 660, 0.65);
        }
        text(ctx, "CRUNCH!", pn.x + 300, 240, 78, F.display, { align: "center", color: "#f2c14e", outline: 10 });
        text(ctx, "Special of the day.", pn.x + 300, 320, 44, F.hand, { align: "center", color: "#f3e6c8", outline: 6 });
      }
    } else if (bossId === "desi") {
      ctx.fillStyle = i === 0 ? PARCHMENT.base : "#1a2238";
      ctx.fillRect(pn.x, 120, 600, 780);
      if (i === 0) {
        if (!drawSonnyOverhaul(ctx, overhaul, pn.x + 170, 860, { view: "side", dir: 1, action: "heavy", sf: Math.min(20, Math.floor(lf / 2)), walkT: 0, animTick: lf, height: 320 })) {
          drawSonnyCutout(ctx, A, pn.x + 10, 420, 0.78);
        }
        if (!drawDesiFatality(ctx, overhaul, "hurt", pn.x + 445, 860, 390, { rot: -0.1 - Math.min(0.16, lf * 0.005) })) {
          drawBossCutout(ctx, A, "desi", "a", pn.x + 450, 860, 380, 0, -0.15);
        }
        text(ctx, "GOING DOWN?", pn.x + 300, 225, 64, F.display, { align: "center", color: "#b8323a", outline: 10 });
      } else if (i === 1) {
        const zip = Math.min(1, lf / 85);
        drawOverhaulFrame(ctx, overhaul, "level3-props", "prop_clothesline", pn.x + 300, 395, { height: 185, rot: 0.14 });
        const dx = pn.x + 110 + zip * 380;
        const dy = 480 + zip * 92;
        if (!drawDesiFatality(ctx, overhaul, "zipline", dx, dy, 350, { rot: 0.12 })) {
          line(ctx, (c) => {
            c.moveTo(pn.x, 340);
            c.lineTo(pn.x + 600, 470);
          }, 5, PARCHMENT.light);
          drawBossCutout(ctx, A, "desi", "a", dx, dy + 160, 300, 0, 0.25);
        }
        text(ctx, "ZIIIIIP!", pn.x + 300, 225, 74, F.display, { align: "center", color: "#f2c14e", outline: 10 });
      } else {
        const skyImg = overhaul?.["level3-bg-boss"];
        if (skyImg) {
          ctx.drawImage(skyImg, 1080, 0, 760, 680, pn.x, 120, 600, 780);
        } else {
          inked(ctx, (c) => ellipsePath(c, pn.x + 460, 250, 56, 56), PARCHMENT.light, 3);
        }
        const fall = Math.min(1, lf / 90);
        const sway = Math.sin(fall * Math.PI * 3) * 26;
        if (!drawDesiFatality(ctx, overhaul, "robe", pn.x + 300 + sway, 460 + fall * 270, 260, { rot: Math.sin(fall * Math.PI * 3) * 0.14 })) {
          inked(ctx, (c) => blobPath(c, [[pn.x + 220, 440 + fall * 240], [pn.x + 370, 420 + fall * 240], [pn.x + 340, 560 + fall * 240], [pn.x + 250, 540 + fall * 240]], 0.25), "#146672", 4);
        }
        text(ctx, "SPLAT.", pn.x + 300, 260, 84, F.display, { align: "center", color: "#b8323a", outline: 10 });
        text(ctx, "Noise complaint resolved.", pn.x + 300, 340, 40, F.hand, { align: "center", color: "#f3e6c8", outline: 6 });
      }
    } else if (bossId === "tippi") {
      ctx.fillStyle = i === 2 ? "#1c1828" : "#5c1824";
      ctx.fillRect(pn.x, 120, 600, 780);
      if (i === 0) {
        if (!drawSonnyOverhaul(ctx, overhaul, pn.x + 170, 860, { view: "side", dir: 1, action: "heavy", sf: Math.min(20, Math.floor(lf / 2)), walkT: 0, animTick: lf, height: 320 })) {
          drawSonnyCutout(ctx, A, pn.x + 15, 420, 0.8);
        }
        if (!drawTippiFatality(ctx, overhaul, "pole", pn.x + 435, 865, 420)) {
          inked(ctx, (c) => c.rect(pn.x + 420, 260, 18, 620), "#cfd6db", 3.5);
          drawBossCutout(ctx, A, "tippi", "b", pn.x + 430, 860, 410);
        }
        text(ctx, "SPECIAL DELIVERY!", pn.x + 300, 225, 52, F.display, { align: "center", color: "#f2c14e", outline: 10 });
      } else if (i === 1) {
        const launch = Math.min(1, lf / 70);
        ctx.save();
        ctx.translate(pn.x + 150 + launch * 310, 720 - launch * 240);
        ctx.rotate(-0.62);
        if (!drawTippiFatality(ctx, overhaul, "pole", 0, 160, 350)) {
          inked(ctx, (c) => c.rect(-240, -10, 480, 20), "#cfd6db", 3.5);
          drawBossCutout(ctx, A, "tippi", "a", 0, 120, 260);
        }
        ctx.restore();
        text(ctx, "CRASH!", pn.x + 300, 235, 76, F.display, { align: "center", color: "#f3e6c8", outline: 10 });
      } else {
        const spin = lf * 0.14;
        ctx.save();
        ctx.translate(pn.x + 300, 370 + Math.min(340, lf * 3.5));
        ctx.rotate(spin);
        if (!drawTippiFatality(ctx, overhaul, "pole", 0, 110, 220)) {
          inked(ctx, (c) => c.rect(-140, -6, 280, 12), "#cfd6db", 2.5);
          drawBossCutout(ctx, A, "tippi", "a", 0, 70, 150);
        }
        ctx.restore();
        text(ctx, "THUNK.", pn.x + 300, 230, 72, F.display, { align: "center", color: "#f2c14e", outline: 10 });
        text(ctx, "Elevator's free.", pn.x + 300, 305, 42, F.hand, { align: "center", color: "#f3e6c8", outline: 6 });
      }
    } else if (bossId === "bessie") {
      ctx.fillStyle = i === 2 ? "#1a1826" : "#2e2040";
      ctx.fillRect(pn.x, 120, 600, 780);
      if (i === 0) {
        if (!drawSonnyOverhaul(ctx, overhaul, pn.x + 170, 860, { view: "side", dir: 1, action: "heavy", sf: Math.min(20, Math.floor(lf / 2)), walkT: 0, animTick: lf, height: 320 })) {
          drawSonnyCutout(ctx, A, pn.x + 10, 420, 0.8);
        }
        if (!drawBessieFatality(ctx, overhaul, "hurt", pn.x + 440, 860, 395, { rot: -0.1 - Math.min(0.16, lf * 0.005) })) {
          drawBossCutout(ctx, A, "bessie", "b", pn.x + 440, 860, 400);
        }
        text(ctx, "FINAL SPIN!", pn.x + 300, 225, 68, F.display, { align: "center", color: "#f2c14e", outline: 10 });
      } else if (i === 1) {
        const roll = Math.min(1, lf / 65);
        const rx = pn.x + 140 + roll * 330;
        const ry = 670 - Math.sin(roll * Math.PI) * 120;
        if (!drawBessieFatality(ctx, overhaul, "finalSpin", rx, ry, 340, { rot: roll * 5.2 })) {
          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(roll * 6);
          inked(ctx, (c) => ellipsePath(c, 0, 0, 110, 110), "#1b1624", 4);
          inked(ctx, (c) => ellipsePath(c, 0, 0, 56, 56), "#76389c", 3);
          ctx.restore();
        }
        text(ctx, "STRIKE!", pn.x + 300, 235, 80, F.display, { align: "center", color: "#86e4e0", outline: 10 });
      } else {
        const drewDoors = drawOverhaulFrame(ctx, overhaul, "level5-props", "prop_shattered_doors", pn.x + 300, 888, { height: 540 });
        if (drewDoors) {
          drawOverhaulFrame(ctx, overhaul, "fx-shared", "prop_glass", pn.x + 240, 855, { height: 90 });
          drawOverhaulFrame(ctx, overhaul, "fx-shared", "prop_glass", pn.x + 380, 870, { height: 82, mirror: true });
        } else {
          inked(ctx, (c) => c.rect(pn.x + 70, 320, 460, 580), "#121420", 4);
          for (let k = 0; k < 10; k++) {
            const gx = pn.x + 110 + ((k * 97) % 380);
            const gy = 480 + ((k * 61) % 320);
            inked(ctx, (c) => blobPath(c, [[gx - 18, gy], [gx + 10, gy - 22], [gx + 22, gy + 14]], 0.1), "#bfe6ea", 2.5);
          }
        }
        text(ctx, "DOOR'S OPEN.", pn.x + 300, 230, 64, F.display, { align: "center", color: "#f3e6c8", outline: 10 });
      }
    } else if (bossId === "harry") {
      ctx.fillStyle = i === 0 ? PARCHMENT.base : "#32373e";
      ctx.fillRect(pn.x, 120, 600, 780);
      if (i === 0) {
        if (
          !drawSonnyOverhaul(ctx, overhaul, pn.x + 170, 860, {
            view: "side",
            dir: 1,
            action: "heavy",
            sf: Math.min(20, Math.floor(lf / 2)),
            walkT: 0,
            animTick: lf,
            height: 320,
          })
        ) {
          drawSonnyCutout(ctx, A, pn.x + 15, 420, 0.78);
        }
        if (
          !drawHarryFatality(ctx, overhaul, "hurt", pn.x + 440, 860, 395, {
            rot: -0.08 - Math.min(0.16, lf * 0.005),
          })
        ) {
          drawBossCutout(ctx, A, "harry", "a", pn.x + 440, 860, 380);
        }
        text(ctx, "WINCH IT UP!", pn.x + 300, 225, 62, F.display, { align: "center", color: "#b8323a", outline: 10 });
      } else if (i === 1) {
        const sp = Math.min(1, lf / 70);
        const sway = reduced ? 0 : Math.sin(lf * 0.22) * 0.07;
        const drewWrapped = drawHarryFatality(ctx, overhaul, "winchWrapped", pn.x + 300, 868, 465, {
          rot: sway,
          scaleX: 1 - sp * 0.06,
          scaleY: 1 + sp * 0.06,
        });
        if (!drewWrapped) {
          drawBossCutout(ctx, A, "harry", "b", pn.x + 300, 840, 390, Math.sin(lf * 0.6) * 0.14);
          for (let cy = 480; cy < 760; cy += 32) {
            line(ctx, (c) => {
              c.moveTo(pn.x + 180 + sp * 30, cy);
              c.lineTo(pn.x + 420 - sp * 30, cy + 12);
            }, 5, "#b8bec4");
          }
        }
        text(ctx, "WHIRRRRR!", pn.x + 300, 235, 68, F.display, { align: "center", color: "#f2c14e", outline: 10 });
      } else {
        const drop = Math.min(1, lf / 32);
        const drewStack = drawHarryFatality(ctx, overhaul, "chopStack", pn.x + 300, 868, 415, {
          scaleX: 1 + (1 - drop) * 0.12,
          scaleY: 1 - (1 - drop) * 0.1,
        });
        if (!drewStack) {
          for (let k = 0; k < 6; k++) {
            inked(ctx, (c) => ellipsePath(c, pn.x + 300 + (k % 2 ? -18 : 18), 830 - k * 34, 110, 26), k % 2 === 0 ? "#2d3a54" : "#b8323a", 4);
          }
        }
        text(ctx, "CHOP SHOP CHOP!", pn.x + 300, 230, 56, F.display, { align: "center", color: "#f2c14e", outline: 10 });
      }
    } else if (bossId === "ivy") {
      const surge = i === 2 && fa > 0 && Math.floor(lf / 18) % 2 === 0;
      ctx.fillStyle = surge ? "#d6a13f" : i === 2 ? "#1c2234" : PARCHMENT.base;
      ctx.fillRect(pn.x, 120, 600, 780);
      if (i === 0) {
        if (
          !drawSonnyOverhaul(ctx, overhaul, pn.x + 170, 860, {
            view: "side",
            dir: 1,
            action: "heavy",
            sf: Math.min(20, Math.floor(lf / 2)),
            walkT: 0,
            animTick: lf,
            height: 320,
          })
        ) {
          drawSonnyCutout(ctx, A, pn.x + 15, 420, 0.78);
        }
        if (
          !drawIvyFatality(ctx, overhaul, "hurt", pn.x + 440, 860, 395, {
            mirror: false,
            rot: -0.08 - Math.min(0.16, lf * 0.005),
          })
        ) {
          drawBossCutout(ctx, A, "ivy", "a", pn.x + 440, 860, 390);
        }
        text(ctx, "PLUG IT IN!", pn.x + 300, 225, 66, F.display, { align: "center", color: "#b8323a", outline: 10 });
      } else if (i === 1) {
        const settle = Math.min(1, lf / 38);
        const drewHead = drawIvyFatality(ctx, overhaul, "lampHead", pn.x + 300, 868, 445, {
          mirror: false,
          scaleX: 1 + (1 - settle) * 0.08,
          scaleY: 1 - (1 - settle) * 0.08,
        });
        if (!drewHead) {
          drawBossCutout(ctx, A, "ivy", "b", pn.x + 300, 860, 410);
          inked(ctx, (c) => blobPath(c, [[pn.x + 210, 510], [pn.x + 390, 510], [pn.x + 350, 415], [pn.x + 250, 415]], 0.15), "#d9a752", 4);
          flat(ctx, (c) => blobPath(c, [[pn.x + 250, 502], [pn.x + 310, 502], [pn.x + 295, 426], [pn.x + 265, 426]], 0.1), "#b8323a");
        }
        text(ctx, "LET THERE BE LIGHT.", pn.x + 300, 235, 50, F.display, { align: "center", color: "#6e2430", outline: 8 });
      } else {
        const drewGlow = drawIvyFatality(ctx, overhaul, "lampGlow", pn.x + 300, 868, 455, { mirror: false });
        if (!drewGlow) {
          drawBossCutout(ctx, A, "ivy", "b", pn.x + 300, 860, 400);
          inked(ctx, (c) => blobPath(c, [[pn.x + 205, 510], [pn.x + 395, 510], [pn.x + 355, 410], [pn.x + 245, 410]], 0.15), "#f2c14e", 4);
        }
        text(ctx, "LIGHTS OUT.", pn.x + 300, 235, 72, F.display, { align: "center", color: "#f2c14e", outline: 10 });
      }
    } else {
      // KEWPIE — PERFECT 300 (Ball Launcher inflation -> POP!)
      const pop = i === 2 && lf > 50;
      ctx.fillStyle = pop && fa > 0 && lf < 62 ? "#b8323a" : i === 2 ? "#26161c" : PARCHMENT.base;
      ctx.fillRect(pn.x, 120, 600, 780);
      if (i === 0) {
        const drewSonny = drawSonnyOverhaul(ctx, overhaul, pn.x + 150, 860, {
          view: "side",
          dir: 1,
          action: "throw",
          sf: lf % 12,
          walkT: 0,
          animTick: lf,
          height: 315,
        });
        if (!drewSonny) {
          drawSonnyCutout(ctx, A, pn.x + 10, 420, 0.78);
          inked(ctx, (c) => c.roundRect(pn.x + 170, 520, 180, 54, 10), "#2c3138", 4);
        } else {
          // Animated muzzle starburst + rapid-fire flaming bowling balls streaming into Kewpie!
          if (!reduced && (lf % 12) < 4) {
            drawOverhaulClip(ctx, overhaul, "fx_muzzle_0", lf % 4, pn.x + 258, 692, { height: 118 });
          }
          for (let bIdx = 0; bIdx < 2; bIdx++) {
            const frac = ((lf * 0.045 + bIdx * 0.5) % 1);
            const bx = pn.x + 250 + frac * 170;
            const by = 685 - Math.sin(frac * Math.PI) * 38;
            drawOverhaulFrame(ctx, overhaul, "fx-shared", "proj_bowling", bx, by, { height: 62 });
          }
        }
        if (
          !drawKewpieFatality(ctx, overhaul, "hurt", pn.x + 465, 860, 385, {
            rot: -0.06 - Math.min(0.14, lf * 0.004),
          })
        ) {
          drawBossCutout(ctx, A, "kewpie", "a", pn.x + 470, 860, 350, 0, 0, 1);
        }
        text(ctx, "AUTO-FIRE!", pn.x + 300, 225, 66, F.display, { align: "center", color: "#b8323a", outline: 10 });
      } else if (i === 1) {
        // Kewpie inflating bigger and rounder with each bowling ball (strictly un-mirrored "KEWPIE" shirt!)
        const puff = Math.min(1, lf / 95);
        if (
          !drawKewpieFatality(ctx, overhaul, "inflate", pn.x + 300, 875, 375 + puff * 150, {
            scaleX: 1 + puff * 0.2,
            scaleY: 1 + puff * 0.06,
          })
        ) {
          drawBossCutout(ctx, A, "kewpie", "a", pn.x + 300, 860, 360 + puff * 160, puff * 0.22, 0, 1);
        }
        text(ctx, "PERFECT 300!", pn.x + 300, 235, 66, F.display, { align: "center", color: "#f2c14e", outline: 10 });
      } else {
        if (!pop) {
          const jitter = reduced ? 0 : Math.sin(lf * 0.9) * 5;
          if (
            !drawKewpieFatality(ctx, overhaul, "inflate", pn.x + 300 + jitter, 885, 525, {
              scaleX: 1.22,
              scaleY: 1.04,
            })
          ) {
            drawBossCutout(ctx, A, "kewpie", "a", pn.x + 300, 880, 540, 0.28, 0, 1);
          }
        } else {
          // Hand-inked text-free crimson comic starburst (`kewpie_pop_burst`) cleanly behind single "POP!" display text!
          const burstT = Math.min(1, (lf - 50) / 14);
          const burstScale = reduced ? 1 : 0.72 + burstT * 0.34;
          const drewPop = drawKewpieFatality(ctx, overhaul, "pop", pn.x + 300, 560, 460 * burstScale);
          if (!drewPop) {
            const pts: [number, number][] = [];
            for (let k = 0; k < 16; k++) {
              const rr = k % 2 === 0 ? 220 : 120;
              const a = (k * Math.PI) / 8;
              pts.push([pn.x + 300 + Math.cos(a) * rr, 560 + Math.sin(a) * rr]);
            }
            inked(ctx, (c) => {
              c.moveTo(pts[0][0], pts[0][1]);
              for (const pt of pts) c.lineTo(pt[0], pt[1]);
              c.closePath();
            }, "#b8323a", 5);
          }
          text(ctx, "POP!", pn.x + 300, 595, 130, F.display, { align: "center", color: "#f2c14e", outline: 14 });
        }
        text(ctx, "Lucy screams from the balcony...", pn.x + 300, 230, 34, F.hand, { align: "center", color: "#f3e6c8", outline: 6 });
      }
    }

    // Static flat-cel radial comic action lines on peak-impact panels (Panels 2 & 3)
    if (i >= 1) {
      drawRadialActionLines(ctx, pn.x + 300, 520, i === 1 ? "#f2c14e" : PARCHMENT.light, reduced ? 0.12 : 0.22);
    }

    ctx.restore();
    ctx.strokeStyle = PARCHMENT.light;
    ctx.lineWidth = 8;
    ctx.strokeRect(pn.x, 120, 600, 780);
    ctx.restore();
  });

  if (f > 330) {
    const bt = Math.min(1, (f - 330) / 16);
    const bScale = reduced ? 1 : 1.24 - bt * 0.24;
    ctx.save();
    ctx.translate(960, 984);
    ctx.scale(bScale, bScale);
    // Vintage theatrical ribbon banner behind the finale title
    inked(ctx, (c) => c.roundRect(-860, -48, 1720, 96, 12), PARCHMENT.light, 5);
    text(ctx, `FATALITY · ${def.finisherName}`, 0, 28, 86, F.display, {
      align: "center",
      color: "#b8323a",
      outline: 12,
      maxWidth: 1660,
    });
    ctx.restore();
  }
}
