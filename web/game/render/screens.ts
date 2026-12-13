/** Menus, Level Select, Stage Intros, Boss Cards, Results, and Loading screens. */
import { getBoss } from "../data/bosses";
import { CAMPAIGN, getStage } from "../data/campaign";
import type { BossId } from "../data/types";
import type { AssetId, Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import {
  gameoverItems,
  isStageUnlocked,
  pauseItems,
  settingsItems,
  titleItems,
  type GameState,
} from "../logic/game";
import { drawBertieCard } from "./bertie";
import { drawBessieCard } from "./bessie";
import { drawCharlieCard } from "./charlie";
import { drawDesiCard } from "./desi";
import { drawHarryCard } from "./harry";
import { inputHint, label, lettering, panel, text, type Fonts, type LetterId } from "./hud";
import { contactShadow, ellipsePath, flat, inked, type Ctx } from "./ink";
import { drawIvyCard } from "./ivy";
import { drawKewpieCard } from "./kewpie";
import { INK, PARCHMENT } from "./palette";
import { drawBossCutout } from "./roomView";
import { drawSonnyOverhaul } from "./sonnySprite";
import { drawTippiCard } from "./tippi";

export function parchmentBg(ctx: Ctx) {
  ctx.fillStyle = PARCHMENT.base;
  ctx.fillRect(0, 0, 1920, 1080);
  const g = ctx.createRadialGradient(960, 540, 600, 960, 540, 1150);
  g.addColorStop(0, "rgba(160,120,60,0)");
  g.addColorStop(1, "rgba(160,120,60,0.05)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1920, 1080);
}

function cover(ctx: Ctx, img: HTMLImageElement | undefined, alpha = 1) {
  if (!img) return;
  const s = Math.max(1920 / img.width, 1080 / img.height);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, (1920 - img.width * s) / 2, (1080 - img.height * s) / 2, img.width * s, img.height * s);
  ctx.restore();
}

export function logo(ctx: Ctx, F: Fonts, x: number, y: number, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.03);
  text(ctx, "SONNY'S", 0, 0, 120, F.display, { align: "center", color: "#f3e6c8", outline: 18 });
  text(ctx, "SHINING", 0, 120, 150, F.display, { align: "center", color: "#d6a13f", outline: 20 });
  ctx.restore();
}

function menu(ctx: Ctx, F: Fonts, items: string[], sel: number, x: number, y: number, w: number, overhaul?: OverhaulImages) {
  panel(ctx, x - w / 2, y - 58, w, items.length * 64 + 44, PARCHMENT.light, overhaul);
  items.forEach((it, i) => {
    const yy = y + i * 64;
    if (i === sel) {
      flat(ctx, (c) => c.roundRect(x - w / 2 + 18, yy - 42, w - 36, 54, 10), "#6e2430");
      text(ctx, it, x, yy, 42, F.hand, { align: "center", color: "#f3e6c8" });
    } else text(ctx, it, x, yy, 42, F.hand, { align: "center" });
  });
}

export function drawGate(ctx: Ctx, A: Assets, F: Fonts, loaded: number, total: number, time: number) {
  cover(ctx, A["keyart-full.jpg"], 0.55);
  if (!A["keyart-full.jpg"]) parchmentBg(ctx);
  logo(ctx, F, 960, 330);
  panel(ctx, 610, 660, 700, 150);
  if (loaded < total) {
    text(ctx, "SETTING UP THE BAR...", 960, 720, 46, F.hand, { align: "center" });
    flat(ctx, (c) => c.rect(660, 750, 600, 22), "#2b2420");
    flat(ctx, (c) => c.rect(664, 754, (592 * loaded) / Math.max(1, total), 14), "#d6a13f");
  } else {
    const pulse = 1 + Math.sin(time * 0.1) * 0.04;
    ctx.save();
    ctx.translate(960, 745);
    ctx.scale(pulse, pulse);
    text(ctx, "CLICK, TAP OR PRESS ANY BUTTON", 0, 0, 46, F.hand, { align: "center" });
    ctx.restore();
    text(ctx, "keyboard · gamepad · touch", 960, 792, 28, F.hand, { align: "center", color: "#6e2430" });
  }
}

