/** Menus, cards and cutscenes. All art is canonical-plate cutouts, code ink, or plate lettering. */
import type { Assets } from "../engine/assets";
import type { GameState } from "../logic/game";
import { FATAL_FRAMES, gameoverItems, LEVEL, pauseItems, settingsItems, titleItems } from "../logic/game";
import { lettering, panel, text, type Fonts } from "./hud";
import { blobPath, contactShadow, ellipsePath, flat, inked, line, type Ctx } from "./ink";
import { INK, PARCHMENT, ROOM } from "./palette";
import { drawBossStage } from "./bossView";
import { drawBertieCutout } from "./roomView";

export function parchmentBg(ctx: Ctx) {
  ctx.fillStyle = PARCHMENT.base;
  ctx.fillRect(0, 0, 1920, 1080);
  // static paper wear at the edges only (<= 5%)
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

function menu(ctx: Ctx, F: Fonts, items: string[], sel: number, x: number, y: number, w: number) {
  panel(ctx, x - w / 2, y - 60, w, items.length * 68 + 50);
  items.forEach((it, i) => {
    const yy = y + i * 68;
    if (i === sel) {
      flat(ctx, (c) => c.roundRect(x - w / 2 + 18, yy - 44, w - 36, 58, 10), "#6e2430");
      text(ctx, it, x, yy, 46, F.hand, { align: "center", color: "#f3e6c8" });
    } else text(ctx, it, x, yy, 46, F.hand, { align: "center" });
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
    flat(ctx, (c) => c.rect(664, 754, (592 * loaded) / total, 14), "#d6a13f");
  } else {
    const pulse = 1 + Math.sin(time * 0.1) * 0.04;
    ctx.save();
    ctx.translate(960, 745);
    ctx.scale(pulse, pulse);
    text(ctx, "CLICK OR TAP TO START", 0, 0, 56, F.hand, { align: "center" });
    ctx.restore();
    text(ctx, "keyboard · gamepad · touch", 960, 792, 28, F.hand, { align: "center", color: "#6e2430" });
  }
}

export function drawTitle(ctx: Ctx, g: GameState, A: Assets, F: Fonts, time: number) {
  cover(ctx, A["keyart-full.jpg"]);
  ctx.fillStyle = "rgba(20,10,4,0.25)";
  ctx.fillRect(0, 0, 1920, 1080);
  logo(ctx, F, 520, 250);
  text(ctx, "A RUBBER-HOSE TRAGEDY · NEW YEAR'S EVE, 1935", 520, 470, 34, F.hand, { align: "center", color: "#f3e6c8", outline: 7 });
  menu(ctx, F, titleItems(g), g.menu, 520, 620, 520);
  if (g.save.bestScore > 0) text(ctx, `BEST ${g.save.bestScore}`, 520, 620 + titleItems(g).length * 68 + 40, 34, F.hand, { align: "center", color: "#f3e6c8", outline: 6 });
  text(ctx, "PHASE 1 · LEVEL 1 OF 8", 1890, 1060, 26, F.hand, { align: "right", color: "#f3e6c8", outline: 5 });
  void time;
}

export function drawControls(ctx: Ctx, F: Fonts) {
  ctx.fillStyle = "rgba(20,10,4,0.55)";
  ctx.fillRect(0, 0, 1920, 1080);
  panel(ctx, 360, 120, 1200, 840);
  text(ctx, "HOW TO PLAY", 960, 210, 76, F.display, { align: "center", color: "#6e2430" });
  const rows: [string, string][] = [
    ["MOVE", "WASD / ARROWS · left stick · touch stick"],
    ["PUNCH (LIGHT)", "J / left click · X"],
    ["BOWLING SWING (HEAVY)", "K / right click · Y"],
    ["TOWEL: HOLD TO CATCH, RELEASE TO THROW", "L or Q · LB / LT"],
    ["DODGE (INVINCIBLE)", "SPACE / SHIFT · A"],
    ["BOSS: JUMP / BLOCK", "UP / W  ·  hold DOWN / S"],
    ["PAUSE", "ESC / P · START"],
  ];
  rows.forEach(([a, b], i) => {
    text(ctx, a, 420, 300 + i * 82, 38, F.hand, {});
    text(ctx, b, 1500, 300 + i * 82, 34, F.hand, { align: "right", color: "#6e2430" });
  });
  text(ctx, "Catch a projectile just as it arrives for a PERFECT: slow-mo and triple damage.", 960, 890, 30, F.hand, { align: "center" });
  text(ctx, "PRESS ENTER / J TO GO BACK", 960, 935, 30, F.hand, { align: "center", color: "#6e2430" });
}

export function drawSettings(ctx: Ctx, g: GameState, F: Fonts) {
  ctx.fillStyle = "rgba(20,10,4,0.55)";
  ctx.fillRect(0, 0, 1920, 1080);
  text(ctx, "SETTINGS", 960, 260, 80, F.display, { align: "center", color: "#f3e6c8", outline: 12 });
  menu(ctx, F, settingsItems(g), g.menu, 960, 420, 700);
  text(ctx, "← → to change", 960, 860, 30, F.hand, { align: "center", color: "#f3e6c8", outline: 5 });
}

export function drawPause(ctx: Ctx, g: GameState, F: Fonts) {
  ctx.fillStyle = "rgba(20,10,4,0.55)";
  ctx.fillRect(0, 0, 1920, 1080);
  text(ctx, "TIME OUT!", 960, 300, 100, F.display, { align: "center", color: "#f3e6c8", outline: 14 });
  menu(ctx, F, pauseItems(), g.menu, 960, 460, 640);
}

/** First-person champagne bubbles, clock at 11:47, then pull back (GDD Level 1 opening). */
export function drawIntro(ctx: Ctx, g: GameState, A: Assets, F: Fonts, drawRoomAtStart: (zoom: number) => void) {
  const f = g.sf;
  const pull = Math.min(1, Math.max(0, (f - 130) / 120));
  const zoom = 2.4 - pull * 1.4;
  drawRoomAtStart(zoom);
  const fp = 1 - pull;
  if (fp > 0) {
    ctx.save();
    ctx.globalAlpha = fp;
    const grd = ctx.createLinearGradient(0, 0, 0, 1080);
    grd.addColorStop(0, "#f3d58a");
    grd.addColorStop(1, "#d6a13f");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 1920, 1080);
    for (let i = 0; i < 70; i++) {
      const x = (i * 271) % 1920;
      const r = 8 + ((i * 37) % 26);
      const y = 1080 - ((f * (2 + (i % 5)) + i * 97) % 1300);
      inked(ctx, (c) => ellipsePath(c, x + Math.sin(f * 0.05 + i) * 12, y, r, r), "rgba(255,250,230,0.85)", 2.5);
      flat(ctx, (c) => ellipsePath(c, x - r * 0.3, y - r * 0.3, r * 0.25, r * 0.2), "#ffffff");
    }
    for (let i = 0; i < 40; i++) {
      const x = (i * 149 + f * 1.5) % 1920;
      const y = (i * 83 + f * (2 + (i % 3))) % 1080;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f * 0.05 + i);
      flat(ctx, (c) => c.rect(-6, -3, 12, 6), ["#b8323a", "#86e4e0", "#f3e6c8", "#5fa04e"][i % 4]);
      ctx.restore();
    }
    text(ctx, "11:47 PM", 960, 500, 120, F.display, { align: "center", color: "#f3e6c8", outline: 16 });
    text(ctx, "Thirteen minutes to midnight. Lucy's somewhere in this crowd.", 960, 590, 40, F.hand, { align: "center", color: INK });
    ctx.restore();
  }
  if (pull > 0.4) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (pull - 0.4) * 3);
    panel(ctx, 700, 760, 520, 250);
    lettering(ctx, A, "letter-berties", 740, 776, 200);
    ctx.restore();
  }
  text(ctx, "ENTER to skip", 1890, 1060, 26, F.hand, { align: "right", color: "#f3e6c8", outline: 5 });
}

