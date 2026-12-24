/**
 * Boss Finisher 2D Renderer:
 * - Lesser K.O. (missed fatality window): painted boss stage + dazed collapse + KNOCKOUT! card.
 * - Fatal Cinematic 2D Fallback (used cleanly when video decoding is unavailable, blocked, or stalls,
 *   or in headless Bun @napi-rs/canvas tests): driven by the exact same 6-shot `evalFatalityTimeline`
 *   director as the pre-rendered Blender cinematics (dramatic close-ups, quick cuts, slow-mo blood spray,
 *   bone shards, camera shake, lens drips, 2.39:1 letterbox bars, embossed FATALITY stamp).
 */
import { getBoss } from "../data/bosses";
import type { BossId } from "../data/types";
import type { Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { GameState } from "../logic/game";
import { drawBossStageBackdrop } from "./backdrops";
import { drawBertieFatality } from "./bertie";
import { drawBessieFatality } from "./bessie";
import { drawCharlieFatality } from "./charlie";
import { drawDesiFatality } from "./desi";
import {
  BOSS_FATALITY_THEMES,
  bossSeedOffset,
  evalFatalityTimeline,
  evalGoreBallistic,
  type BallisticSample,
} from "./fatalityDirector";
import { drawHarryFatality } from "./harry";
import { finisherSequenceText, text, type Fonts } from "./hud";
import { type Ctx } from "./ink";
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
import { drawPostLayer, drawTitleCard } from "./postfx";
import { drawBossCutout } from "./roomView";
import { drawSonnyOverhaul } from "./sonnySprite";
import { drawTippiFatality } from "./tippi";

const tmpSample: BallisticSample = {
  active: false,
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  rx: 0,
  ry: 0,
  rz: 0,
  scale: 1,
};

function hexStr(n: number): string {
  return `#${n.toString(16).padStart(6, "0")}`;
}

function drawBossPoseFallback(
  ctx: Ctx,
  bossId: BossId,
  A: Assets,
  overhaul: OverhaulImages | undefined,
  pose: "hurt" | "ko",
  x: number,
  y: number,
  h: number,
  rot = 0,
  scaleX = 1,
  scaleY = 1,
) {
  const drew =
    (bossId === "bertie" && drawBertieFatality(ctx, overhaul, pose, x, y, h, { mirror: true, rot, scaleX, scaleY })) ||
    (bossId === "charlie" && drawCharlieFatality(ctx, overhaul, pose, x, y, h, { mirror: false, rot, scaleX, scaleY })) ||
    (bossId === "desi" && drawDesiFatality(ctx, overhaul, pose, x, y, h, { rot, scaleX, scaleY })) ||
    (bossId === "tippi" && drawTippiFatality(ctx, overhaul, pose, x, y, h, { mirror: false, rot, scaleX, scaleY })) ||
    (bossId === "bessie" && drawBessieFatality(ctx, overhaul, pose, x, y, h, { mirror: false, rot, scaleX, scaleY })) ||
    (bossId === "harry" && drawHarryFatality(ctx, overhaul, pose, x, y, h, { rot, scaleX, scaleY })) ||
    (bossId === "ivy" && drawIvyFatality(ctx, overhaul, pose, x, y, h, { mirror: false, rot, scaleX, scaleY })) ||
    (bossId === "kewpie" && drawKewpieFatality(ctx, overhaul, pose, x, y, h, { rot, scaleX, scaleY }));
  if (!drew) {
    drawBossCutout(ctx, A, bossId, "b", x, y, h, 0, rot, bossId === "kewpie" ? 1 : 0);
  }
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
  const reduced = g.save.settings.reducedFlashing;

  // Lesser K.O. (player missed finisher window)
  if (g.result !== "fatal") {
    const painted =
      (bossId === "bertie" && drawLevel1BossBackdrop(ctx, overhaul, 960, 59, time, reduced)) ||
      (bossId === "charlie" && drawLevel2BossBackdrop(ctx, overhaul, 960, time, reduced)) ||
      (bossId === "desi" && drawLevel3BossBackdrop(ctx, overhaul, 960, time, reduced)) ||
      (bossId === "tippi" && drawLevel4BossBackdrop(ctx, overhaul, 960, time, reduced)) ||
      (bossId === "bessie" && drawLevel5BossBackdrop(ctx, overhaul, 960, time, reduced)) ||
      (bossId === "harry" && drawLevel7BossBackdrop(ctx, overhaul, 960, time, reduced)) ||
      (bossId === "ivy" && drawLevel8BossBackdrop(ctx, overhaul, 960, time, reduced)) ||
      (bossId === "kewpie" && drawLevel9BossBackdrop(ctx, overhaul, 960, time, reduced));
    if (!painted) drawBossStageBackdrop(ctx, bossId, A, 59);
    const fall = Math.min(1, f / 40);
    ctx.save();
    ctx.translate(1320, 900);
    ctx.rotate(fall * 1.45);
    drawBossPoseFallback(ctx, bossId, A, overhaul, "ko", 0, 0, Math.min(470, def.heightB));
    ctx.restore();
    if (!drawTitleCard(ctx, overhaul, "card_knockout", Math.min(0.65, f / 60), f, reduced, 960, 310, 270)) {
      text(ctx, "K.O.!", 960, 350, 160, F.display, { align: "center", color: "#f2c14e", outline: 20 });
    }
    const seq = finisherSequenceText(def.finisher, true);
    text(ctx, `${def.koNote} (Next time: ${seq} for ${def.finisherName})`, 960, 465, 38, F.hand, {
      align: "center",
      color: "#f3e6c8",
      outline: 7,
    });
    return;
  }

  // FATAL CINEMATIC — 2D Graceful Fallback (same 6-shot director timeline as WebGL 3D)
  const theme = BOSS_FATALITY_THEMES[bossId];
  const st = evalFatalityTimeline(f, bossId, reduced, g.save.settings.shake);
  const seed = bossSeedOffset(bossId);

  ctx.save();
  // Dark noir-crimson cinema canvas
  ctx.fillStyle = hexStr(theme.fogHex);
  ctx.fillRect(0, 0, 1920, 1080);

  // Apply single-source deterministic camera shake + Dutch roll inside cinema frame
  const sx = st.shakeOffset[0] * 140;
  const sy = st.shakeOffset[1] * 140;
  const zoom = 52 / Math.max(24, st.fov);
  ctx.save();
  ctx.translate(960 + sx, 540 + sy);
  ctx.rotate(st.roll * 0.65);
  ctx.scale(zoom, zoom);
  ctx.translate(-960, -540);

  // Darkened stage backdrop behind 3D-style perspective floor
  const bgImg = overhaul?.[theme.backdropKey];
  if (bgImg) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.drawImage(bgImg, 0, 0, 1920, 1080);
    ctx.restore();
  }

  // Dramatic overhead tungsten spotlight cone + crimson rim glow
  const spotGrd = ctx.createRadialGradient(960, 180, 60, 960, 620, 920);
  spotGrd.addColorStop(0, "rgba(255, 206, 134, 0.28)");
  spotGrd.addColorStop(0.55, "rgba(180, 18, 32, 0.16)");
  spotGrd.addColorStop(1, "rgba(8, 2, 4, 0.94)");
  ctx.fillStyle = spotGrd;
  ctx.fillRect(-300, -200, 2520, 1480);

  // Perspective glossy floor strip
  const floorGrd = ctx.createLinearGradient(0, 740, 0, 1180);
  floorGrd.addColorStop(0, "#1c1210");
  floorGrd.addColorStop(1, "#090405");
  ctx.fillStyle = floorGrd;
  ctx.fillRect(-300, 740, 2520, 480);

  // Expanding glossy arterial blood pool on floor (Shots 4..6)
  if (st.bloodPoolRadius > 0.05) {
    const pr = st.bloodPoolRadius * 175;
    ctx.fillStyle = "#6c040d";
    ctx.beginPath();
    ctx.ellipse(1160, 885, pr, pr * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3a0207";
    ctx.beginPath();
    ctx.ellipse(1160, 885, pr * 0.66, pr * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shot-specific close-up framing of Sonny & Boss
  if (st.shot === 2) {
    // Tight Sonny snarl / weapon close-up
    const drewSonny = drawSonnyOverhaul(ctx, overhaul, 820, 1080, {
      view: "side",
      dir: 1,
      action: "heavy",
      sf: 12,
      walkT: 0,
      animTick: Math.floor(f),
      height: 760,
    });
    if (!drewSonny) {
      ctx.fillStyle = "#8a5a36";
      ctx.beginPath();
      ctx.ellipse(900, 620, 180, 240, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (st.shot === 3) {
    // 180° Boss terror close-up
    const swell = bossId === "kewpie" ? 1 + st.bossSwell * 0.35 : 1;
    drawBossPoseFallback(ctx, bossId, A, overhaul, "hurt", 1040, 1060, 740 * swell, -0.08, swell, 1);
  } else {
    // Wide / orbital / carnage / crane shots with both fighters + structural boss collapse
    const sonnyX = 640 + (st.sonnyX + 1.65) * 190;
    const bossX = 1120 + (st.bossX - 0.95) * 190;
    const drewSonny = drawSonnyOverhaul(ctx, overhaul, sonnyX, 895, {
      view: "side",
      dir: 1,
      action: st.shot === 6 ? "idle" : bossId === "kewpie" ? "throw" : "heavy",
      sf: st.shot === 6 ? 0 : 14,
      walkT: 0,
      animTick: Math.floor(f),
      height: 410,
    });
    if (!drewSonny) {
      ctx.fillStyle = "#8a5a36";
      ctx.fillRect(sonnyX - 75, 520, 150, 360);
    }

    const swell = bossId === "kewpie" ? 1 + st.bossSwell * 0.55 : 1;
    const bossY = 900 + st.bossCollapse * 90;
    const bossRot = -st.bossRecoil * 0.25 + st.bossCollapse * 1.15;
    drawBossPoseFallback(
      ctx,
      bossId,
      A,
      overhaul,
      st.bossCollapse > 0.5 ? "ko" : "hurt",
      bossX,
      bossY,
      480 * (bossId === "kewpie" && f >= 265 ? 0.72 : swell),
      bossRot,
      swell,
      1 - st.bossCollapse * 0.22,
    );
  }

  // Continuous arterial spray arcs + ballistic blood droplets, bone shards & boss debris (Shots 4..6)
  if (st.ribbonStrength > 0.01) {
    ctx.save();
    ctx.strokeStyle = "#980714";
    ctx.lineCap = "round";
    for (let r = 0; r < 4; r++) {
      ctx.lineWidth = (18 - r * 3) * st.ribbonStrength;
      ctx.beginPath();
      ctx.moveTo(1060, 560);
      const ex = 1060 + (r % 2 === 0 ? 1 : -1) * (240 + r * 115) * st.ribbonStrength;
      const ey = 460 + r * 110;
      ctx.quadraticCurveTo(1060 + (ex - 1060) * 0.5, 290 - r * 35, ex, ey);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (st.activeDroplets > 0) {
    const ox = st.bossX - 0.1;
    const oy = 1.45;
    const oz = st.bossZ + 0.15;
    // Project 3D ballistic gore particles into 2D cinema space!
    const drawCount = Math.min(180, st.activeDroplets);
    for (let i = 0; i < drawCount; i++) {
      evalGoreBallistic(tmpSample, "droplet", i, seed, st.warpedImpactSec, ox, oy, oz);
      if (!tmpSample.active) continue;
      const px = 960 + (tmpSample.x - 0.4) * 260;
      const py = 890 - tmpSample.y * 235;
      const depthScale = Math.max(0.4, Math.min(2.4, 1 + tmpSample.z * 0.35));
      const r = tmpSample.scale * 105 * depthScale;
      ctx.fillStyle = i % 3 === 0 ? "#5a0309" : "#a80816";
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.65, r * 0.65, Math.atan2(-tmpSample.vy, tmpSample.vx), 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < Math.min(48, st.activeChunks); i++) {
      evalGoreBallistic(tmpSample, "chunk", i, seed + 17, st.warpedImpactSec, ox, oy, oz);
      if (!tmpSample.active) continue;
      const px = 960 + (tmpSample.x - 0.4) * 260;
      const py = 890 - tmpSample.y * 235;
      const r = tmpSample.scale * 95;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(tmpSample.rz);
      ctx.fillStyle = i % 3 === 0 ? "#e6d8be" : i % 3 === 1 ? "#480308" : "#860a15";
      ctx.fillRect(-r, -r * 0.42, r * 2, r * 0.84);
      ctx.restore();
    }
    for (let i = 0; i < Math.min(36, st.activeDebris); i++) {
      evalGoreBallistic(tmpSample, "debris", i, seed + 53, st.warpedImpactSec, ox, oy, oz);
      if (!tmpSample.active) continue;
      const px = 960 + (tmpSample.x - 0.4) * 260;
      const py = 890 - tmpSample.y * 235;
      const r = tmpSample.scale * 90;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(tmpSample.ry);
      ctx.fillStyle = hexStr(theme.debrisHex);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, r * 0.7);
      ctx.lineTo(-r, r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore(); // end camera shake/roll/zoom transform

  // Impact flash (strictly 0 when reducedFlashing is ON!)
  if (st.flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 206, 198, ${st.flashAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }

  // Camera-lens organic arterial splatter bursts & slim wavy gravity rivulets
  drawLensSplats(ctx, st.lensSplats);

  // Crimson cinema vignette
  const vig = ctx.createRadialGradient(960, 540, 380, 960, 540, 1120);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, `rgba(18, 2, 4, ${Math.min(0.9, st.crimsonVignette + 0.25).toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1920, 1080);

  // 2.39:1 Widescreen Cinema Letterbox Bars
  ctx.fillStyle = "#050203";
  ctx.fillRect(0, 0, 1920, 108);
  ctx.fillRect(0, 970, 1920, 112);

  // Embossed FATALITY · <FINISHER NAME> stamp (sf >= 312)
  if (st.stampAlpha > 0.01) {
    drawFatalityStamp(ctx, def.finisherName, st.stampAlpha, st.stampScale, F);
  }
  ctx.restore();
}

function drawLensSplats(ctx: Ctx, splats: ReturnType<typeof evalFatalityTimeline>["lensSplats"]) {
  for (const sp of splats) {
    const cx = (sp.ndcX * 0.5 + 0.5) * 1920;
    const cy = (0.5 - sp.ndcY * 0.5) * 1080;
    const rad = sp.radius * 460;
    const dripPx = sp.dripLen * 560;
    ctx.save();
    ctx.globalAlpha = sp.alpha * 0.84;
    ctx.fillStyle = "#4c0209";
    ctx.beginPath();
    const pts = 20;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const isSpike = i % 2 === 0;
      const h0 = Math.sin(sp.seed * 3.1 + i * 4.7) * 0.5 + 0.5;
      const r2 = rad * (isSpike ? 0.9 + h0 * 0.85 : 0.44 + h0 * 0.3);
      const px = cx + Math.cos(a) * r2;
      const py = cy + Math.sin(a) * r2 * 0.92;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(136, 8, 18, 0.78)";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rad * 0.66, rad * 0.58, 0.25, 0, Math.PI * 2);
    ctx.fill();
    for (let k = 0; k < 10; k++) {
      const a = sp.seed * 1.2 + k * 0.63;
      const dist = rad * (1.1 + ((k * 17) % 7) * 0.2);
      const sr = Math.max(3, rad * (0.05 + (k % 3) * 0.03));
      ctx.fillStyle = k % 2 === 0 ? "#8a0612" : "#520209";
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    if (dripPx > 8) {
      const dw = Math.max(5, rad * 0.13);
      const waveX = Math.sin(sp.seed * 2.3) * dw * 1.4;
      ctx.strokeStyle = "rgba(116, 6, 15, 0.84)";
      ctx.lineWidth = dw;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy + rad * 0.25);
      ctx.bezierCurveTo(cx + waveX, cy + dripPx * 0.35, cx - waveX * 0.7, cy + dripPx * 0.72, cx + waveX * 0.3, cy + dripPx);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawFatalityStamp(ctx: Ctx, finisherName: string, alpha: number, scale: number, F: Fonts) {
  ctx.save();
  ctx.globalAlpha = alpha;
  // Positioned at y=740 (bottom edge y=844 = 22% from bottom -> cleanly clears phone landscape SKIP & REPLAY/NEXT BOSS!)
  ctx.translate(960, 740);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(18, 3, 5, 0.90)";
  ctx.strokeStyle = "#d6a13f";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(-680, -104, 1360, 208, 14);
  ctx.fill();
  ctx.stroke();
  text(ctx, "FATALITY", 0, 4, 114, F.display, { align: "center", color: "#d61824", outline: 16 });
  text(ctx, `·  ${finisherName.toUpperCase()}  ·`, 0, 72, 42, F.hand, { align: "center", color: "#f2c14e", outline: 8 });
  ctx.restore();
}

/**
 * Transparent cinema overlay composited cleanly over the pre-rendered Blender `<video>`:
 * - Camera-lens arterial splatters & gravity drips
 * - 2.39:1 widescreen letterbox bars & crimson vignette
 * - Crisp non-compressed 1930s Art-Deco FATALITY stamp (above bottom HUD safe zone)
 * - Live film grain respecting `settings.filmGrain` & `settings.reducedFlashing` (0 Hz static)
 */
export function drawFinisherVideoOverlay(
  ctx: Ctx,
  g: GameState,
  F: Fonts,
  overhaul?: OverhaulImages,
) {
  const bossId: BossId = g.lastBossId ?? (g.stageId as BossId);
  const def = getBoss(bossId);
  const reduced = g.save.settings.reducedFlashing;
  const st = evalFatalityTimeline(g.sf, bossId, reduced, g.save.settings.shake);

  ctx.save();
  ctx.clearRect(0, 0, 1920, 1080);

  // Subtle non-strobing crimson punch on hitstop ONLY when reducedFlashing is OFF
  if (!reduced && st.flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(210, 32, 42, ${(st.flashAlpha * 0.32).toFixed(3)})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }

  // Camera-lens blood splatters & slow gravity drips
  drawLensSplats(ctx, st.lensSplats);

  // Subtle dark crimson theater vignette
  const vig = ctx.createRadialGradient(960, 540, 460, 960, 540, 1140);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, `rgba(14, 2, 4, ${Math.min(0.76, st.crimsonVignette + 0.14).toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1920, 1080);

  // 2.39:1 Widescreen Cinema Letterbox Bars (112px bottom bleed prevents 1px DPR sliver)
  ctx.fillStyle = "#050203";
  ctx.fillRect(0, 0, 1920, 108);
  ctx.fillRect(0, 970, 1920, 112);

  // Embossed FATALITY stamp (sf >= 312)
  if (st.stampAlpha > 0.01) {
    drawFatalityStamp(ctx, def.finisherName, st.stampAlpha, st.stampScale, F);
  }

  // Respect user's FILM GRAIN & REDUCED FLASHING settings cleanly!
  drawPostLayer(ctx, overhaul, Math.floor(g.sf), g.save.settings.filmGrain, reduced);
  ctx.restore();
}
