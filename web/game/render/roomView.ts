/** Generalized Room-mode renderer across all 8 levels (straight-on front-facing camera). */
import { getBoss } from "../data/bosses";
import { TOWEL } from "../data/difficulty";
import { ENEMIES } from "../data/enemies";
import { getLevel } from "../data/levels";
import type { BossId } from "../data/types";
import type { AssetId, Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { GameState } from "../logic/game";
import { FLOOR_SY } from "../logic/projection";
import { dancerPositions, enemiesLeft, isSteamActive, isSteamWarning, type RoomState } from "../logic/room";
import { drawRoomBackdrop, drawRoomVignette } from "./backdrops";
import { drawBertieBar } from "./bertie";
import { getLightmap } from "./cache";
import { drawCouple, drawMusician, drawPatronBust } from "./crowd";
import { drawDesiCornice } from "./desi";
import { drawEnemy } from "./enemies";
import { drawFx, strobeAlpha, type Fx } from "./fx";
import { label, panel, playerHud, text, type Fonts } from "./hud";
import { contactShadow, ellipsePath, flat, type Ctx } from "./ink";
import { drawIvyPerch } from "./ivy";
import {
  drawLevel1Dancer,
  drawLevel1ForegroundOverlay,
  drawLevel1Musician,
  drawLevel1Patron,
  drawLevel1Prop,
  drawLevel1RoomBackdrop,
  drawWaitressOverhaul,
} from "./level1Layer";
import {
  drawKitchenRatOverhaul,
  drawLevel2ForegroundOverlay,
  drawLevel2Prop,
  drawLevel2RoomBackdrop,
} from "./level2Layer";
import {
  drawLevel3ForegroundOverlay,
  drawLevel3Prop,
  drawLevel3RoomBackdrop,
  drawTenantOverhaul,
  level3WallParallax,
} from "./level3Layer";
import {
  drawLevel4ForegroundOverlay,
  drawLevel4Prop,
  drawLevel4RoomBackdrop,
  drawPatronEnemyOverhaul,
} from "./level4Layer";
import {
  drawBouncerOverhaul,
  drawLevel5Dancer,
  drawLevel5ForegroundOverlay,
  drawLevel5Patron,
  drawLevel5Prop,
  drawLevel5RoomBackdrop,
} from "./level5Layer";
import {
  drawLevel7ForegroundOverlay,
  drawLevel7Prop,
  drawLevel7RoomBackdrop,
  drawMechanicOverhaul,
} from "./level7Layer";
import {
  drawDockerOverhaul,
  drawLevel8ForegroundOverlay,
  drawLevel8Prop,
  drawLevel8RoomBackdrop,
  level8WallParallax,
} from "./level8Layer";
import {
  drawLevel9ForegroundOverlay,
  drawLevel9Prop,
  drawLevel9RoomBackdrop,
  drawSailorOverhaul,
} from "./level9Layer";
import { drawSharedRoomProp, drawStageProjectile } from "./overhaulShared";
import { ROOM } from "./palette";
import {
  drawBoothBack,
  drawBoothFront,
  drawBoxStack,
  drawCage,
  drawCarWreck,
  drawContainer,
  drawCurtain,
  drawDumpster,
  drawFountain,
  drawGlassShards,
  drawHotdog,
  drawLuxuryCar,
  drawOilSlick,
  drawPie,
  drawPillar,
  drawPinRack,
  drawPlant,
  drawPole,
  drawProjectile,
  drawPuddle,
  drawRailing,
  drawSparkWire,
  drawStage,
  drawSteamVent,
  drawStool,
  drawTableBack,
  drawTableFront,
  drawTireStack,
  drawVelvetRope,
} from "./props";
import { drawSonny, type SonnyAction, type SonnyView } from "./sonny";
import { computeSonnyBbox, drawSonnyOverhaul, selectSonnyClip, type SonnyDebugCollector } from "./sonnySprite";
import type { WaitressPose } from "./waitress";

export const SONNY_H = 210;
export const BERTIE_H = 480;

export function sonnyLook(facing: string): { view: SonnyView; dir: 1 | -1 } {
  if (facing === "left") return { view: "side", dir: -1 };
  if (facing === "right") return { view: "side", dir: 1 };
  return { view: facing === "back" ? "back" : "front", dir: 1 };
}

export function drawBossCutout(
  ctx: Ctx,
  A: Assets,
  bossId: BossId,
  pose: "a" | "b",
  x: number,
  feetY: number,
  h: number,
  squash = 0,
  lean = 0,
  form = 0,
) {
  const def = getBoss(bossId);
  const fDef = def.forms ? def.forms[form] : def;
  const id = (pose === "a" ? fDef.cutoutA : fDef.cutoutB) as AssetId;
  const flip = pose === "a" ? fDef.flipA : fDef.flipB;
  const img = A[id];
  if (!img) {
    // Code-ink silhouette fallback if cutout isn't loaded (never invisible!)
    ctx.save();
    ctx.translate(x, feetY);
    ctx.rotate(lean);
    ctx.fillStyle = "#2b2420";
    ctx.strokeStyle = "#0d0a07";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-h * 0.24, -h, h * 0.48, h, 36);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }
  const s = h / img.height;
  ctx.save();
  ctx.translate(x, feetY);
  ctx.rotate(lean);
  ctx.scale(s * (flip ? -1 : 1) * (1 + squash), s * (1 - squash));
  ctx.drawImage(img, -img.width / 2, -img.height);
  ctx.restore();
}

