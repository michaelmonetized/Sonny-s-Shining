/**
 * World Map screen (GDD Part 3): Noir city & harbor silhouette with dotted route line,
 * wreckage marks on cleared stops, clock advancing 11:47 PM -> Dawn, and giggling Lucy at next stop.
 * Strict flat-cel + crisp #0d0a07 ink (zero shadowBlur).
 */
import { CAMPAIGN, getStage } from "../data/campaign";
import type { Assets } from "../engine/assets";
import type { GameState } from "../logic/game";
import { label, panel, text, type Fonts } from "./hud";
import { blobPath, ellipsePath, flat, inked, line, type Ctx } from "./ink";
import { INK, PARCHMENT } from "./palette";

export function drawMap(ctx: Ctx, g: GameState, A: Assets, F: Fonts, time: number) {
  const cur = getStage(g.stageIndex);

  // Deep noir indigo night sky -> harbor water band on right
  ctx.fillStyle = "#1c1a2a";
  ctx.fillRect(0, 0, 1920, 1080);
  flat(ctx, (c) => c.rect(1460, 0, 460, 1080), "#17263c");

  // Full moon placed cleanly in the night sky (clear of x=1460 harbor seam and late-stage nodes)
  inked(ctx, (c) => ellipsePath(c, 1340, 126, 62, 62), PARCHMENT.light, 3.5);

  // Flat-cel skyline silhouettes across the city blocks
  const buildings: [number, number, number, number][] = [
    [60, 560, 180, 420],
    [250, 480, 160, 500],
    [430, 320, 170, 660],
    [630, 220, 180, 760],
    [840, 350, 190, 630],
    [1050, 510, 170, 470],
    [1240, 420, 210, 560],
  ];
  for (const [bx, by, bw, bh] of buildings) {
    inked(ctx, (c) => c.rect(bx, by, bw, bh), "#12101a", 4);
    for (let wy = by + 34; wy < by + bh - 80; wy += 52) {
      for (let wx = bx + 24; wx < bx + bw - 34; wx += 42) {
        if ((wx + wy) % 7 < 3) flat(ctx, (c) => c.rect(wx, wy, 20, 26), "#d6a13f");
      }
    }
  }

  // Dotted route line tracing Sonny's journey through the city (solid gold up to current, dashed parchment ahead)
  for (let i = 0; i < CAMPAIGN.length - 1; i++) {
    const a = CAMPAIGN[i];
    const b = CAMPAIGN[i + 1];
    const done = i < g.stageIndex;
    ctx.save();
    ctx.strokeStyle = done ? "#f2c14e" : "rgba(243,230,200,0.4)";
    ctx.lineWidth = done ? 7 : 5;
    ctx.setLineDash(done ? [] : [14, 14]);
    ctx.beginPath();
    ctx.moveTo(a.mapX, a.mapY);
    ctx.lineTo(b.mapX, b.mapY);
    ctx.stroke();
    ctx.restore();
  }

  // Map location nodes
  for (const st of CAMPAIGN) {
    const cleared = g.save.clearedStages.includes(st.id) || st.index < g.stageIndex;
    const active = st.index === g.stageIndex;
    const r = active ? 28 + Math.sin(time * 0.14) * 3 : 20;
    inked(
      ctx,
      (c) => ellipsePath(c, st.mapX, st.mapY, r, r),
      active ? "#f2c14e" : cleared ? "#b8323a" : "#3a3548",
      4,
    );
    if (cleared && !active) {
      // Crisp X wreckage mark on cleared stops
      line(ctx, (c) => {
        c.moveTo(st.mapX - 9, st.mapY - 9);
        c.lineTo(st.mapX + 9, st.mapY + 9);
        c.moveTo(st.mapX + 9, st.mapY - 9);
        c.lineTo(st.mapX - 9, st.mapY + 9);
      }, 3.5, PARCHMENT.light);
    } else if (active) {
      flat(ctx, (c) => ellipsePath(c, st.mapX, st.mapY, 9, 9), INK);
    }
    text(ctx, st.shortTitle, st.mapX, st.mapY + (st.index % 2 === 0 ? 48 : -34), 24, F.hand, {
      align: "center",
      color: active ? "#f2c14e" : PARCHMENT.light,
      outline: 6,
    });
  }

  // Lucy's canonical cutout taunting beside the active destination with floating music notes
  // Flips to the left of eastern nodes so she never covers LABYRINTH, node labels, moon, or bottom banner
  const lucy = A["lucy-rear.png"] ?? A["lucy-front.png"];
  if (lucy) {
    const flipLeft = cur.mapX > 1520;
    const lx = Math.max(120, Math.min(1800, cur.mapX + (flipLeft ? -86 : 86)));
    const ly = Math.max(240, Math.min(845, cur.mapY - 12));
    const h = 186;
    const w = (lucy.width / lucy.height) * h;
    ctx.drawImage(lucy, lx - w / 2, ly - h + Math.sin(time * 0.12) * 5, w, h);
    const noteX = flipLeft ? lx - 56 : lx + 48;
    text(ctx, "♪", noteX, ly - h + 26 + Math.sin(time * 0.16) * 8, 38, F.display, { color: "#f2c14e", outline: 5 });
  }

  // Header & Bottom Destination Banner
  panel(ctx, 40, 32, 620, 96);
  text(ctx, `NEW YEAR'S NIGHT · ${cur.clock}`, 350, 92, 32, F.hand, {
    align: "center",
    color: "#6e2430",
    maxWidth: 580,
  });

  panel(ctx, 260, 888, 1400, 152);
  text(ctx, `NEXT STOP: ${cur.title}`, 960, 946, 52, F.display, { align: "center", color: "#6e2430" });
  text(ctx, cur.introSub, 960, 992, 28, F.hand, { align: "center" });
  if (g.sf > 30) {
    text(ctx, `[${label("confirm")}] ENTER   ·   [${label("back")}] TITLE`, 960, 1028, 28, F.hand, {
      align: "center",
      color: "#6e2430",
    });
  }
  void blobPath;
}