export function drawStageLoading(ctx: Ctx, F: Fonts, title: string, done: number, total: number) {
  parchmentBg(ctx);
  panel(ctx, 510, 410, 900, 220);
  text(ctx, title, 960, 488, 52, F.display, { align: "center", color: "#6e2430" });
  text(ctx, "LOADING STAGE...", 960, 540, 34, F.hand, { align: "center" });
  flat(ctx, (c) => c.rect(600, 568, 720, 24), "#2b2420");
  const frac = total > 0 ? Math.min(1, done / total) : 1;
  flat(ctx, (c) => c.rect(604, 572, 712 * frac, 16), "#d6a13f");
}

export function drawTitle(
  ctx: Ctx,
  g: GameState,
  A: Assets,
  F: Fonts,
  time: number,
  overhaul?: OverhaulImages,
  versionSha?: string,
) {
  cover(ctx, A["keyart-full.jpg"]);
  ctx.fillStyle = "rgba(20,10,4,0.28)";
  ctx.fillRect(0, 0, 1920, 1080);
  logo(ctx, F, 520, 220);
  text(ctx, "A RUBBER-HOSE TRAGEDY · NEW YEAR'S EVE, 1935", 520, 434, 34, F.hand, { align: "center", color: "#f3e6c8", outline: 7 });
  const items = titleItems(g);
  menu(ctx, F, items, g.menu, 520, 550, 560, overhaul);
  if (g.save.bestScore > 0) {
    text(ctx, `BEST ${g.save.bestScore}`, 520, 550 + items.length * 64 + 36, 34, F.hand, {
      align: "center",
      color: "#f3e6c8",
      outline: 6,
    });
  }
  const cleared = g.save.clearedStages.length;
  text(ctx, `ALL 8 BOSSES + CHASE · ${cleared}/${CAMPAIGN.length} CLEARED`, 1890, 1060, 26, F.hand, {
    align: "right",
    color: "#f3e6c8",
    outline: 5,
  });
  if (versionSha) {
    text(ctx, `build ${versionSha}`, 28, 1060, 22, F.hand, {
      align: "left",
      color: "#f3e6c8",
      outline: 4,
    });
  }
  void time;
}