export function drawBossCard(ctx: Ctx, g: GameState, A: Assets, F: Fonts, time: number) {
  parchmentBg(ctx);
  const slide = Math.min(1, g.sf / 30);
  drawBertieCutout(ctx, A, "crossed", 600 + (1 - slide) * -400, 1000, 520, false, Math.sin(time * 0.06) * 0.01);
  contactShadow(ctx, 600, 1000, 150, 20);
  lettering(ctx, A, "letter-bertie", 1000, 260, 200);
  text(ctx, "Level 1 boss · the bartender", 1010, 520, 46, F.hand, {});
  text(ctx, "\"Last call, pal. You're cut off.\"", 1010, 600, 52, F.hand, { color: "#6e2430" });
  text(ctx, "Catch his bottles with the towel and send 'em back.", 1010, 700, 34, F.hand, {});
  text(ctx, "Jump the low glass and the sliding shaker.", 1010, 748, 32, F.hand, {});
  text(ctx, "Hit him hard when he crosses his arms.", 1010, 792, 32, F.hand, {});
  if (g.sf > 45) text(ctx, "PRESS ENTER", 1010, 880, 40, F.hand, { color: "#6e2430" });
}

function trashCan(ctx: Ctx, x: number, y: number, s: number, lidOpen: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  inked(ctx, (c) => blobPath(c, [[-80, 0], [80, 0], [92, -200], [-92, -200]], 0.05), "#8e9290", 4);
  for (const lx of [-50, -15, 20, 55]) line(ctx, (c) => {
    c.moveTo(lx, -10);
    c.lineTo(lx * 1.12, -190);
  }, 3, "#5f6361");
  flat(ctx, (c) => c.rect(-90, -150, 180, 12), "#6f7371");
  ctx.save();
  ctx.translate(-96, -204);
  ctx.rotate(-lidOpen);
  inked(ctx, (c) => blobPath(c, [[0, 0], [192, 0], [186, -22], [6, -22]], 0.05), "#9a9e9c", 4);
  inked(ctx, (c) => ellipsePath(c, 96, -30, 22, 9), "#9a9e9c", 3);
  ctx.restore();
  ctx.restore();
}

