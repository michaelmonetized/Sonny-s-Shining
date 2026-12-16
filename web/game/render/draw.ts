/** Top-level frame renderer (view layer; reads GameState, never mutates it). */
import { getLevel } from "../data/levels";
import type { BossId, StageId } from "../data/types";
import type { Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { GameState } from "../logic/game";
import { FLOOR_SY } from "../logic/projection";
import { createRoom, type RoomState } from "../logic/room";
import { drawBoss } from "./bossView";
import { registerCacheCleaner } from "./cache";
import { drawChase } from "./chaseView";
import { drawFinisher } from "./fatalities";
import { drawBanner, type Fx } from "./fx";
import type { Fonts } from "./hud";
import type { Ctx } from "./ink";
import { drawEnding, drawLabyrinth } from "./labyrinthView";
import { drawMap } from "./mapView";
import { drawPostLayer } from "./postfx";
import { drawRoom } from "./roomView";
import type { SonnyDebugCollector } from "./sonnySprite";
import {
  drawBossCard,
  drawControls,
  drawDown,
  drawGameOver,
  drawIntro,
  drawLevelSelect,
  drawPause,
  drawResults,
  drawSettings,
  drawTitle,
} from "./screens";

let introCache: { stageId: StageId; room: RoomState } | null = null;
registerCacheCleaner(() => {
  introCache = null;
});

function drawActivePlay(
  ctx: Ctx,
  g: GameState,
  A: Assets,
  fx: Fx,
  F: Fonts,
  time: number,
  debug: Set<string>,
  overhaul?: OverhaulImages,
  sonnyDebug?: SonnyDebugCollector,
) {
  if (!g.play) return;
  switch (g.play.kind) {
    case "room":
      drawRoom(ctx, g, g.play.state, A, fx, F, time, debug, overhaul, sonnyDebug);
      break;
    case "boss":
      drawBoss(ctx, g, g.play.state, A, fx, F, time, overhaul, sonnyDebug);
      break;
    case "chase":
      drawChase(ctx, g, g.play.state, A, fx, F, time, overhaul);
      break;
    case "labyrinth":
      drawLabyrinth(ctx, g, g.play.state, F, fx.track.animTick, overhaul, fx.track.loco, sonnyDebug);
      break;
  }
}

export function drawGame(
  ctx: Ctx,
  g: GameState,
  A: Assets,
  fx: Fx,
  F: Fonts,
  time: number,
  debug: Set<string>,
  overhaul?: OverhaulImages,
  versionSha?: string,
  sonnyDebug?: SonnyDebugCollector,
) {
  if (g.scene !== "intro" && introCache) introCache = null;

  ctx.save();
  // Single-source shake: finisher scene owns its own 3D/cinematic camera shake inside fatalityDirector.ts
  if (!g.paused && g.scene !== "finisher" && fx.shake > 0 && g.save.settings.shake > 0) {
    ctx.translate(fx.shakeX, fx.shakeY);
  }

  const animTick = fx.track.animTick;
  switch (g.scene) {
    case "title":
      drawTitle(ctx, g, A, F, animTick, overhaul, versionSha);
      break;
    case "levelSelect":
      drawLevelSelect(ctx, g, F, animTick, overhaul);
      break;
    case "map":
      drawMap(ctx, g, A, F, animTick, overhaul);
      break;
    case "intro": {
      if (g.stageId === "bertie") {
        if (!introCache || introCache.stageId !== g.stageId) {
          introCache = { stageId: g.stageId, room: createRoom(getLevel(g.stageId as BossId)) };
        }
        const r = introCache.room;
        const lv = getLevel(r.levelId);
        drawIntro(
          ctx,
          g,
          A,
          F,
          (zoom) => {
            ctx.save();
            const p = r.player;
            const fy = lv.wallBase + p.y * FLOOR_SY - r.cam.y - 100;
            ctx.translate(p.x, fy);
            ctx.scale(zoom, zoom);
            ctx.translate(-p.x, -fy);
            drawRoom(ctx, g, r, A, fx, F, time, debug, overhaul);
            ctx.restore();
          },
          animTick,
          overhaul,
        );
      } else {
        drawIntro(ctx, g, A, F, () => undefined, animTick, overhaul);
      }
      break;
    }
    case "room":
    case "boss":
    case "chase":
    case "labyrinth":
      drawActivePlay(ctx, g, A, fx, F, time, debug, overhaul, sonnyDebug);
      break;
    case "down":
      drawActivePlay(ctx, g, A, fx, F, time, debug, overhaul, sonnyDebug);
      drawDown(ctx, g, F, overhaul);
      break;
    case "gameover":
      drawGameOver(ctx, g, F, overhaul);
      break;
    case "bossCard":
      drawBossCard(ctx, g, A, F, animTick, overhaul);
      break;
    case "finisher":
      drawFinisher(ctx, g, A, F, time, overhaul);
      break;
    case "results":
      drawResults(ctx, g, A, F, animTick, overhaul);
      break;
    case "ending":
      drawEnding(ctx, g, A, F, animTick, overhaul);
      break;
  }
  ctx.restore();

  if (g.scene === "room" || g.scene === "boss" || g.scene === "chase") {
    drawBanner(ctx, fx, F.display, 1920, 1080, overhaul, g.save.settings.reducedFlashing);
  }
  if (fx.flash > 0 && !g.save.settings.reducedFlashing) {
    ctx.fillStyle = `rgba(184,50,58,${fx.flash * 0.03})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }
  // Global 1930s film grain + vignette + subtle edge flicker post layer (settings toggle + 0 Hz reducedFlashing)
  drawPostLayer(ctx, overhaul, fx.track.animTick, g.save.settings.filmGrain, g.save.settings.reducedFlashing);

  if (g.paused) drawPause(ctx, g, F, overhaul, versionSha);
  if (g.panel === "controls") drawControls(ctx, F, overhaul);
  if (g.panel === "settings") drawSettings(ctx, g, F, overhaul);
}