export function drawLevelSelect(ctx: Ctx, g: GameState, F: Fonts) {
  parchmentBg(ctx);
  text(ctx, "SELECT STAGE", 960, 110, 82, F.display, { align: "center", color: "#6e2430", outline: 8 });
  panel(ctx, 260, 148, 1400, 820);
  CAMPAIGN.forEach((st, i) => {
    const yy = 216 + i * 74;
    const unlocked = isStageUnlocked(g, i);
    const cleared = g.save.clearedStages.includes(st.id);
    const selected = i === g.menu;
    if (selected) {
      flat(ctx, (c) => c.roundRect(284, yy - 46, 1352, 62, 10), unlocked ? "#6e2430" : "#5e5650");
    }
    const fg = selected ? "#f3e6c8" : unlocked ? INK : "#6a6258";
    const prefix = `${String(i + 1).padStart(2, "0")}. `;
    text(ctx, `${prefix}${st.title}`, 320, yy, 38, F.hand, { color: fg });

    // Explicit text + icon status (never color alone!)
    if (!unlocked) {
      // Drawn padlock icon + explicit "LOCKED" word
      const lx = 1420;
      inked(ctx, (c) => c.roundRect(lx, yy - 24, 22, 18, 3), "#8e887e", 2.5);
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(lx + 11, yy - 24, 7, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
      text(ctx, "LOCKED", 1605, yy, 32, F.hand, { align: "right", color: fg });
    } else {
      const tag = cleared ? `CLEARED · ${st.clock}` : st.clock;
      text(ctx, tag, 1605, yy, 32, F.hand, { align: "right", color: selected ? "#f2c14e" : "#6e2430" });
    }
  });
  text(ctx, `[${label("confirm")}] PLAY STAGE   ·   [${label("back")}] BACK TO TITLE`, 960, 1028, 34, F.hand, {
    align: "center",
    color: "#6e2430",
  });
}

export function drawControls(ctx: Ctx, F: Fonts) {
  ctx.fillStyle = "rgba(20,10,4,0.58)";
  ctx.fillRect(0, 0, 1920, 1080);
  panel(ctx, 300, 74, 1320, 930);
  const devTitle = inputHint.kind === "pad" ? "HOW TO PLAY (GAMEPAD)" : inputHint.kind === "touch" ? "HOW TO PLAY (TOUCH)" : "HOW TO PLAY (KEYBOARD)";
  text(ctx, devTitle, 960, 152, 62, F.display, { align: "center", color: "#6e2430" });
  const moveDesc =
    inputHint.kind === "pad" ? "Left Stick / D-Pad" : inputHint.kind === "touch" ? "Virtual Stick" : "WASD / Arrow Keys";
  const blockDesc =
    inputHint.kind === "pad" ? "Hold Down" : inputHint.kind === "touch" ? "Stick Down" : "Hold S / Down";
  const pauseDesc =
    inputHint.kind === "pad" ? "START  /  B" : inputHint.kind === "touch" ? "❚❚  /  BACK" : "ESC / P  /  BACKSPACE";
  const rows: [string, string][] = [
    ["MOVE / AIM", moveDesc],
    ["PUNCH (LIGHT)", label("light")],
    ["BOWLING SWING (HEAVY)", label("heavy")],
    ["TOWEL: HOLD CATCH, RELEASE THROW", label("towel")],
    ["DODGE (INVINCIBLE)", label("dodge")],
    ["BOSS: JUMP  /  BLOCK", `${label("jump")}  /  ${blockDesc}`],
    ["BALL LAUNCHER (AFTER LVL 4)", label("special")],
    ["CHASE: RAM  /  BRAKE", `${label("ram")}  /  ${label("brake")}`],
    ["PAUSE / BACK", pauseDesc],
  ];
  rows.forEach(([a, b], i) => {
    text(ctx, a, 360, 232 + i * 74, 34, F.hand, {});
    text(ctx, b, 1560, 232 + i * 74, 34, F.hand, { align: "right", color: "#6e2430" });
  });
  text(ctx, "Catch a projectile just as it arrives for a PERFECT: slow-mo, triple damage & bonus Launcher charge.", 960, 916, 28, F.hand, {
    align: "center",
  });
  text(ctx, `PRESS ${label("confirm")} OR ${label("back")} TO GO BACK`, 960, 966, 30, F.hand, {
    align: "center",
    color: "#6e2430",
  });
}

export function drawSettings(ctx: Ctx, g: GameState, F: Fonts) {
  ctx.fillStyle = "rgba(20,10,4,0.55)";
  ctx.fillRect(0, 0, 1920, 1080);
  text(ctx, "SETTINGS", 960, 260, 80, F.display, { align: "center", color: "#f3e6c8", outline: 12 });
  menu(ctx, F, settingsItems(g), g.menu, 960, 420, 720);
  text(ctx, `← → to change  ·  [${label("back")}] back`, 960, 860, 30, F.hand, {
    align: "center",
    color: "#f3e6c8",
    outline: 5,
  });
}

export function drawPause(ctx: Ctx, g: GameState, F: Fonts) {
  ctx.fillStyle = "rgba(20,10,4,0.55)";
  ctx.fillRect(0, 0, 1920, 1080);
  text(ctx, "TIME OUT!", 960, 300, 100, F.display, { align: "center", color: "#f3e6c8", outline: 14 });
  menu(ctx, F, pauseItems(g), g.menu, 960, 460, 640);
}

/** Stage Intro cutscene (Level 1 bubbles + pull-back; Levels 2-8 & Chase parchment/ensemble intro cards). */
export function drawIntro(ctx: Ctx, g: GameState, A: Assets, F: Fonts, drawRoomAtStart: (zoom: number) => void) {
  const st = getStage(g.stageIndex);
  const f = g.sf;

  if (st.id === "bertie") {
    const pull = Math.min(1, Math.max(0, (f - 110) / 110));
    const fp = 1 - pull;
    // Perf fix: skip drawing the entire 1920x1080 room underneath while opaque gold bubbles cover 100% (fp >= 1)
    if (fp < 1) drawRoomAtStart(2.4 - pull * 1.4);
    if (fp > 0) {
      ctx.save();
      ctx.globalAlpha = fp;
      const grd = ctx.createLinearGradient(0, 0, 0, 1080);
      grd.addColorStop(0, "#f3d58a");
      grd.addColorStop(1, "#d6a13f");
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, 1920, 1080);
      for (let i = 0; i < 60; i++) {
        const x = (i * 271) % 1920;
        const r = 8 + ((i * 37) % 24);
        const y = 1080 - ((f * (2 + (i % 5)) + i * 97) % 1300);
        inked(ctx, (c) => ellipsePath(c, x + Math.sin(f * 0.05 + i) * 12, y, r, r), "rgba(255,250,230,0.85)", 2.5);
      }
      text(ctx, "11:47 PM", 960, 490, 120, F.display, { align: "center", color: "#f3e6c8", outline: 16 });
      text(ctx, st.introSub, 960, 580, 38, F.hand, { align: "center", color: INK });
      ctx.restore();
    }
    if (pull > 0.35) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (pull - 0.35) * 3);
      panel(ctx, 700, 760, 520, 250);
      lettering(ctx, A, "letter-berties", 740, 776, 200, undefined, 440, F.display);
      ctx.restore();
    }
    text(ctx, `[${label("confirm")}] SKIP`, 1890, 1060, 28, F.hand, { align: "right", color: "#f3e6c8", outline: 5 });
    return;
  }

  // Levels 2-8 & Bonus Chase: canonical parchment/noir card featuring the pre-cut ens-*.png plate!
  parchmentBg(ctx);
  panel(ctx, 180, 110, 1560, 860);
  text(ctx, `STAGE ${st.index + 1} · ${st.clock}`, 960, 200, 38, F.hand, { align: "center", color: "#6e2430" });
  text(ctx, st.title, 960, 290, 74, F.display, { align: "center", color: INK });
  text(ctx, st.introHeadline, 960, 360, 44, F.display, { align: "center", color: "#b8323a" });

  // Feature canonical pre-cut ensemble plate (never mixed with code rigs in combat!)
  const ensImg = st.ensembleCard ? A[st.ensembleCard as AssetId] : undefined;
  if (ensImg) {
    const h = 340;
    const w = (ensImg.width / ensImg.height) * h;
    ctx.drawImage(ensImg, 960 - w / 2, 410, w, h);
  } else {
    const lucy = A["lucy-rear.png"];
    if (lucy) {
      const h = 340;
      const w = (lucy.width / lucy.height) * h;
      ctx.drawImage(lucy, 960 - w / 2, 410, w, h);
    }
  }
  text(ctx, st.introSub, 960, 825, 36, F.hand, { align: "center" });
  text(ctx, `[${label("confirm")}] START`, 960, 912, 36, F.hand, { align: "center", color: "#6e2430" });
}