export function drawFinisher(ctx: Ctx, g: GameState, A: Assets, F: Fonts, time: number) {
  const f = g.sf;
  if (g.result !== "fatal") {
    drawBossStage(ctx, A, time, 59);
    const fall = Math.min(1, f / 40);
    ctx.save();
    ctx.translate(1300, 900);
    ctx.rotate(fall * 1.45);
    drawBertieCutout(ctx, A, "crossed", 0, 0, 480, false);
    ctx.restore();
    text(ctx, "K.O.!", 960, 360, 160, F.display, { align: "center", color: "#f2c14e", outline: 20 });
    text(ctx, "Out cold. (Next time: → → J for the real finisher)", 960, 470, 40, F.hand, { align: "center", color: "#f3e6c8", outline: 7 });
    return;
  }
  // FATALITY: "LAST CALL" — three comic panels (GDD: crammed ass-first into a trash can,
  // folded like an accordion, wheeled out to the alley, ears poking out).
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 1920, 1080);
  const panels = [
    { x: 30, start: 0 },
    { x: 660, start: 120 },
    { x: 1290, start: 250 },
  ];
  panels.forEach((pn, i) => {
    if (f < pn.start) return;
    const lf = f - pn.start;
    ctx.save();
    ctx.beginPath();
    ctx.rect(pn.x, 120, 600, 780);
    ctx.clip();
    ctx.fillStyle = i === 2 ? "#2a2f3d" : PARCHMENT.base;
    ctx.fillRect(pn.x, 120, 600, 780);
    if (i === 0) {
      // Sonny squares up (plate cutout; not on screen with the code rig in this scene)
      const img = A["sonny-bowl.png"];
      if (img) ctx.drawImage(img, pn.x + 20, 420, img.width * 0.85, img.height * 0.85);
      drawBertieCutout(ctx, A, "juggle", pn.x + 480, 860, 420, true, 0, -0.2 - Math.min(0.3, lf * 0.01));
      text(ctx, "LAST CALL!", pn.x + 300, 230, 70, F.display, { align: "center", color: "#b8323a", outline: 10 });
    } else if (i === 1) {
      trashCan(ctx, pn.x + 300, 870, 1.5, 1.1);
      const squash = Math.min(1, lf / 70);
      ctx.save();
      ctx.translate(pn.x + 300, 600 + squash * 120);
      ctx.rotate(Math.PI);
      drawBertieCutout(ctx, A, "crossed", 0, 0, 420 * (1 - squash * 0.55), false, squash * 0.25);
      ctx.restore();
      trashCan(ctx, pn.x + 300, 870, 1.5, 1.1);
      for (let k = 0; k < 5; k++) line(ctx, (c) => {
        c.moveTo(pn.x + 150 + k * 70, 300);
        c.lineTo(pn.x + 160 + k * 70, 360);
      }, 4, INK);
      text(ctx, "SCRUNCH!", pn.x + 300, 250, 72, F.display, { align: "center", color: "#f2c14e", outline: 10 });
    } else {
      // alley at night; can wheeled out, little round ears poking out (plate crop)
      ctx.fillStyle = "#3d2a24";
      ctx.fillRect(pn.x, 640, 600, 260);
      const roll = Math.min(1, lf / 90);
      const cx = pn.x + 80 + roll * 280;
      const ears = A["bertie-ears.png"];
      if (ears) ctx.drawImage(ears, cx - ears.width * 0.45, 900 - 300 * 1.2 - ears.height * 0.55, ears.width * 0.9, ears.height * 0.9);
      trashCan(ctx, cx, 900, 1.2, 0);
      for (const wx of [-60, 60]) inked(ctx, (c) => ellipsePath(c, cx + wx, 900, 16, 16), "#2b2420", 3);
      text(ctx, "...and stay out.", pn.x + 300, 230, 56, F.hand, { align: "center", color: "#f3e6c8", outline: 8 });
    }
    ctx.restore();
    ctx.strokeStyle = PARCHMENT.light;
    ctx.lineWidth = 8;
    ctx.strokeRect(pn.x, 120, 600, 780);
  });
  if (f > 330) text(ctx, "FATALITY", 960, 1010, 110, F.display, { align: "center", color: "#b8323a", outline: 14 });
  void FATAL_FRAMES;
}

