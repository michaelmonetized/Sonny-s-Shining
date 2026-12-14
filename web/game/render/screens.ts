/**
 * Menus, Title Screen Hero Art, Level Select with Portrait Medallions, Stage Intro Playbill Cards,
 * Boss Cards, Results, Down, Game Over, and Loading screens.
 * - Uses 100% hand-inked overhaul hero art (`shell-title-bg`, `shell-map-bg`, `shell-ui`, `lucy-actors`,
 *   painted stage backdrops & live animated casts) with graceful pre-decode fallbacks.
 * - Zero legacy static ensemble, Lucy, or rear-Sonny cutouts!
 * - Strictly pause-safe (`animTick`) and 0 Hz static under `reducedFlashing` across painted & fallback paths.
 */
import { getBoss } from "../data/bosses";
import { CAMPAIGN, getStage } from "../data/campaign";
import type { BossId, StageId } from "../data/types";
import type { Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import {
  gameoverItems,
  isStageUnlocked,
  pauseItems,
  settingsItems,
  titleItems,
  type GameState,
} from "../logic/game";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import type { OverhaulAtlasKey } from "./atlasData";
import { drawBertieCard } from "./bertie";
import { drawBessieCard } from "./bessie";
import { drawCharlieCard } from "./charlie";
import { drawDesiCard } from "./desi";
import { drawHarryCard } from "./harry";
import { inputHint, label, lettering, panel, text, type Fonts, type LetterId } from "./hud";
import { contactShadow, ellipsePath, flat, inked, type Ctx } from "./ink";
import { drawIvyCard } from "./ivy";
import { drawKewpieCard } from "./kewpie";
import { stageAmbientAlpha } from "./overhaulShared";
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

/** Paint a stage-owned environment plate behind Stage Intro & Results playbill cards (tiles chase-bg-road 2x vertically!). */
function drawStageCardBackdrop(ctx: Ctx, stageId: StageId, overhaul?: OverhaulImages): boolean {
  if (!overhaul) return false;
  if (stageId === "chase") {
    const road = overhaul["chase-bg-road"];
    if (!road) return false;
    ctx.drawImage(road, 0, 0, 1920, 540);
    ctx.drawImage(road, 0, 540, 1920, 540);
    return true;
  }
  if (stageId === "labyrinth") {
    const wall = overhaul["labyrinth-bg-mirror"];
    const floor = overhaul["labyrinth-bg-floor"];
    if (wall && floor) {
      ctx.drawImage(wall, 0, 0, 1920, 480);
      ctx.drawImage(floor, 0, 480, 1920, 480);
      ctx.drawImage(floor, 0, 960, 1920, 480);
      return true;
    }
    const dawn = overhaul["labyrinth-bg-dawn"];
    if (dawn) {
      ctx.drawImage(dawn, 0, 0, 1920, 1080);
      return true;
    }
    return false;
  }
  const bossBgKey: Partial<Record<StageId, OverhaulAtlasKey>> = {
    bertie: "level1-bg-boss",
    charlie: "level2-bg-boss",
    desi: "level3-bg-boss",
    tippi: "level4-bg-boss",
    bessie: "level5-bg-boss",
    harry: "level7-bg-boss",
    ivy: "level8-bg-boss",
    kewpie: "level9-bg-boss",
  };
  const key = bossBgKey[stageId];
  const img = key ? overhaul[key] : undefined;
  if (!img) return false;
  ctx.drawImage(img, 0, 0, 1920, 1080);
  return true;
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

/** Crisp phone-readable BUILD badge at top-left (x=28, y=24), clear of .pad-stick, .pad-utils & Dynamic Island. */
export function drawBuildBadge(ctx: Ctx, F: Fonts, versionSha?: string) {
  if (!versionSha) return;
  const labelText = `BUILD ${versionSha.toUpperCase()}`;
  ctx.save();
  ctx.font = `400 36px ${F.hand}`;
  const tw = ctx.measureText(labelText).width;
  const w = Math.max(210, Math.ceil(tw + 44));
  const h = 58;
  const x = 28;
  const y = 24;
  ctx.fillStyle = "rgba(28, 24, 21, 0.86)";
  ctx.strokeStyle = "#d6a13f";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  text(ctx, labelText, x + w / 2, y + 41, 36, F.hand, {
    align: "center",
    color: "#f3e6c8",
    outline: 5,
  });
  ctx.restore();
}

export function drawGate(
  ctx: Ctx,
  A: Assets,
  F: Fonts,
  loaded: number,
  total: number,
  time: number,
  versionSha?: string,
) {
  // Pre-gate strictly uses CORE_ASSETS (0 KB overhaul downloaded before gate dismiss!)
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
  drawBuildBadge(ctx, F, versionSha);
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
  animTick: number,
  overhaul?: OverhaulImages,
  versionSha?: string,
) {
  const reduced = g.save.settings.reducedFlashing;
  const heroImg = overhaul?.["shell-title-bg"];
  if (heroImg) {
    ctx.drawImage(heroImg, 0, 0, 1920, 1080);
    // Subtle 0 Hz-safe warm spotlight shimmer over the left 48% noir sky
    const glowA = stageAmbientAlpha(animTick, reduced, 0.09, 0.025, 0.07, 0.4);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const sp = ctx.createRadialGradient(480, 250, 40, 480, 250, 480);
    sp.addColorStop(0, `rgba(255, 218, 128, ${glowA.toFixed(3)})`);
    sp.addColorStop(1, "rgba(255, 218, 128, 0)");
    ctx.fillStyle = sp;
    ctx.fillRect(0, 0, 940, 760);
    ctx.restore();
  } else {
    // Graceful instant fallback to pre-loaded CORE_ASSETS keyart during first ~200ms post-gate decode
    cover(ctx, A["keyart-full.jpg"]);
    ctx.fillStyle = "rgba(20,10,4,0.28)";
    ctx.fillRect(0, 0, 1920, 1080);
  }

  // Anchored cleanly inside the left 48% safe zone (x <= 920)
  logo(ctx, F, 480, 215);
  text(ctx, "A RUBBER-HOSE TRAGEDY · NEW YEAR'S EVE, 1935", 480, 428, 32, F.hand, {
    align: "center",
    color: "#f3e6c8",
    outline: 7,
    maxWidth: 850,
  });
  const items = titleItems(g);
  menu(ctx, F, items, g.menu, 480, 545, 560, overhaul);
  if (g.save.bestScore > 0) {
    text(ctx, `BEST ${g.save.bestScore}`, 480, 545 + items.length * 64 + 36, 34, F.hand, {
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
  drawBuildBadge(ctx, F, versionSha);
}

export function drawLevelSelect(
  ctx: Ctx,
  g: GameState,
  F: Fonts,
  animTick = 0,
  overhaul?: OverhaulImages,
) {
  const mapImg = overhaul?.["shell-map-bg"];
  if (mapImg) {
    ctx.drawImage(mapImg, 0, 0, 1920, 1080);
    ctx.fillStyle = "rgba(16, 12, 14, 0.56)";
    ctx.fillRect(0, 0, 1920, 1080);
  } else {
    parchmentBg(ctx);
  }

  text(ctx, "SELECT STAGE", 960, 98, 78, F.display, {
    align: "center",
    color: mapImg ? "#f2c14e" : "#6e2430",
    outline: 10,
  });

  // Left: Art Deco Stage List (x = 76..1236)
  panel(ctx, 76, 134, 1160, 826, PARCHMENT.light, overhaul);
  const hasUi = Boolean(overhaul?.["shell-ui"]);

  CAMPAIGN.forEach((st, i) => {
    const yy = 216 + i * 71;
    const unlocked = isStageUnlocked(g, i);
    const cleared = g.save.clearedStages.includes(st.id);
    const selected = i === g.menu;
    if (selected) {
      flat(ctx, (c) => c.roundRect(122, yy - 42, 1068, 58, 10), unlocked ? "#6e2430" : "#5e5650");
    }
    const fg = selected ? "#f3e6c8" : unlocked ? INK : "#6a6258";
    const prefix = `${String(i + 1).padStart(2, "0")}. `;
    text(ctx, `${prefix}${st.title}`, 148, yy, 33, F.hand, { color: fg, maxWidth: 740 });

    // Explicit text + icon status (never color alone!)
    if (!unlocked) {
      const lx = 1004;
      if (hasUi) {
        drawOverhaulFrame(ctx, overhaul, "shell-ui", "ui_padlock", lx + 10, yy - 13, {
          height: 34,
          allowMirror: false,
        });
      } else {
        inked(ctx, (c) => c.roundRect(lx, yy - 24, 22, 18, 3), "#8e887e", 2.5);
        ctx.save();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(lx + 11, yy - 24, 7, Math.PI, 0);
        ctx.stroke();
        ctx.restore();
      }
      text(ctx, "LOCKED", 1172, yy, 29, F.hand, { align: "right", color: fg });
    } else {
      const tag = cleared ? `CLEARED · ${st.clock}` : st.clock;
      text(ctx, tag, 1172, yy, 29, F.hand, { align: "right", color: selected ? "#f2c14e" : "#6e2430" });
    }
  });

  // Right: Live Art Deco Portrait Medallion Preview Card (x = 1272..1844)
  const selStage = getStage(g.menu);
  const selUnlocked = isStageUnlocked(g, selStage.index);
  const selCleared = g.save.clearedStages.includes(selStage.id);
  panel(ctx, 1272, 134, 572, 826, PARCHMENT.light, overhaul);

  if (hasUi) {
    drawOverhaulFrame(ctx, overhaul, "shell-ui", "ui_playbill_crest", 1558, 206, {
      height: 76,
      allowMirror: false,
    });
    drawOverhaulFrame(ctx, overhaul, "shell-ui", `med_${selStage.id}`, 1558, 412, {
      height: 256,
      alpha: selUnlocked ? 1 : 0.45,
      allowMirror: false,
    });
    if (!selUnlocked) {
      drawOverhaulFrame(ctx, overhaul, "shell-ui", "ui_padlock", 1558, 412, {
        height: 92,
        allowMirror: false,
      });
    }
  }
  text(ctx, `STAGE ${selStage.index + 1} · ${selStage.clock}`, 1558, 598, 32, F.hand, {
    align: "center",
    color: "#6e2430",
  });
  text(ctx, selStage.shortTitle, 1558, 666, 54, F.display, {
    align: "center",
    color: INK,
    maxWidth: 510,
  });
  text(ctx, selStage.introHeadline, 1558, 722, 32, F.display, {
    align: "center",
    color: "#b8323a",
    maxWidth: 510,
  });

  // Wrap introSub cleanly across 2 lines inside preview card
  const words = selStage.introSub.split(" ");
  const mid = Math.ceil(words.length / 2);
  text(ctx, words.slice(0, mid).join(" "), 1558, 782, 24, F.hand, { align: "center", maxWidth: 510 });
  text(ctx, words.slice(mid).join(" "), 1558, 818, 24, F.hand, { align: "center", maxWidth: 510 });

  const statusText = !selUnlocked ? "LOCKED" : selCleared ? "CLEARED" : "READY TO PLAY";
  flat(ctx, (c) => c.roundRect(1388, 862, 340, 56, 10), !selUnlocked ? "#5e5650" : "#6e2430");
  text(ctx, statusText, 1558, 902, 32, F.hand, {
    align: "center",
    color: selCleared ? "#f2c14e" : "#f3e6c8",
  });

  text(ctx, `[${label("confirm")}] PLAY STAGE   ·   [${label("back")}] BACK TO TITLE`, 960, 1028, 34, F.hand, {
    align: "center",
    color: mapImg ? "#f3e6c8" : "#6e2430",
    outline: mapImg ? 6 : 0,
  });
  void animTick;
}

export function drawControls(ctx: Ctx, F: Fonts, overhaul?: OverhaulImages) {
  ctx.fillStyle = "rgba(20,10,4,0.58)";
  ctx.fillRect(0, 0, 1920, 1080);
  panel(ctx, 300, 74, 1320, 930, PARCHMENT.light, overhaul);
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

export function drawSettings(ctx: Ctx, g: GameState, F: Fonts, overhaul?: OverhaulImages) {
  ctx.fillStyle = "rgba(20,10,4,0.55)";
  ctx.fillRect(0, 0, 1920, 1080);
  text(ctx, "SETTINGS", 960, 260, 80, F.display, { align: "center", color: "#f3e6c8", outline: 12 });
  menu(ctx, F, settingsItems(g), g.menu, 960, 420, 720, overhaul);
  text(ctx, `← → to change  ·  [${label("back")}] back`, 960, 860, 30, F.hand, {
    align: "center",
    color: "#f3e6c8",
    outline: 5,
  });
}

export function drawPause(ctx: Ctx, g: GameState, F: Fonts, overhaul?: OverhaulImages, versionSha?: string) {
  ctx.fillStyle = "rgba(20,10,4,0.55)";
  ctx.fillRect(0, 0, 1920, 1080);
  text(ctx, "TIME OUT!", 960, 300, 100, F.display, { align: "center", color: "#f3e6c8", outline: 14 });
  menu(ctx, F, pauseItems(g), g.menu, 960, 460, 640, overhaul);
  drawBuildBadge(ctx, F, versionSha);
}

/** Draw animated hand-inked stage cast preview inside the Stage Intro playbill card (zero legacy ensemble cutouts!). */
function drawIntroStageCast(
  ctx: Ctx,
  stageId: StageId,
  animTick: number,
  reduced: boolean,
  overhaul?: OverhaulImages,
): boolean {
  if (!overhaul) return false;
  const t = reduced ? 0 : animTick;
  const fy = 746;

  if (stageId === "charlie") {
    if (!overhaul.charlie && !overhaul["level2-actors"]) return false;
    contactShadow(ctx, 840, fy, 92, 16);
    contactShadow(ctx, 1135, fy, 52, 11);
    drawOverhaulClip(ctx, overhaul, "charlie_idle", t, 840, fy, { height: 290, mirror: false });
    drawOverhaulClip(ctx, overhaul, "rat_walk_side", t, 1135, fy, { height: 205, mirror: true });
    return true;
  }
  if (stageId === "desi") {
    if (!overhaul.desi && !overhaul["level3-actors"]) return false;
    contactShadow(ctx, 790, fy, 78, 15);
    contactShadow(ctx, 1055, fy, 46, 10);
    contactShadow(ctx, 1245, fy, 46, 10);
    drawOverhaulClip(ctx, overhaul, "desi_card_right", t, 790, fy, { height: 295, mirror: false });
    drawOverhaulClip(ctx, overhaul, "raccoon_walk_side", t, 1055, fy, { height: 205, mirror: true });
    drawOverhaulClip(ctx, overhaul, "cat_walk", t, 1245, fy, { height: 205, mirror: true });
    return true;
  }
  if (stageId === "tippi") {
    if (!overhaul.tippi && !overhaul["patron-actors"]) return false;
    contactShadow(ctx, 840, fy, 74, 14);
    contactShadow(ctx, 1125, fy, 48, 11);
    drawOverhaulClip(ctx, overhaul, "tippi_idle", t, 840, fy, { height: 300, mirror: false });
    drawOverhaulClip(ctx, overhaul, "patron_enemy_walk_side", t, 1125, fy, { height: 215, mirror: true });
    return true;
  }
  if (stageId === "bessie") {
    if (!overhaul.bessie && !overhaul["level5-actors"]) return false;
    contactShadow(ctx, 770, fy, 110, 16);
    contactShadow(ctx, 1165, fy, 64, 13);
    drawOverhaulClip(ctx, overhaul, "bessie_idle", t, 770, fy - 42, { height: 245, mirror: false });
    drawOverhaulClip(ctx, overhaul, "bessie_booth", t, 770, fy, { height: 168, mirror: false });
    drawOverhaulClip(ctx, overhaul, "bouncer_walk_side", t, 1165, fy, { height: 240, mirror: true });
    return true;
  }
  if (stageId === "chase") {
    if (!overhaul["chase-actors"]) return false;
    contactShadow(ctx, 690, fy - 70, 86, 46);
    contactShadow(ctx, 980, fy - 78, 102, 52);
    contactShadow(ctx, 1255, fy - 70, 96, 48);
    drawOverhaulClip(ctx, overhaul, "chase_taxi_drive", t, 690, fy - 118, { height: 175, mirror: false });
    drawOverhaulClip(ctx, overhaul, "chase_limo", t, 980, fy - 122, { height: 210, mirror: false });
    drawOverhaulClip(ctx, overhaul, "chase_tow_truck", t, 1255, fy - 118, { height: 162, mirror: false });
    return true;
  }
  if (stageId === "harry") {
    if (!overhaul.harry && !overhaul["level7-actors"]) return false;
    contactShadow(ctx, 835, fy, 86, 15);
    contactShadow(ctx, 1145, fy, 52, 11);
    drawOverhaulClip(ctx, overhaul, "harry_card_right", t, 835, fy, { height: 295, mirror: false });
    drawOverhaulClip(ctx, overhaul, "mechanic_walk_side", t, 1145, fy, { height: 215, mirror: true });
    return true;
  }
  if (stageId === "ivy") {
    if (!overhaul.ivy && !overhaul["level8-actors"]) return false;
    contactShadow(ctx, 795, fy, 74, 14);
    contactShadow(ctx, 1055, fy, 54, 11);
    contactShadow(ctx, 1255, fy, 54, 11);
    drawOverhaulClip(ctx, overhaul, "ivy_idle", t, 795, fy, { height: 300, mirror: false });
    drawOverhaulClip(ctx, overhaul, "docker_walk_side", t, 1055, fy, { height: 215, mirror: true });
    drawOverhaulClip(ctx, overhaul, "docker2_walk", t, 1255, fy, { height: 215, mirror: true });
    return true;
  }
  if (stageId === "kewpie") {
    if (!overhaul.kewpie && !overhaul["level9-actors"]) return false;
    // Strictly Form 1 tuxedo (`kewpie_f1_idle`) on Stage 9 Intro so Form 2 stays a dramatic boss-fight surprise!
    contactShadow(ctx, 840, fy, 86, 15);
    contactShadow(ctx, 1145, fy, 50, 11);
    drawOverhaulClip(ctx, overhaul, "kewpie_f1_idle", t, 840, fy, { height: 295, mirror: false });
    drawOverhaulClip(ctx, overhaul, "sailor_walk_side", t, 1145, fy, { height: 210, mirror: true });
    return true;
  }
  if (stageId === "labyrinth") {
    if (!overhaul["lucy-actors"] && !overhaul["sonny-a"]) return false;
    contactShadow(ctx, 825, fy, 54, 12);
    contactShadow(ctx, 1095, fy, 54, 12);
    drawOverhaulClip(ctx, overhaul, "sonny_idle_front", t, 825, fy, { height: 255, mirror: false });
    drawOverhaulClip(ctx, overhaul, "lucy_giggle", t, 1095, fy, { height: 265, mirror: false });
    if (overhaul["shell-ui"]) {
      const nb = reduced ? 0 : Math.sin(t * 0.14) * 6;
      drawOverhaulFrame(ctx, overhaul, "shell-ui", "ui_music_note", 1176, fy - 220 + nb, {
        height: 54,
        allowMirror: false,
      });
    }
    return true;
  }
  return false;
}

/** Stage Intro cutscene (Level 1 painted bubbles + pull-back; Stages 2-10 painted Art Deco Playbill + live animated cast!). */
export function drawIntro(
  ctx: Ctx,
  g: GameState,
  A: Assets,
  F: Fonts,
  drawRoomAtStart: (zoom: number) => void,
  animTick = 0,
  overhaul?: OverhaulImages,
) {
  const st = getStage(g.stageIndex);
  const f = g.sf;
  const reduced = g.save.settings.reducedFlashing;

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

      // Pause-safe & 0 Hz-safe under reducedFlashing (both painted ui_bubble_gold AND procedural bubble fallback!)
      const bTick = reduced ? 0 : animTick;
      const hasBubble = Boolean(overhaul?.["shell-ui"]);
      const count = hasBubble ? 26 : 60;
      for (let i = 0; i < count; i++) {
        const x = (i * 271 + 74) % 1920;
        const y = 1080 - ((bTick * (2 + (i % 4)) + i * 113) % 1260);
        const sway = reduced ? 0 : Math.sin(bTick * 0.05 + i) * 12;
        if (hasBubble) {
          const bh = 44 + ((i * 29) % 58);
          drawOverhaulFrame(ctx, overhaul, "shell-ui", "ui_bubble_gold", x + sway, y, {
            height: bh,
            alpha: 0.9,
            allowMirror: false,
          });
        } else {
          const r = 8 + ((i * 37) % 24);
          inked(ctx, (c) => ellipsePath(c, x + sway, y, r, r), "rgba(255,250,230,0.85)", 2.5);
        }
      }
      text(ctx, "11:47 PM", 960, 490, 120, F.display, { align: "center", color: "#f3e6c8", outline: 16 });
      text(ctx, st.introSub, 960, 580, 38, F.hand, { align: "center", color: INK });
      ctx.restore();
    }
    if (pull > 0.35) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (pull - 0.35) * 3);
      panel(ctx, 700, 760, 520, 250, PARCHMENT.light, overhaul);
      lettering(ctx, A, "letter-berties", 740, 776, 200, undefined, 440, F.display);
      ctx.restore();
    }
    text(ctx, `[${label("confirm")}] SKIP`, 1890, 1060, 28, F.hand, { align: "right", color: "#f3e6c8", outline: 5 });
    return;
  }

  // Stages 2-10: Painted Stage Backdrop + Ornate 1935 Art Deco Playbill Card + Stage Medallion + Live Animated Cast!
  if (drawStageCardBackdrop(ctx, st.id, overhaul)) {
    ctx.fillStyle = "rgba(14, 10, 8, 0.56)";
    ctx.fillRect(0, 0, 1920, 1080);
  } else {
    parchmentBg(ctx);
  }

  panel(ctx, 180, 96, 1560, 888, PARCHMENT.light, overhaul);

  if (overhaul?.["shell-ui"]) {
    drawOverhaulFrame(ctx, overhaul, "shell-ui", "ui_playbill_crest", 960, 146, {
      height: 76,
      allowMirror: false,
    });
    drawOverhaulFrame(ctx, overhaul, "shell-ui", `med_${st.id}`, 332, 266, {
      height: 158,
      allowMirror: false,
    });
    drawOverhaulFrame(ctx, overhaul, "shell-ui", `med_${st.id}`, 1588, 266, {
      height: 158,
      allowMirror: false,
    });
  }

  text(ctx, `STAGE ${st.index + 1} · ${st.clock}`, 960, 218, 36, F.hand, { align: "center", color: "#6e2430" });
  text(ctx, st.title, 960, 296, 68, F.display, { align: "center", color: INK, maxWidth: 1060 });
  text(ctx, st.introHeadline, 960, 362, 42, F.display, { align: "center", color: "#b8323a" });

  // Live animated hand-inked overhaul cast showcase (fallback to circular medallion if atlases still empty)
  const drewCast = drawIntroStageCast(ctx, st.id, animTick, reduced, overhaul);
  if (!drewCast && overhaul?.["shell-ui"]) {
    drawOverhaulFrame(ctx, overhaul, "shell-ui", `med_${st.id}`, 960, 580, {
      height: 290,
      allowMirror: false,
    });
  }

  text(ctx, st.introSub, 960, 838, 34, F.hand, { align: "center", maxWidth: 1420 });
  text(ctx, `[${label("confirm")}] START`, 960, 922, 36, F.hand, { align: "center", color: "#6e2430" });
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
  animTick: number,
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
  panel(ctx, 44, 38, 430, 74, PARCHMENT.light, overhaul);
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
    drawBossCutout(ctx, A, bossId, "b", x, 990, Math.min(500, def.heightB), 0, reduced ? 0 : Math.sin(animTick * 0.06) * 0.01);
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

export function drawResults(
  ctx: Ctx,
  g: GameState,
  A: Assets,
  F: Fonts,
  animTick = 0,
  overhaul?: OverhaulImages,
) {
  const st = getStage(g.stageIndex);
  const reduced = g.save.settings.reducedFlashing;
  const hasBg = drawStageCardBackdrop(ctx, st.id, overhaul);
  if (hasBg) {
    ctx.fillStyle = "rgba(18, 12, 9, 0.56)";
    ctx.fillRect(0, 0, 1920, 1080);
  } else {
    parchmentBg(ctx);
  }

  if (st.id === "bertie") lettering(ctx, A, "letter-berties", 120, 80, 200, undefined, 760, F.display);
  else {
    text(ctx, st.title, 140, 180, 74, F.display, {
      color: hasBg ? "#f2c14e" : "#6e2430",
      outline: hasBg ? 10 : 0,
    });
  }

  // Animated overhaul Sonny portrait + painted stage medallion (legacy static cutout removed!)
  contactShadow(ctx, 1610, 915, 110, 18);
  drawSonnyOverhaul(ctx, overhaul, 1610, 915, {
    view: "front",
    dir: 1,
    action: "idle",
    sf: 0,
    walkT: 0,
    animTick: reduced ? 0 : animTick,
    height: 410,
  });
  if (overhaul?.["shell-ui"]) {
    drawOverhaulFrame(ctx, overhaul, "shell-ui", `med_${st.id}`, 1610, 252, {
      height: 196,
      allowMirror: false,
    });
  }

  panel(ctx, 160, 310, 1140, 610, PARCHMENT.light, overhaul);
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

  if (g.sf > 40) {
    text(ctx, `PRESS ${label("confirm")} FOR CITY MAP`, 730, 990, 42, F.hand, {
      align: "center",
      color: hasBg ? "#f3e6c8" : "#6e2430",
      outline: hasBg ? 6 : 0,
    });
  }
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

export function drawGameOver(ctx: Ctx, g: GameState, F: Fonts, overhaul?: OverhaulImages) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 1920, 1080);
  text(ctx, "GAME OVER", 960, 330, 150, F.display, { align: "center", color: "#b8323a", outline: 16 });
  text(ctx, "The band plays on without you.", 960, 420, 44, F.hand, { align: "center", color: "#f3e6c8" });
  menu(ctx, F, gameoverItems(), g.menu, 960, 600, 560, overhaul);
}
