/**
 * World Map screen (GDD Part 3): Painted 1935 New Year's Eve City & Harbor World Map (`shell-map-bg`),
 * dotted gold/parchment route line, hand-inked wreckage X stamps (`ui_map_wreck`), golden Art Deco
 * compass pin (`ui_map_pin_active`), painted stage medallions (`med_*`), and animated giggling Lucy
 * (`lucy_giggle`) + floating music notes (`ui_music_note`) at the next destination.
 * Strictly pause-safe (`animTick`), 0 Hz static under `reducedFlashing` (painted & fallback), zero legacy cutouts!
 */
import { CAMPAIGN, getStage } from "../data/campaign";
import type { Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { GameState } from "../logic/game";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { label, panel, text, type Fonts } from "./hud";
import { ellipsePath, flat, inked, line, type Ctx } from "./ink";
import { INK, PARCHMENT } from "./palette";

export function drawMap(
  ctx: Ctx,
  g: GameState,
  A: Assets,
  F: Fonts,
  animTick: number,
  overhaul?: OverhaulImages,
) {
  const cur = getStage(g.stageIndex);
  const reduced = g.save.settings.reducedFlashing;
  const mapImg = overhaul?.["shell-map-bg"];

  if (mapImg) {
    // Full-bleed painted 1935 New Year's Eve City & Harbor World Map (1440x810 scaled cleanly to 1920x1080)
    ctx.drawImage(mapImg, 0, 0, 1920, 1080);
    // Subtle dark readability glaze so route lines, medallions, pins & white labels pop sharply
    ctx.fillStyle = "rgba(12, 10, 18, 0.24)";
    ctx.fillRect(0, 0, 1920, 1080);
  } else {
    // Graceful procedural cel fallback while shared overhaul atlases finish post-gate decode
    ctx.fillStyle = "#1c1a2a";
    ctx.fillRect(0, 0, 1920, 1080);
    flat(ctx, (c) => c.rect(1460, 0, 460, 1080), "#17263c");
    inked(ctx, (c) => ellipsePath(c, 1340, 126, 62, 62), PARCHMENT.light, 3.5);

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
  }

  // Dotted route line tracing Sonny's journey through the city (solid gold up to current, dashed parchment ahead)
  for (let i = 0; i < CAMPAIGN.length - 1; i++) {
    const a = CAMPAIGN[i];
    const b = CAMPAIGN[i + 1];
    const done = i < g.stageIndex;
    ctx.save();
    // Subtle ink shadow under route line for legibility over painted buildings & moonlit water
    ctx.strokeStyle = "rgba(13, 10, 7, 0.72)";
    ctx.lineWidth = done ? 11 : 9;
    ctx.setLineDash(done ? [] : [14, 14]);
    ctx.beginPath();
    ctx.moveTo(a.mapX, a.mapY);
    ctx.lineTo(b.mapX, b.mapY);
    ctx.stroke();

    ctx.strokeStyle = done ? "#f2c14e" : "rgba(243,230,200,0.72)";
    ctx.lineWidth = done ? 6 : 4.5;
    ctx.stroke();
    ctx.restore();
  }

  // Map location nodes (painted circular medallions + golden active compass pin + crimson wreckage X stamps)
  const hasUi = Boolean(overhaul?.["shell-ui"]);
  const activePulse = reduced ? 1 : 1 + Math.sin(animTick * 0.12) * 0.08;

  for (const st of CAMPAIGN) {
    const cleared = g.save.clearedStages.includes(st.id) || st.index < g.stageIndex;
    const active = st.index === g.stageIndex;

    if (hasUi) {
      if (active) {
        drawOverhaulFrame(ctx, overhaul, "shell-ui", "ui_map_pin_active", st.mapX, st.mapY, {
          height: 82 * activePulse,
          allowMirror: false,
        });
        drawOverhaulFrame(ctx, overhaul, "shell-ui", `med_${st.id}`, st.mapX, st.mapY, {
          height: 58,
          allowMirror: false,
        });
      } else if (cleared) {
        drawOverhaulFrame(ctx, overhaul, "shell-ui", `med_${st.id}`, st.mapX, st.mapY, {
          height: 52,
          alpha: 0.78,
          allowMirror: false,
        });
        drawOverhaulFrame(ctx, overhaul, "shell-ui", "ui_map_wreck", st.mapX, st.mapY, {
          height: 54,
          allowMirror: false,
        });
      } else {
        drawOverhaulFrame(ctx, overhaul, "shell-ui", `med_${st.id}`, st.mapX, st.mapY, {
          height: 48,
          alpha: 0.88,
          allowMirror: false,
        });
      }
    } else {
      const r = active ? 28 * activePulse : 20;
      inked(
        ctx,
        (c) => ellipsePath(c, st.mapX, st.mapY, r, r),
        active ? "#f2c14e" : cleared ? "#b8323a" : "#3a3548",
        4,
      );
      if (cleared && !active) {
        line(ctx, (c) => {
          c.moveTo(st.mapX - 9, st.mapY - 9);
          c.lineTo(st.mapX + 9, st.mapY + 9);
          c.moveTo(st.mapX + 9, st.mapY - 9);
          c.lineTo(st.mapX - 9, st.mapY + 9);
        }, 3.5, PARCHMENT.light);
      } else if (active) {
        flat(ctx, (c) => ellipsePath(c, st.mapX, st.mapY, 9, 9), INK);
      }
    }

    text(ctx, st.shortTitle, st.mapX, st.mapY + (st.index % 2 === 0 ? 54 : -42), 24, F.hand, {
      align: "center",
      color: active ? "#f2c14e" : PARCHMENT.light,
      outline: 6,
    });
  }

  // Animated hand-inked Lucy taunting beside the active destination with floating music notes!
  // Flips to the left of eastern nodes so she never covers LABYRINTH, node labels, moon, or bottom banner.
  const flipLeft = cur.mapX > 1500;
  const lx = Math.max(120, Math.min(1800, cur.mapX + (flipLeft ? -92 : 92)));
  const ly = Math.max(240, Math.min(845, cur.mapY + 34));
  const bob = reduced ? 0 : Math.sin(animTick * 0.1) * 4;
  const noteBob = reduced ? 0 : Math.sin(animTick * 0.14) * 6;
  const noteX = flipLeft ? lx - 58 : lx + 56;

  if (overhaul?.["lucy-actors"]) {
    drawOverhaulClip(ctx, overhaul, "lucy_giggle", reduced ? 0 : animTick, lx, ly + bob, {
      height: 184,
      mirror: false,
    });
    if (hasUi) {
      drawOverhaulFrame(ctx, overhaul, "shell-ui", "ui_music_note", noteX, ly - 150 + noteBob, {
        height: 46,
        allowMirror: false,
      });
    } else {
      text(ctx, "♪", noteX, ly - 144 + noteBob, 38, F.display, { color: "#f2c14e", outline: 5 });
    }
  } else {
    // Graceful non-cutout fallback cue while lucy-actors decodes
    text(ctx, "♪", noteX, ly - 144 + noteBob, 38, F.display, { color: "#f2c14e", outline: 5 });
  }

  // Header & Bottom Destination Banner (painted Art Deco plaques)
  panel(ctx, 40, 32, 620, 96, PARCHMENT.light, overhaul);
  text(ctx, `NEW YEAR'S NIGHT · ${cur.clock}`, 350, 92, 32, F.hand, {
    align: "center",
    color: "#6e2430",
    maxWidth: 580,
  });

  panel(ctx, 260, 888, 1400, 152, PARCHMENT.light, overhaul);
  text(ctx, `NEXT STOP: ${cur.title}`, 960, 946, 50, F.display, {
    align: "center",
    color: "#6e2430",
    maxWidth: 1260,
  });
  text(ctx, cur.introSub, 960, 992, 28, F.hand, { align: "center", maxWidth: 1280 });
  if (g.sf > 30) {
    text(ctx, `[${label("confirm")}] ENTER   ·   [${label("back")}] TITLE`, 960, 1028, 28, F.hand, {
      align: "center",
      color: "#6e2430",
    });
  }
  void A;
}