export function drawResults(ctx: Ctx, g: GameState, A: Assets, F: Fonts) {
  parchmentBg(ctx);
  lettering(ctx, A, "letter-berties", 120, 80, 220);
  const img = A["sonny-rear.png"];
  if (img) ctx.drawImage(img, 1500, 420, img.width * 1.2, img.height * 1.2);
  panel(ctx, 160, 360, 1100, 560);
  const secs = Math.round(g.stats.frames / 60);
  const rows: [string, string][] = [
    ["SCORE", String(g.score.score)],
    ["BEST", String(Math.max(g.save.bestScore, g.score.score))],
    ["WAITRESSES K.O.'D", String(g.stats.kills)],
    ["CATCHES (PERFECT)", `${g.stats.catches} (${g.stats.perfects})`],
    ["FINISHER", g.result === "fatal" ? "FATALITY — LAST CALL" : "K.O."],
    ["TIME", `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`],
  ];
  rows.forEach(([a, b], i) => {
    text(ctx, a, 220, 450 + i * 72, 44, F.hand, {});
    text(ctx, b, 1200, 450 + i * 72, 44, F.hand, { align: "right", color: "#6e2430" });
  });
  if (g.sf > 40) text(ctx, "PRESS ENTER", 710, 980, 44, F.hand, { align: "center", color: "#6e2430" });
}

export function drawNext(ctx: Ctx, g: GameState, A: Assets, F: Fonts, time: number) {
  ctx.fillStyle = "#1f1a24";
  ctx.fillRect(0, 0, 1920, 1080);
  const lucy = A["lucy-rear.png"];
  const run = Math.min(1, g.sf / 200);
  if (lucy) {
    ctx.save();
    ctx.globalAlpha = 1 - run * 0.6;
    ctx.drawImage(lucy, 1300 + run * 300, 420 + Math.sin(time * 0.2) * 4, lucy.width * 1.1, lucy.height * 1.1);
    ctx.restore();
  }
  text(ctx, "SHE KEEPS RUNNING.", 160, 380, 90, F.display, { color: "#f3e6c8", outline: 12 });
  text(ctx, "YOU KEEP FOLLOWING.", 160, 490, 90, F.display, { color: "#d6a13f", outline: 12 });
  text(ctx, `NEXT: ${LEVEL.nextTitle}`, 160, 640, 54, F.hand, { color: "#f3e6c8" });
  text(ctx, "Coming in the next build (Phase 2: all levels and bosses).", 160, 700, 36, F.hand, { color: "#86e4e0" });
  if (g.sf > 40) text(ctx, "PRESS ENTER FOR THE TITLE", 160, 860, 40, F.hand, { color: "#f3e6c8" });
}

export function drawDown(ctx: Ctx, g: GameState, F: Fonts) {
  ctx.fillStyle = "rgba(20,10,4,0.6)";
  ctx.fillRect(0, 0, 1920, 1080);
  text(ctx, "SONNY'S DOWN!", 960, 470, 120, F.display, { align: "center", color: "#f3e6c8", outline: 16 });
  text(ctx, `${g.lives} ${g.lives === 1 ? "LIFE" : "LIVES"} LEFT · back to the checkpoint`, 960, 560, 44, F.hand, { align: "center", color: "#f3e6c8", outline: 7 });
}

export function drawGameOver(ctx: Ctx, g: GameState, F: Fonts) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, 1920, 1080);
  text(ctx, "GAME OVER", 960, 330, 150, F.display, { align: "center", color: "#b8323a", outline: 16 });
  text(ctx, "The band plays on without you.", 960, 420, 44, F.hand, { align: "center", color: "#f3e6c8" });
  menu(ctx, F, gameoverItems(), g.menu, 960, 600, 560);
  void ROOM;
}
