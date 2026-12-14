/**
 * Post-Kewpie Labyrinth (4 surreal non-combat below-deck rooms) + New Year's Day Dawn Stern Ending cutscene.
 * - Overhauled with 100% painted 1930s gouache room walls, seamless below-deck parquet & crimson runner floor,
 *   painted Y-sorted props, solid-sclera tracking masks, deterministic pause-safe Lucy doorway cameos
 *   (synchronized with Room 3's giggle event!), painted Dawn Ending plate + wooden fishing boat + Lucy at helm,
 *   teak stern deck railing, and Sonny's static rear overhaul pose (`sonny_idle_back_0`).
 * - Strictly pause-safe (`animTick`, never raw `time`) and 0 Hz static under `reducedFlashing` on both painted & fallback paths.
 */
import type { Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { ENDING_FRAMES, type GameState } from "../logic/game";
import { LABYRINTH_D, LABYRINTH_ROOMS, LABYRINTH_WALL, type LabyrinthState } from "../logic/labyrinth";
import { FLOOR_SY } from "../logic/projection";
import { label, panel, text, type Fonts } from "./hud";
import { blobPath, contactShadow, ellipsePath, flat, inked, line, type Ctx } from "./ink";
import {
  drawDawnEndingScene,
  drawLabyrinthDroppedGlove,
  drawLabyrinthForegroundOverlay,
  drawLabyrinthLucyCameo,
  drawLabyrinthMasks,
  drawLabyrinthProp,
  drawLabyrinthRoomBackdrop,
  LABYRINTH_MIRROR_RECTS,
} from "./labyrinthLayer";
import { INK, PARCHMENT } from "./palette";
import { drawBoothBack, drawBoothFront, drawPillar, drawPinRack, drawTableBack, drawTableFront } from "./props";
import { sonnyLook } from "./roomView";
import { drawSonny } from "./sonny";
import type { LocomotionVisualState } from "./locomotionVisual";
import { computeSonnyBbox, drawSonnyOverhaul, selectSonnyClip, type SonnyDebugCollector } from "./sonnySprite";

const SONNY_H = 210;

export function drawLabyrinth(
  ctx: Ctx,
  g: GameState,
  s: LabyrinthState,
  F: Fonts,
  animTick: number,
  overhaul?: OverhaulImages,
  loco?: LocomotionVisualState,
  sonnyDebug?: SonnyDebugCollector,
) {
  const room = LABYRINTH_ROOMS[s.roomIndex];
  const sy = (y: number) => LABYRINTH_WALL + y * FLOOR_SY - 60;
  const horizon = sy(0);
  const reduced = g.save.settings.reducedFlashing;
  const paintedBg = drawLabyrinthRoomBackdrop(ctx, overhaul, room.kind, horizon, animTick, reduced);

  if (!paintedBg) {
    // Procedural cel fallback when overhaul atlases are absent
    const wallBg =
      room.kind === "mirror"
        ? "#2b2530"
        : room.kind === "mask"
          ? "#2a2328"
          : room.kind === "red"
            ? "#5c1420"
            : "#2e2a24";
    const floorBg =
      room.kind === "mirror"
        ? "#3f3746"
        : room.kind === "mask"
          ? "#42383e"
          : room.kind === "red"
            ? "#721d2b"
            : "#4d4336";

    ctx.fillStyle = wallBg;
    ctx.fillRect(0, 0, 1920, 1080);
    inked(ctx, (c) => c.rect(0, 0, 1920, 48), "#1c181d", 4);

    const isFinalDoor = s.roomIndex === LABYRINTH_ROOMS.length - 1;
    inked(ctx, (c) => c.rect(820, horizon - 290, 280, 290), isFinalDoor ? "#f3d58a" : "#151218", 5);
    inked(ctx, (c) => c.rect(804, horizon - 306, 312, 22), "#d6a13f", 4);
    if (isFinalDoor) {
      flat(ctx, (c) => c.rect(830, horizon - 280, 260, 120), "#f2b866");
      text(ctx, "STERN DECK", 960, horizon - 322, 30, F.hand, { align: "center", color: "#f3e6c8", outline: 5 });
    }

    if (room.kind === "red") {
      for (const rx of [260, 1360]) {
        inked(ctx, (c) => c.rect(rx, horizon - 300, 300, 220), "#3b0c14", 4);
        inked(ctx, (c) => ellipsePath(c, rx + 150, horizon - 190, 56, 70), "#8a2232", 3);
      }
    } else if (room.kind === "collection") {
      for (const tx of [240, 1340]) {
        inked(ctx, (c) => c.rect(tx, horizon - 300, 340, 240), "#4a3322", 4);
        inked(ctx, (c) => c.rect(tx + 16, horizon - 284, 308, 208), "#6e878e", 3);
        for (let k = 0; k < 3; k++) {
          const cx = tx + 72 + k * 96;
          inked(ctx, (c) => blobPath(c, [[cx - 22, horizon - 230], [cx + 22, horizon - 230], [cx + 12, horizon - 175], [cx - 12, horizon - 175]], 0.2), "#f2c14e", 3);
          inked(ctx, (c) => c.rect(cx - 16, horizon - 175, 32, 16), "#2b2420", 2.5);
        }
      }
    }

    ctx.fillStyle = floorBg;
    ctx.fillRect(0, horizon, 1920, 1080 - horizon);
    inked(ctx, (c) => c.rect(820, horizon, 280, LABYRINTH_D * FLOOR_SY), "#7c2532", 4);
    line(ctx, (c) => {
      c.moveTo(0, horizon);
      c.lineTo(1920, horizon);
    }, 4, INK);
  }

  // Room-specific interactive wall features (live Sonny mirror reflections & live tracking theatrical masks)
  if (room.kind === "mirror") {
    const walkAct = s.moving ? "walk" : "idle";
    const mirrorRects = paintedBg
      ? LABYRINTH_MIRROR_RECTS
      : ([
          { x: 296, y: horizon - 294, w: 268, h: 238 },
          { x: 1356, y: horizon - 294, w: 268, h: 238 },
        ] as const);

    for (const mr of mirrorRects) {
      if (!paintedBg) {
        inked(ctx, (c) => c.rect(mr.x - 16, mr.y - 16, mr.w + 32, mr.h + 32), "#d6a13f", 5);
        inked(ctx, (c) => c.rect(mr.x - 2, mr.y - 2, mr.w + 4, mr.h + 4), "#9ab0b4", 3);
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(mr.x, mr.y, mr.w, mr.h);
      ctx.clip();
      ctx.globalAlpha = 0.62;
      const rx = mr.x + mr.w * 0.5 + (s.x - 960) * 0.18;
      const feetY = mr.y + mr.h - 14;
      if (
        !drawSonnyOverhaul(ctx, overhaul, rx, feetY, {
          view: "front",
          dir: 1,
          action: walkAct,
          sf: 0,
          walkT: s.walkT,
          animTick,
          height: 182,
          stridePxPerTick: 5.4,
        })
      ) {
        drawSonny(ctx, rx, feetY, {
          view: "front",
          dir: 1,
          action: walkAct,
          phase: s.walkT * 0.055,
          t: 0,
          time: animTick,
          height: 182,
        });
      }
      ctx.restore();
    }
  } else if (room.kind === "mask") {
    if (!drawLabyrinthMasks(ctx, overhaul, s.x)) {
      const lookX = Math.max(-6, Math.min(6, (s.x - 960) / 110));
      for (const mx of [260, 480, 680, 1240, 1440, 1660]) {
        for (const my of [horizon - 270, horizon - 140]) {
          inked(ctx, (c) => ellipsePath(c, mx, my, 46, 54), PARCHMENT.light, 4);
          for (const ex of [-16, 16]) {
            inked(ctx, (c) => ellipsePath(c, mx + ex, my - 10, 10, 12), "#ffffff", 2);
            flat(ctx, (c) => ellipsePath(c, mx + ex + lookX, my - 8, 5, 6), INK);
          }
          line(ctx, (c) => {
            c.moveTo(mx - 18, my + 20);
            c.quadraticCurveTo(mx, my + ((mx + my) % 2 === 0 ? 32 : 8), mx + 18, my + 20);
          }, 3, INK);
        }
      }
    }
  }

  // Dropped white opera glove in Room 3/4 (The Red Room)
  if (room.kind === "red") {
    if (!drawLabyrinthDroppedGlove(ctx, overhaul, 970, sy(420), animTick, reduced)) {
      inked(ctx, (c) => blobPath(c, [[940, sy(420)], [990, sy(406)], [1002, sy(422)], [950, sy(434)]], 0.3), "#fbf8f0", 3);
    }
  }

  // Animated Lucy doorway cameo (Room 3/4 s.roomIndex===2 giggle-synced escape + Mirror/Collection glimpses)
  drawLabyrinthLucyCameo(ctx, overhaul, s.roomIndex, s.roomFrames, horizon);

  // Depth-sorted obstacles + Sonny
  const drawables: { y: number; draw: () => void }[] = [];
  for (const o of room.obstacles) {
    if (o.kind === "pillar") {
      drawables.push({
        y: o.y,
        draw: () => {
          if (!drawLabyrinthProp(ctx, overhaul, "pillar", o.x, sy(o.y), { r: o.r })) {
            drawPillar(ctx, o.x, sy(o.y), o.r ?? 44);
          }
        },
      });
    } else if (o.kind === "table") {
      drawables.push({
        y: o.y,
        draw: () => {
          if (!drawLabyrinthProp(ctx, overhaul, "table", o.x, sy(o.y), { r: o.r })) {
            drawTableBack(ctx, o.x, sy(o.y));
            drawTableFront(ctx, o.x, sy(o.y), reduced ? 0 : animTick, o.x);
          }
        },
      });
    } else if (o.kind === "booth") {
      drawables.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          if (!drawLabyrinthProp(ctx, overhaul, "booth", o.x, sy(o.y + (o.h ?? 0)), { w: o.w })) {
            drawBoothBack(ctx, o.x, sy(o.y + 20), o.w ?? 180, 0);
            drawBoothFront(ctx, o.x, sy(o.y + (o.h ?? 0)), o.w ?? 180);
          }
        },
      });
    } else if (o.kind === "pinRack") {
      drawables.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          if (!drawLabyrinthProp(ctx, overhaul, "pinRack", o.x, sy(o.y + (o.h ?? 0)), { w: o.w })) {
            drawPinRack(ctx, o.x, sy(o.y + (o.h ?? 0)), o.w ?? 180);
          }
        },
      });
    }
  }

  drawables.push({
    y: s.y,
    draw: () => {
      const look = sonnyLook(s.facing);
      const walkAct = s.moving ? "walk" : "idle";
      const feetY = sy(s.y);
      contactShadow(ctx, s.x, feetY, 40, 11);
      const resolvedPose = loco?.active && loco.playRef === s ? loco.displayed : null;
      const sonnyOpts = {
        view: look.view,
        dir: look.dir,
        action: walkAct as "walk" | "idle",
        sf: 0,
        walkT: s.walkT,
        animTick,
        height: SONNY_H,
        stridePxPerTick: 5.4,
        resolvedPose,
      };
      if (sonnyDebug) {
        const sel = selectSonnyClip(sonnyOpts);
        const info = computeSonnyBbox(sel.clipId, sel.tick, s.x, feetY, SONNY_H, sel.mirror);
        sonnyDebug.sample = {
          feetX: s.x,
          feetY,
          bbox: info.bbox,
          clipId: sel.clipId,
          frameId: info.frameId,
          tick: sel.tick,
          mirror: info.mirror,
          facing: s.facing,
          state: walkAct,
          action: walkAct,
          simFrame: g.frame,
          animTick,
          walkT: s.walkT,
          vx: s.vx,
          vy: s.vy,
          invuln: 0,
          hitstop: 0,
        };
      }
      if (!drawSonnyOverhaul(ctx, overhaul, s.x, feetY, sonnyOpts)) {
        drawSonny(ctx, s.x, feetY, {
          view: look.view,
          dir: look.dir,
          action: walkAct,
          phase: s.walkT * 0.055,
          t: 0,
          time: animTick,
          height: SONNY_H,
        });
      }
    },
  });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Layer 2 below-deck velvet/brass corner framing
  drawLabyrinthForegroundOverlay(ctx, overhaul);

  // Sleek room header plaque (y=10..96 + 8px bleed = 104, strictly clear above Collection's "STERN DECK" plaque!)
  panel(ctx, 510, 10, 900, 86, PARCHMENT.light, overhaul);
  text(ctx, `${room.title}  (${s.roomIndex + 1}/4)`, 960, 50, 38, F.display, { align: "center", color: "#6e2430" });
  text(ctx, room.caption, 960, 82, 23, F.hand, { align: "center", maxWidth: 850 });

  panel(ctx, 640, 984, 640, 66, PARCHMENT.light, overhaul);
  text(ctx, "Walk through the doorway ahead", 960, 1028, 32, F.hand, { align: "center", color: "#6e2430" });
}