interface Drawable {
  y: number;
  draw: () => void;
}

export function drawRoom(
  ctx: Ctx,
  g: GameState,
  room: RoomState,
  A: Assets,
  fx: Fx,
  F: Fonts,
  time: number,
  debug: Set<string>,
  overhaul?: OverhaulImages,
  sonnyDebug?: SonnyDebugCollector,
) {
  const L = getLevel(room.levelId);
  const camY = Math.round(room.cam.y);
  const sy = (y: number, z = 0) => L.wallBase + y * FLOOR_SY - z - camY;
  const reduced = g.save.settings.reducedFlashing;
  const animTick = fx.track.animTick;
  const isLevel1Overhaul = L.id === "bertie" && Boolean(overhaul?.["level1-bg-room-wall"]);
  const isLevel2Overhaul = L.id === "charlie" && Boolean(overhaul?.["level2-bg-room-wall"]);
  const isLevel3Overhaul = L.id === "desi" && Boolean(overhaul?.["level3-bg-room-wall"]);
  const isLevel4Overhaul = L.id === "tippi" && Boolean(overhaul?.["level4-bg-room-wall"]);
  const isLevel5Overhaul = L.id === "bessie" && Boolean(overhaul?.["level5-bg-room-wall"]);
  const isLevel7Overhaul = L.id === "harry" && Boolean(overhaul?.["level7-bg-room-wall"]);
  const isLevel8Overhaul = L.id === "ivy" && Boolean(overhaul?.["level8-bg-room-wall"]);
  const isLevel9Overhaul = L.id === "kewpie" && Boolean(overhaul?.["level9-bg-room-wall"]);
  const isStageOverhaul =
    isLevel1Overhaul ||
    isLevel2Overhaul ||
    isLevel3Overhaul ||
    isLevel4Overhaul ||
    isLevel5Overhaul ||
    isLevel7Overhaul ||
    isLevel8Overhaul ||
    isLevel9Overhaul;

  ctx.save();
  // Visual yacht deck tilt on Kewpie's Klipper scales with settings.shake (0 when shake OFF; never touches sim!)
  if (L.swayAmp && g.save.settings.shake > 0) {
    const tilt = Math.sin(room.frame * 0.025) * 0.008 * g.save.settings.shake;
    ctx.translate(960, 540);
    ctx.rotate(tilt);
    ctx.translate(-960, -540);
  }

  ctx.fillStyle = ROOM.tileBlack;
  ctx.fillRect(0, 0, 1920, 1080);

  // Layer 0 + Layer 1 straight-on wall + floor backdrop (painted raster layers for Levels 1-5 & 7-9!)
  const paintedBg =
    (L.id === "bertie" && drawLevel1RoomBackdrop(ctx, overhaul, L, camY, 47 + room.frame / 1500, animTick, reduced)) ||
    (L.id === "charlie" && drawLevel2RoomBackdrop(ctx, overhaul, L, camY, animTick, reduced)) ||
    (L.id === "desi" && drawLevel3RoomBackdrop(ctx, overhaul, L, camY, animTick, reduced)) ||
    (L.id === "tippi" && drawLevel4RoomBackdrop(ctx, overhaul, L, camY, animTick, reduced)) ||
    (L.id === "bessie" && drawLevel5RoomBackdrop(ctx, overhaul, L, camY, animTick, reduced)) ||
    (L.id === "harry" && drawLevel7RoomBackdrop(ctx, overhaul, L, camY, animTick, reduced)) ||
    (L.id === "ivy" && drawLevel8RoomBackdrop(ctx, overhaul, L, camY, animTick, reduced)) ||
    (L.id === "kewpie" && drawLevel9RoomBackdrop(ctx, overhaul, L, camY, animTick, reduced));
  if (!paintedBg) {
    drawRoomBackdrop(ctx, L, A, camY, 47 + room.frame / 1500);
  }

  // Non-bar back-wall lobbers (Desi at roof cornice & Ivy atop container tower -> animated overhaul sprites!)
  if (L.lobber && L.id !== "bertie") {
    const lob = L.lobber;
    if (lob.bossId === "desi") {
      const corniceY = L.wallBase - 120 - camY + level3WallParallax(camY);
      if (!drawDesiCornice(ctx, overhaul, lob.x, corniceY, 265, room.lobWind, animTick)) {
        const throwing = room.lobWind > 0;
        drawBossCutout(ctx, A, lob.bossId, throwing ? "a" : "b", lob.x, L.wallBase - 120 - camY, 260, throwing ? 0.04 : 0);
      }
    } else if (lob.bossId === "ivy") {
      const towerY = L.wallBase - 135 - camY + level8WallParallax(camY);
      if (!drawIvyPerch(ctx, overhaul, lob.x, towerY, 245, room.lobWind, animTick)) {
        const throwing = room.lobWind > 0;
        const bob = Math.sin(time * 0.07) * 3;
        drawBossCutout(ctx, A, lob.bossId, throwing ? "a" : "b", lob.x, L.wallBase - 120 - camY + bob, 260, throwing ? 0.04 : 0);
      }
    } else {
      const throwing = room.lobWind > 0;
      const bob = Math.sin(time * 0.07) * 3;
      drawBossCutout(ctx, A, lob.bossId, throwing ? "a" : "b", lob.x, L.wallBase - 120 - camY + bob, 260, throwing ? 0.04 : 0);
    }
  }

  const items: Drawable[] = [];

  // Floor hazards (shared puddle/glass from fx-shared across overhauled stages; L2 steam plume Y-sorted; L7 oil/wire painted!)
  for (const h of room.hazards) {
    const hy = sy(h.y);
    if (hy < -120 || hy > 1200) continue;
    if (h.kind === "puddle") {
      if (!isStageOverhaul || !drawSharedRoomProp(ctx, overhaul, "puddle", h.x, hy)) {
        drawPuddle(ctx, h.x, hy, h.r, h.r * FLOOR_SY, time);
      }
    } else if (h.kind === "oil") {
      if (!isLevel7Overhaul || !drawLevel7Prop(ctx, overhaul, "oil", h.x, hy, { r: h.r })) {
        drawOilSlick(ctx, h.x, hy, h.r, h.r * FLOOR_SY);
      }
    } else if (h.kind === "glass") {
      if (!isStageOverhaul || !drawSharedRoomProp(ctx, overhaul, "glass", h.x, hy)) {
        drawGlassShards(ctx, h.x, hy, h.r, Math.round(h.x + h.y));
      }
    } else if (h.kind === "wire") {
      if (!isLevel7Overhaul || !drawLevel7Prop(ctx, overhaul, "wire", h.x, hy, { r: h.r, animTick, reducedFlashing: reduced })) {
        drawSparkWire(ctx, h.x, hy, h.r, time, reduced);
      }
    } else if (h.kind === "steam") {
      const active = isSteamActive(h, room.frame);
      const warning = isSteamWarning(h, room.frame);
      if (isLevel2Overhaul && drawLevel2Prop(ctx, overhaul, "steamGrate", h.x, hy, { r: h.r, active, warning, animTick, reducedFlashing: reduced })) {
        if (active) {
          items.push({
            y: h.y,
            draw: () => {
              drawLevel2Prop(ctx, overhaul, "steamPlume", h.x, hy, { r: h.r, animTick, reducedFlashing: reduced });
            },
          });
        }
      } else {
        drawSteamVent(ctx, h.x, hy, h.r, active, warning, time);
      }
    }
  }

  const p = room.player;

  for (const o of L.obstacles) {
    if (o.kind === "void") continue; // already painted cleanly into cached backdrop
    if (o.kind === "table") {
      items.push({
        y: o.y,
        draw: () => {
          const x = o.x;
          const y = sy(o.y);
          const drewBack =
            (isLevel1Overhaul && drawLevel1Prop(ctx, overhaul, "tableBack", x, y)) ||
            (isLevel5Overhaul && drawLevel5Prop(ctx, overhaul, "tableBack", x, y));
          if (!drewBack) drawTableBack(ctx, x, y);
          const pats = o.patrons ?? [];
          pats.forEach((v, i) => {
            const px = pats.length === 1 ? x : x + (i === 0 ? -36 : 36);
            const drewPat =
              (isLevel1Overhaul && drawLevel1Patron(ctx, overhaul, px, y - 56, v, animTick, p.x > px)) ||
              (isLevel5Overhaul && drawLevel5Patron(ctx, overhaul, px, y - 56, v, animTick, p.x > px));
            if (!drewPat) drawPatronBust(ctx, px, y - 56, v, 0.95, time, p.x > px ? 1 : -1);
          });
          const drewFront =
            (isLevel1Overhaul &&
              drawLevel1Prop(ctx, overhaul, "tableFront", x, y, { animTick, seed: Math.round(o.x / 10), reducedFlashing: reduced })) ||
            (isLevel5Overhaul &&
              drawLevel5Prop(ctx, overhaul, "tableFront", x, y, { animTick, seed: Math.round(o.x / 10), reducedFlashing: reduced }));
          if (!drewFront) drawTableFront(ctx, x, y, time, Math.round(o.x / 10));
        },
      });
    } else if (o.kind === "stool") {
      items.push({
        y: o.y,
        draw: () => {
          if (!isLevel1Overhaul || !drawLevel1Prop(ctx, overhaul, "stool", o.x, sy(o.y))) drawStool(ctx, o.x, sy(o.y));
        },
      });
    } else if (o.kind === "plant") {
      items.push({
        y: o.y,
        draw: () => {
          if (!isLevel1Overhaul || !drawLevel1Prop(ctx, overhaul, "plant", o.x, sy(o.y), { animTick })) {
            drawPlant(ctx, o.x, sy(o.y), time);
          }
        },
      });
    } else if (o.kind === "booth") {
      items.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          const top = sy(o.y + 20);
          const bottom = sy(o.y + (o.h ?? 0));
          if (isLevel1Overhaul && drawLevel1Prop(ctx, overhaul, "booth", o.x + 6, bottom, { w: (o.w ?? 0) - 12 })) {
            (o.patrons ?? []).forEach((v, i) => drawLevel1Patron(ctx, overhaul, o.x + 56 + i * 56, bottom - 68, v, animTick, true));
          } else if (isLevel4Overhaul && drawLevel4Prop(ctx, overhaul, "booth", o.x, bottom, { w: o.w ?? 155 })) {
            /* painted crimson velvet cabaret lounge */
          } else {
            drawBoothBack(ctx, o.x + 6, top, (o.w ?? 0) - 12, 0);
            (o.patrons ?? []).forEach((v, i) => drawPatronBust(ctx, o.x + 52 + i * 62, bottom - 74, v, 0.9, time, 1));
            drawBoothFront(ctx, o.x + 6, bottom, (o.w ?? 0) - 12);
          }
        },
      });
    } else if (o.kind === "stage") {
      items.push({
        y: o.y,
        draw: () => {
          const topY = sy(o.y) - 34;
          const frontY = sy(o.y + (o.h ?? 0));
          if (!isLevel1Overhaul || !drawLevel1Prop(ctx, overhaul, "stage", o.x, frontY, { w: o.w ?? 220, h: frontY - topY })) {
            drawStage(ctx, o.x, topY, o.w ?? 0, frontY);
            drawCurtain(ctx, o.x + 40, sy(o.y) - 300, (o.w ?? 0) - 40, 270);
          }
        },
      });
      ([0, 1, 2] as const).forEach((k) => {
        const my = o.y + 120 + k * 170;
        items.push({
          y: my,
          draw: () => {
            if (!isLevel1Overhaul || !drawLevel1Musician(ctx, overhaul, o.x + 88 + (k % 2) * 52, sy(my) - 10, k, animTick)) {
              drawMusician(ctx, o.x + 70 + (k % 2) * 60, sy(my) - 34, k, 1.1, time);
            }
          },
        });
      });
    } else if (o.kind === "bar") {
      items.push({
        y: 30,
        draw: () => {
          const lob = L.lobber!;
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, 1920, Math.max(0, L.wallBase - 24 - camY));
          ctx.clip();
          // Animated frame-by-frame Bertie behind the bar (static cutout completely removed from play!)
          drawBertieBar(
            ctx,
            overhaul,
            lob.x,
            L.wallBase - 295 + BERTIE_H - camY,
            BERTIE_H * 0.92,
            p.x < lob.x,
            room.lobWind,
            animTick,
          );
          ctx.restore();
          drawLevel1Prop(ctx, overhaul, "barfront", 960, L.wallBase + 95 - camY, { h: 245 });
        },
      });
    } else if (o.kind === "dumpster") {
      items.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          const dy = sy(o.y + (o.h ?? 0));
          const dh = (o.h ?? 0) * FLOOR_SY;
          if (!isLevel2Overhaul || !drawLevel2Prop(ctx, overhaul, "dumpster", o.x, dy, { w: o.w ?? 0, h: dh })) {
            drawDumpster(ctx, o.x, dy, o.w ?? 0, dh);
          }
        },
      });
    } else if (o.kind === "boxStack") {
      items.push({
        y: o.y,
        draw: () => {
          if (!isLevel2Overhaul || !drawLevel2Prop(ctx, overhaul, "boxStack", o.x, sy(o.y), { r: o.r ?? 50 })) {
            drawBoxStack(ctx, o.x, sy(o.y), o.r ?? 50);
          }
        },
      });
    } else if (o.kind === "railing") {
      if ((o.h ?? 0) < 400) {
        items.push({
          y: o.y + (o.h ?? 0),
          draw: () => {
            const ry = sy(o.y + (o.h ?? 0));
            if (!isLevel3Overhaul || !drawLevel3Prop(ctx, overhaul, "railing", o.x, ry, { w: o.w ?? 0 })) {
              drawRailing(ctx, o.x, ry, o.w ?? 0);
            }
          },
        });
      }
    } else if (o.kind === "cage") {
      items.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          const cy = sy(o.y + (o.h ?? 0));
          const ch = (o.h ?? 0) * FLOOR_SY;
          if (!isLevel4Overhaul || !drawLevel4Prop(ctx, overhaul, "cage", o.x, cy, { w: o.w ?? 0, h: ch })) {
            drawCage(ctx, o.x, cy, o.w ?? 0, ch);
          }
        },
      });
    } else if (o.kind === "pole") {
      items.push({
        y: o.y,
        draw: () => {
          if (!isLevel4Overhaul || !drawLevel4Prop(ctx, overhaul, "pole", o.x, sy(o.y))) {
            drawPole(ctx, o.x, sy(o.y));
          }
        },
      });
    } else if (o.kind === "pillar") {
      items.push({
        y: o.y,
        draw: () => {
          if (!isLevel5Overhaul || !drawLevel5Prop(ctx, overhaul, "pillar", o.x, sy(o.y), { r: o.r ?? 50 })) {
            drawPillar(ctx, o.x, sy(o.y), o.r ?? 50);
          }
        },
      });
    } else if (o.kind === "velvetRope") {
      items.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          const ry = sy(o.y + (o.h ?? 0) / 2);
          if (!isLevel5Overhaul || !drawLevel5Prop(ctx, overhaul, "velvetRope", o.x, ry, { w: o.w ?? 0 })) {
            drawVelvetRope(ctx, o.x, ry, o.w ?? 0);
          }
        },
      });
    } else if (o.kind === "carWreck") {
      items.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          const cy = sy(o.y + (o.h ?? 0));
          const ch = (o.h ?? 0) * FLOOR_SY;
          if (!isLevel7Overhaul || !drawLevel7Prop(ctx, overhaul, "carWreck", o.x, cy, { w: o.w ?? 0, h: ch })) {
            drawCarWreck(ctx, o.x, cy, o.w ?? 0, ch);
          }
        },
      });
    } else if (o.kind === "tireStack") {
      items.push({
        y: o.y,
        draw: () => {
          if (!isLevel7Overhaul || !drawLevel7Prop(ctx, overhaul, "tireStack", o.x, sy(o.y), { r: o.r ?? 50 })) {
            drawTireStack(ctx, o.x, sy(o.y), o.r ?? 50);
          }
        },
      });
    } else if (o.kind === "container") {
      items.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          const cy = sy(o.y + (o.h ?? 0));
          const ch = (o.h ?? 0) * FLOOR_SY;
          if (!isLevel8Overhaul || !drawLevel8Prop(ctx, overhaul, "container", o.x, cy, { w: o.w ?? 0, h: ch })) {
            drawContainer(ctx, o.x, cy, o.w ?? 0, ch, o.label);
          }
        },
      });
    } else if (o.kind === "luxuryCar") {
      items.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          const cy = sy(o.y + (o.h ?? 0));
          const ch = (o.h ?? 0) * FLOOR_SY;
          if (!isLevel8Overhaul || !drawLevel8Prop(ctx, overhaul, "luxuryCar", o.x, cy, { w: o.w ?? 0, h: ch })) {
            drawLuxuryCar(ctx, o.x, cy, o.w ?? 0, ch);
          }
        },
      });
    } else if (o.kind === "pinRack") {
      items.push({
        y: o.y + (o.h ?? 0),
        draw: () => {
          const ry = sy(o.y + (o.h ?? 0));
          if (!isLevel9Overhaul || !drawLevel9Prop(ctx, overhaul, "pinRack", o.x, ry, { w: o.w ?? 0 })) {
            drawPinRack(ctx, o.x, ry, o.w ?? 0);
          }
        },
      });
    } else if (o.kind === "fountain") {
      items.push({
        y: o.y,
        draw: () => {
          if (
            !isLevel9Overhaul ||
            !drawLevel9Prop(ctx, overhaul, "fountain", o.x, sy(o.y), {
              r: o.r ?? 60,
              animTick,
              reducedFlashing: reduced,
            })
          ) {
            drawFountain(ctx, o.x, sy(o.y), o.r ?? 60, time);
          }
        },
      });
    }
  }

  // Level 8 painted cast-iron harbor streetlamps lining the non-walkable outer pier margins
  if (isLevel8Overhaul && L.lamps) {
    for (const ly of [2040, 1540, 1080, 620, 260]) {
      items.push({
        y: ly,
        draw: () => {
          const yScreen = sy(ly);
          if (yScreen < -220 || yScreen > 1280) return;
          drawLevel8Prop(ctx, overhaul, "wharfLamp", 94, yScreen, { animTick, reducedFlashing: reduced });
          drawLevel8Prop(ctx, overhaul, "wharfLamp", 1826, yScreen, { animTick, reducedFlashing: reduced });
        },
      });
    }
  }

  for (const d of dancerPositions(L, room)) {
    items.push({
      y: d.y,
      draw: () => {
        const drew =
          (isLevel1Overhaul && drawLevel1Dancer(ctx, overhaul, d.x, sy(d.y), d.phase, 195, animTick)) ||
          (isLevel5Overhaul && drawLevel5Dancer(ctx, overhaul, d.x, sy(d.y), d.phase, 195, animTick));
        if (!drew) {
          drawCouple(ctx, d.x, sy(d.y), d.phase, 190, time);
        }
      },
    });
  }

  for (const k of room.pickups) {
    items.push({
      y: k.y,
      draw: () => {
        const bob = Math.sin(animTick * 0.1 + k.id) * 4;
        contactShadow(ctx, k.x, sy(k.y), 24, 7);
        if (k.kind === "pie") {
          if (!isStageOverhaul || !drawSharedRoomProp(ctx, overhaul, "pie", k.x, sy(k.y, 18) + bob)) {
            drawPie(ctx, k.x, sy(k.y, 18) + bob, 1);
          }
        } else {
          if (!isStageOverhaul || !drawSharedRoomProp(ctx, overhaul, "hotdog", k.x, sy(k.y, 18) + bob)) {
            drawHotdog(ctx, k.x, sy(k.y, 18) + bob, 1);
          }
        }
      },
    });
  }

  for (const e of room.enemies) {
    const def = ENEMIES[e.kind];
    items.push({
      y: e.y,
      draw: () => {
        const look = sonnyLook(e.facing);
        const pose: WaitressPose =
          e.state === "approach"
            ? Math.hypot(e.vx, e.vy) > 0.4
              ? "walk"
              : "idle"
            : e.state === "windup"
              ? "windup"
              : e.state === "swing"
                ? "swing"
                : e.state === "throwWind"
                  ? "throwWind"
                  : e.state === "hurt"
                    ? "hurt"
                    : e.state === "ko"
                      ? "ko"
                      : "idle";
        const x = e.x;
        const y = sy(e.y);
        contactShadow(ctx, x, y, def.radius * 1.4, 10);
        ctx.save();
        if (e.state === "ko") ctx.globalAlpha = Math.max(0, 1 - e.sf / 50);
        const recoilDir: 1 | -1 = e.vx >= 0 ? 1 : -1;
        const commonEnemyOpts = {
          view: look.view,
          dir: look.dir,
          pose,
          walkT: e.walkT,
          sf: e.sf,
          animTick: animTick + e.id * 11,
          height: def.height,
          hitFlash: e.hitFlash,
          reducedFlashing: reduced,
        };
        const drewOverhaulEnemy =
          (e.kind === "waitress" && drawWaitressOverhaul(ctx, overhaul, x, y, commonEnemyOpts)) ||
          (e.kind === "kitchen" && drawKitchenRatOverhaul(ctx, overhaul, x, y, commonEnemyOpts)) ||
          (e.kind === "tenant" && drawTenantOverhaul(ctx, overhaul, x, y, { ...commonEnemyOpts, id: e.id })) ||
          (e.kind === "patron" && drawPatronEnemyOverhaul(ctx, overhaul, x, y, commonEnemyOpts)) ||
          (e.kind === "bouncer" && drawBouncerOverhaul(ctx, overhaul, x, y, commonEnemyOpts)) ||
          (e.kind === "mechanic" && drawMechanicOverhaul(ctx, overhaul, x, y, commonEnemyOpts)) ||
          (e.kind === "docker" && drawDockerOverhaul(ctx, overhaul, x, y, { ...commonEnemyOpts, id: e.id })) ||
          (e.kind === "sailor" && drawSailorOverhaul(ctx, overhaul, x, y, commonEnemyOpts));
        if (!drewOverhaulEnemy) {
          drawEnemy(ctx, x, y, {
            kind: e.kind,
            id: e.id,
            view: look.view,
            dir: look.dir,
            pose,
            phase: e.walkT * 0.06,
            t: e.sf / 24,
            time: time + e.id * 13,
            height: def.height,
            hitFlash: e.hitFlash,
            recoilDir,
          });
          if (e.hitFlash > 0 && !reduced) {
            ctx.globalAlpha = 0.45;
            ctx.globalCompositeOperation = "lighter";
            drawEnemy(ctx, x, y, {
              kind: e.kind,
              id: e.id,
              view: look.view,
              dir: look.dir,
              pose,
              phase: e.walkT * 0.06,
              t: e.sf / 24,
              time: time + e.id * 13,
              height: def.height,
              hitFlash: e.hitFlash,
              recoilDir,
            });
          }
        }
        ctx.restore();
      },
    });
  }

  items.push({
    y: p.y,
    draw: () => {
      const x = p.x;
      const y = sy(p.y);
      contactShadow(ctx, x, y, 40, 11);
      if (room.towel.phase === "open") {
        ctx.save();
        ctx.strokeStyle = ROOM.neon;
        ctx.lineWidth = 4;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.ellipse(x, y - 4, TOWEL.radius, TOWEL.radius * FLOOR_SY, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const look = sonnyLook(p.facing);
      const towel = room.towel.phase === "open" || room.towel.phase === "late" ? "towel" : room.towel.phase === "holding" ? "hold" : null;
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
        if (reduced) ctx.globalAlpha = 0.65;
        else if (Math.floor(animTick / 12) % 2 === 0) ctx.globalAlpha = 0.45;
      }
      const dodgeDir: 1 | -1 = Math.abs(p.vx) > 0.1 ? (p.vx > 0 ? 1 : -1) : look.dir;
      const resolvedPose = fx.track.loco.active && fx.track.loco.playRef === room ? fx.track.loco.displayed : null;
      const sonnyOpts = {
        view: look.view,
        dir: p.state === "dodge" ? dodgeDir : look.dir,
        action,
        sf: p.sf,
        walkT: p.walkT,
        animTick,
        height: SONNY_H,
        flashAlpha: !reduced && p.state === "hurt" ? 0.45 : 0,
        stridePxPerTick: 5.4,
        resolvedPose,
      };
      if (sonnyDebug) {
        const sel = selectSonnyClip(sonnyOpts);
        const info = computeSonnyBbox(sel.clipId, sel.tick, x, y, SONNY_H, sel.mirror);
        sonnyDebug.sample = {
          feetX: x,
          feetY: y,
          bbox: info.bbox,
          clipId: sel.clipId,
          frameId: info.frameId,
          tick: sel.tick,
          mirror: info.mirror,
          facing: p.facing,
          state: p.state,
          action,
          simFrame: g.frame,
          animTick,
          walkT: p.walkT,
          vx: p.vx,
          vy: p.vy,
          invuln: p.invuln,
          hitstop: room.hitstop,
        };
      }
      const drewOverhaulSonny = drawSonnyOverhaul(ctx, overhaul, x, y, sonnyOpts);
      if (!drewOverhaulSonny) {
        drawSonny(ctx, x, y, { view: look.view, dir: look.dir, action, phase: p.walkT * 0.055, t, time: animTick, height: SONNY_H });
      }
      ctx.restore();
      if (room.towel.phase === "holding" && room.towel.heldKind) {
        if (!drawStageProjectile(ctx, overhaul, L.id, room.towel.heldKind, x, y - SONNY_H - 30, 0, 1, animTick, false, reduced)) {
          drawProjectile(ctx, A, room.towel.heldKind, x, y - SONNY_H - 30, 0, 1);
        }
      }
    },
  });

  for (const pr of room.projectiles) {
    items.push({
      y: pr.y,
      draw: () => {
        contactShadow(ctx, pr.x, sy(pr.y), 18 * Math.max(0.4, 1 - pr.z / 400), 6);
        if (!drawStageProjectile(ctx, overhaul, L.id, pr.kind, pr.x, sy(pr.y, pr.z + 40), pr.spin, 1, animTick, pr.catchable, reduced)) {
          drawProjectile(ctx, A, pr.kind, pr.x, sy(pr.y, pr.z + 40), pr.spin, 1);
        }
      },
    });
  }

  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // Level 5 Bessie's Ballroom: capped flat-cel gel light pools (<= 0.16 alpha, <= 1.25 Hz on animTick so freezes on pause, static 0 Hz when reducedFlashing ON)
  if (L.strobe) {
    const a = strobeAlpha(animTick, reduced);
    const cols = ["rgba(148,72,216,", "rgba(242,193,78,", "rgba(110,206,204,"];
    const shift = reduced ? 0 : Math.floor(animTick / 48) % 3;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const cx = 360 + i * 600;
      ctx.fillStyle = `${cols[(i + shift) % 3]}${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(cx - 120, 0);
      ctx.lineTo(cx + 120, 0);
      ctx.lineTo(cx + 340, 1080);
      ctx.lineTo(cx - 340, 1080);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Level 7 Ivy's Dark Wharf: reusable 480x270 lightmap capped at <= 0.55 deep indigo-ink ambient
  if (L.darkness) {
    const lm = getLightmap();
    if (lm) {
      const lc = lm.ctx;
      lc.clearRect(0, 0, 480, 270);
      lc.fillStyle = "rgba(14,18,34,0.52)";
      lc.fillRect(0, 0, 480, 270);
      lc.globalCompositeOperation = "destination-out";
      const punch = (wx: number, wy: number, wr: number) => {
        const sx = wx * 0.25;
        const py = sy(wy) * 0.25;
        const rr = wr * 0.25;
        if (py < -rr || py > 270 + rr) return;
        const g2 = lc.createRadialGradient(sx, py, rr * 0.15, sx, py, rr);
        g2.addColorStop(0, "rgba(0,0,0,0.95)");
        g2.addColorStop(1, "rgba(0,0,0,0)");
        lc.fillStyle = g2;
        lc.beginPath();
        lc.arc(sx, py, rr, 0, Math.PI * 2);
        lc.fill();
      };
      punch(p.x, p.y, 340);
      for (const lp of L.lamps ?? []) punch(lp.x, lp.y, lp.r);
      lc.globalCompositeOperation = "source-over";
      ctx.drawImage(lm.canvas, 0, 0, 1920, 1080);
    } else {
      ctx.fillStyle = "rgba(14,18,34,0.38)";
      ctx.fillRect(0, 0, 1920, 1080);
    }
  } else if (!isStageOverhaul || !g.save.settings.filmGrain) {
    drawRoomVignette(ctx, L.id === "bertie" || L.id === "kewpie");
  }

  // Layer 2 (Near Foreground Overlay): cropped silhouetted corners & atmosphere across Levels 1-5 & 7-9
  if (isLevel1Overhaul) {
    drawLevel1ForegroundOverlay(ctx, overhaul, animTick, 0, camY);
  } else if (isLevel2Overhaul) {
    drawLevel2ForegroundOverlay(ctx, overhaul, animTick, 0, camY);
  } else if (isLevel3Overhaul) {
    drawLevel3ForegroundOverlay(ctx, overhaul, animTick, 0, camY);
  } else if (isLevel4Overhaul) {
    drawLevel4ForegroundOverlay(ctx, overhaul, 0, camY);
  } else if (isLevel5Overhaul) {
    drawLevel5ForegroundOverlay(ctx, overhaul, 0, camY);
  } else if (isLevel7Overhaul) {
    drawLevel7ForegroundOverlay(ctx, overhaul, 0, camY);
  } else if (isLevel8Overhaul) {
    drawLevel8ForegroundOverlay(ctx, overhaul, 0, camY);
  } else if (isLevel9Overhaul) {
    drawLevel9ForegroundOverlay(ctx, overhaul, 0, camY);
  }

  // Draw crisp enemy eye glints (in dark wharf) & attack telegraphs AFTER lighting/darkness so always 100% readable!
  for (const e of room.enemies) {
    if (e.state === "ko") continue;
    const def = ENEMIES[e.kind];
    const ex = e.x;
    const ey = sy(e.y);
    if (L.darkness) {
      flat(ctx, (c) => ellipsePath(c, ex - 7, ey - def.height * 0.82, 4, 3), "#f2c14e");
      flat(ctx, (c) => ellipsePath(c, ex + 7, ey - def.height * 0.82, 4, 3), "#f2c14e");
    }
    if (e.state === "windup" || e.state === "throwWind") {
      text(ctx, "!", ex, ey - def.height - 18, 56, F.display, { align: "center", color: "#f2c14e", outline: 8 });
    }
  }

  drawFx(ctx, fx, "room", (x, y) => [x, sy(y, 90)], F.display, overhaul);

  if (debug.has("hitboxes")) {
    ctx.save();
    ctx.strokeStyle = "#ff00ff";
    ctx.lineWidth = 2;
    for (const o of L.obstacles) {
      ctx.beginPath();
      if (o.shape === "circle") ctx.ellipse(o.x, sy(o.y), o.r ?? 0, (o.r ?? 0) * FLOOR_SY, 0, 0, Math.PI * 2);
      else ctx.rect(o.x, sy(o.y), o.w ?? 0, (o.h ?? 0) * FLOOR_SY);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  // HUD (drawn un-tilted on top of playfield)
  playerHud(ctx, A, F, p.hp, g.lives, g.score, `${L.enemyPlural} LEFT: ${enemiesLeft(L, room)}`, g.launcher, overhaul);
  if (room.tutorial === "active") {
    panel(ctx, 560, 930, 800, 110, undefined, overhaul);
    text(ctx, `HOLD  ${label("towel")}  TO CATCH THE TRAY!`, 960, 985, 46, F.hand, { align: "center" });
    text(ctx, "time it as it reaches you: PERFECT = slow-mo + triple damage", 960, 1024, 26, F.hand, { align: "center", color: "#6e2430" });
  } else if (room.towel.phase === "holding" && room.catches <= 2) {
    panel(ctx, 610, 950, 700, 80, undefined, overhaul);
    text(ctx, "AIM WITH MOVE, RELEASE TO THROW IT BACK!", 960, 1002, 40, F.hand, { align: "center" });
  }
  if (room.message) {
    text(ctx, room.message.text, 960, 220, 56, F.display, { align: "center", color: "#f3e6c8", outline: 10 });
  }
}