/** Elastic easeOutBack clamped to at most ~24 px overshoot so wide bosses never crowd x=920 text. */
function easeOutBackCapped(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  const inv = u - 1;
  // c1 = 0.85 yields ~5.5% overshoot (<= 23 px over a 420 px slide)
  const c1 = 0.85;
  return 1 + (c1 + 1) * inv * inv * inv + c1 * inv * inv;
}

export function drawBossCard(
  ctx: Ctx,
  g: GameState,
  A: Assets,
  F: Fonts,
  time: number,
  overhaul?: OverhaulImages,
) {
  const bossId = g.stageId as BossId;
  const def = getBoss(bossId);
  const st = getStage(g.stageIndex);
  const reduced = g.save.settings.reducedFlashing;
  parchmentBg(ctx);

  // 1930s boxing-poster diagonal speed-stripes sweeping behind portrait (static & low-contrast when reducedFlashing ON)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 860, 1080);
  ctx.clip();
  const stripeShift = reduced ? 0 : (g.sf * 3) % 160;
  ctx.fillStyle = reduced ? "rgba(110,36,48,0.06)" : "rgba(110,36,48,0.10)";
  for (let sx = -320 + stripeShift; sx < 1040; sx += 160) {
    ctx.beginPath();
    ctx.moveTo(sx, 1080);
    ctx.lineTo(sx + 66, 1080);
    ctx.lineTo(sx + 346, 0);
    ctx.lineTo(sx + 280, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Vintage boxing-bill corner badge (matches drawIntro stage numbering)
  panel(ctx, 44, 38, 430, 74);
  text(ctx, `STAGE ${st.index + 1} · MAIN EVENT`, 259, 86, 30, F.hand, {
    align: "center",
    color: "#6e2430",
    maxWidth: 400,
  });

  // Boss entrance slide (elastic easeOutBack capped <=24 px overshoot; instant/linear when reducedFlashing ON)
  const tSlide = Math.min(1, g.sf / 28);
  const slide = reduced ? tSlide : easeOutBackCapped(tSlide);
  const x = Math.min(544, 520 + (1 - slide) * -420);
  contactShadow(ctx, x, 990, 150, 20);
  // Animated overhaul boss portrait on Boss Cards 1-5 & 7-9 (legacy static cutouts removed from play!)
  const drewCard =
    (bossId === "bertie" && drawBertieCard(ctx, overhaul, x, 990, Math.min(500, def.heightB), g.sf)) ||
    (bossId === "charlie" && drawCharlieCard(ctx, overhaul, x, 990, Math.min(440, def.heightB), g.sf)) ||
    (bossId === "desi" && drawDesiCard(ctx, overhaul, x, 990, Math.min(470, def.heightB), g.sf)) ||
    (bossId === "tippi" && drawTippiCard(ctx, overhaul, x, 990, Math.min(460, def.heightB), g.sf)) ||
    (bossId === "bessie" && drawBessieCard(ctx, overhaul, x, 990, Math.min(460, def.heightB), g.sf)) ||
    (bossId === "harry" && drawHarryCard(ctx, overhaul, x, 990, Math.min(460, def.heightB), g.sf)) ||
    (bossId === "ivy" && drawIvyCard(ctx, overhaul, x, 990, Math.min(465, def.heightB), g.sf)) ||
    (bossId === "kewpie" && drawKewpieCard(ctx, overhaul, x, 990, Math.min(460, def.heightB), g.sf));
  if (!drewCard) {
    drawBossCutout(ctx, A, bossId, "b", x, 990, Math.min(500, def.heightB), 0, Math.sin(time * 0.06) * 0.01);
  }

  // Comic ink starburst stamp behind the boss hand-lettered name (frames 12..28)
  const nameT = Math.max(0, Math.min(1, (g.sf - 10) / 16));
  const stampScale = reduced ? 1 : nameT < 1 ? 1.28 - nameT * 0.28 : 1;
  if (nameT > 0) {
    ctx.save();
    ctx.globalAlpha = nameT;
    if (!reduced) {
      ctx.save();
      ctx.translate(1280, 292);
      ctx.scale(0.85 + nameT * 0.15, 0.85 + nameT * 0.15);
      ctx.beginPath();
      for (let k = 0; k < 20; k++) {
        const rr = k % 2 === 0 ? 118 : 74;
        const a = (k * Math.PI) / 10;
        const px = Math.cos(a) * rr * 2.5;
        const py = Math.sin(a) * rr * 0.85;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(214,161,63,0.22)";
      ctx.fill();
      ctx.restore();
    }
    const letterId = `letter-${bossId}` as LetterId;
    ctx.translate(920, 295);
    ctx.scale(stampScale, stampScale);
    lettering(ctx, A, letterId, 0, -85, 170, undefined, 820, F.display);
    ctx.restore();
  }

  // Staggered editorial copy reveals (fully settled by frame 45)
  const roleAlpha = Math.max(0, Math.min(1, (g.sf - 18) / 12));
  const quoteAlpha = Math.max(0, Math.min(1, (g.sf - 26) / 12));
  const tipsAlpha = Math.max(0, Math.min(1, (g.sf - 32) / 13));

  if (roleAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = roleAlpha;
    text(ctx, def.titleRole, 930, 440, 44, F.hand, { maxWidth: 920 });
    ctx.restore();
  }
  if (quoteAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = quoteAlpha;
    text(ctx, def.cardQuote, 930, 520, 36, F.hand, { color: "#6e2430", maxWidth: 920 });
    ctx.restore();
  }
  if (tipsAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = tipsAlpha;
    def.cardTips.forEach((tip, i) => {
      text(ctx, `• ${tip}`, 930, 620 + i * 58, 32, F.hand, { maxWidth: 920 });
    });
    ctx.restore();
  }
  if (g.sf > 45) text(ctx, `PRESS ${label("confirm")}`, 930, 860, 40, F.hand, { color: "#6e2430" });
}

export function drawResults(ctx: Ctx, g: GameState, A: Assets, F: Fonts) {
  const st = getStage(g.stageIndex);
  parchmentBg(ctx);
  if (st.id === "bertie") lettering(ctx, A, "letter-berties", 120, 80, 200, undefined, 760, F.display);
  else text(ctx, st.title, 140, 180, 74, F.display, { color: "#6e2430" });

  const img = A["sonny-rear.png"];
  if (img) ctx.drawImage(img, 1480, 420, img.width * 1.15, img.height * 1.15);

  panel(ctx, 160, 310, 1140, 610);
  const secs = Math.round(g.stageStats.frames / 60);
  const rows: [string, string][] = [
    ["SCORE", String(g.score.score)],
    ["BEST", String(Math.max(g.save.bestScore, g.score.score))],
    ["ENEMIES K.O.'D", String(g.stageStats.kills)],
    ["CATCHES (PERFECT)", `${g.stageStats.catches} (${g.stageStats.perfects})`],
    [
      "STAGE CLEAR",
      st.kind === "chase"
        ? "T-BONED INTO HARRY'S"
        : g.result === "fatal"
          ? `FATALITY — ${getBoss(st.id as BossId).finisherName}`
          : "K.O.",
    ],
    ["TIME", `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`],
  ];
  rows.forEach(([a, b], i) => {
    text(ctx, a, 220, 400 + i * 68, 40, F.hand, {});
    text(ctx, b, 1240, 400 + i * 68, 40, F.hand, { align: "right", color: "#6e2430" });
  });

  if (g.justUnlockedLauncher) {
    flat(ctx, (c) => c.roundRect(210, 808, 1040, 84, 12), "#6e2430");
    text(
      ctx,
      `BALL LAUNCHER UNLOCKED! Fill the meter & press ${label("special")}!`,
      730,
      862,
      36,
      F.hand,
      { align: "center", color: "#f2c14e" },
    );
  }

  if (g.sf > 40) text(ctx, `PRESS ${label("confirm")} FOR CITY MAP`, 730, 990, 42, F.hand, { align: "center", color: "#6e2430" });
}

export function drawDown(ctx: Ctx, g: GameState, F: Fonts, overhaul?: OverhaulImages) {
  ctx.fillStyle = "rgba(20,10,4,0.6)";
  ctx.fillRect(0, 0, 1920, 1080);
  drawSonnyOverhaul(ctx, overhaul, 960, 820, {
    view: "side",
    dir: 1,
    action: "ko",
    sf: g.sf,
    walkT: 0,
    animTick: g.sf,
    height: 260,
  });
  text(ctx, "SONNY'S DOWN!", 960, 470, 120, F.display, { align: "center", color: "#f3e6c8", outline: 16 });
  text(ctx, `${g.lives} ${g.lives === 1 ? "LIFE" : "LIVES"} LEFT · back to the checkpoint`, 960, 560, 44, F.hand, {
    align: "center",
    color: "#f3e6c8",
    outline: 7,
  });
}

export function drawGameOver(ctx: Ctx, g: GameState, F: Fonts) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 1920, 1080);
  text(ctx, "GAME OVER", 960, 330, 150, F.display, { align: "center", color: "#b8323a", outline: 16 });
  text(ctx, "The band plays on without you.", 960, 420, 44, F.hand, { align: "center", color: "#f3e6c8" });
  menu(ctx, F, gameoverItems(), g.menu, 960, 600, 560);
}