/** Dawn Stern Ending cutscene (SCRIPT Scenes 22-23): Sonny alone at dawn as Lucy's fishing boat departs. */
export function drawEnding(
  ctx: Ctx,
  g: GameState,
  A: Assets,
  F: Fonts,
  animTick: number,
  overhaul?: OverhaulImages,
) {
  const f = g.sf;
  const fade = Math.min(1, f / 60);
  const reduced = g.save.settings.reducedFlashing;

  if (!drawDawnEndingScene(ctx, overhaul, f, animTick, reduced)) {
    // Procedural cel fallback when overhaul atlases are absent (0 Hz static shimmer when reducedFlashing ON!)
    const sky = ctx.createLinearGradient(0, 0, 0, 620);
    sky.addColorStop(0, "#4c5c7a");
    sky.addColorStop(0.55, "#d88c58");
    sky.addColorStop(1, "#f3d58a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1920, 620);

    inked(ctx, (c) => ellipsePath(c, 960, 560, 150, 150), "#f6d78a", 4);

    ctx.fillStyle = "#3c5870";
    ctx.fillRect(0, 560, 1920, 520);
    for (let i = 0; i < 8; i++) {
      const wy = 600 + i * 44;
      const sw = reduced ? 0 : Math.sin(animTick * 0.04 + i) * 18;
      flat(ctx, (c) => c.rect(760 + sw, wy, 400 - i * 24, 6), "rgba(246,215,138,0.45)");
    }

    const sail = Math.min(1, f / 440);
    const bx = 980 + sail * 420;
    const by = 640 - sail * 64;
    const bs = 1 - sail * 0.62;
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(bs, bs);
    inked(ctx, (c) => blobPath(c, [[-68, 0], [74, 0], [56, 26], [-54, 26]], 0.12), "#efe3c6", 4);
    inked(ctx, (c) => c.rect(-18, -32, 34, 32), "#6e2430", 3);
    flat(ctx, (c) => ellipsePath(c, 4, -44, 14, 16), "#c85224");
    ctx.restore();

    inked(ctx, (c) => c.rect(0, 770, 1920, 310), "#5e3820", 5);
    inked(ctx, (c) => c.rect(0, 756, 1920, 26), "#8c5732", 4);
    for (let rx = 60; rx < 1920; rx += 140) {
      inked(ctx, (c) => c.rect(rx, 782, 16, 160), "#3f2414", 3);
    }

    // Fallback Sonny rear view using code rig (zero legacy static cutout!)
    drawSonny(ctx, 520, 1080, {
      view: "back",
      dir: 1,
      action: "idle",
      phase: 0,
      t: 0,
      time: reduced ? 0 : animTick,
      height: 410,
    });
  }

  // Title card & campaign totals fade in
  if (f > 140) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (f - 140) / 60);
    text(ctx, "SHE KEEPS RUNNING.", 960, 220, 92, F.display, { align: "center", color: "#f3e6c8", outline: 14 });
    text(ctx, "YOU KEEP FOLLOWING.", 960, 320, 92, F.display, { align: "center", color: "#f2c14e", outline: 14 });
    if (f > 260) {
      const secs = Math.round(g.stats.frames / 60);
      panel(ctx, 1040, 400, 760, 310, PARCHMENT.light, overhaul);
      text(ctx, "THE END", 1420, 476, 66, F.display, { align: "center", color: "#6e2430" });
      text(ctx, `FINAL SCORE: ${g.score.score}   ·   BEST: ${Math.max(g.save.bestScore, g.score.score)}`, 1420, 546, 34, F.hand, { align: "center" });
      text(ctx, `K.O.'S: ${g.stats.kills}   ·   CATCHES: ${g.stats.catches} (${g.stats.perfects} PERFECT)`, 1420, 598, 32, F.hand, { align: "center" });
      text(ctx, `TOTAL TIME: ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`, 1420, 650, 32, F.hand, { align: "center", color: "#6e2430" });
    }
    ctx.restore();
  }

  if (f > 90) {
    text(ctx, `[${label("confirm")}] RETURN TO TITLE`, 1880, 1054, 30, F.hand, { align: "right", color: "#f3e6c8", outline: 6 });
  }
  if (fade < 1) {
    ctx.fillStyle = `rgba(13,10,7,${(1 - fade).toFixed(3)})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }
  void A;
  void ENDING_FRAMES;
}
