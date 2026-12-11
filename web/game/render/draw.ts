/** Top-level frame renderer (view layer; reads GameState, never mutates it). */
import type { Assets } from "../engine/assets";
import type { GameState } from "../logic/game";
import { createRoom } from "../logic/room";
import { LEVEL } from "../logic/game";
import { drawBoss } from "./bossView";
import { drawBanner, type Fx } from "./fx";
import type { Fonts } from "./hud";
import type { Ctx } from "./ink";
import { drawRoom } from "./roomView";
import {
  drawBossCard,
  drawControls,
  drawDown,
  drawFinisher,
  drawGameOver,
  drawIntro,
  drawNext,
  drawPause,
  drawResults,
  drawSettings,
  drawTitle,
} from "./screens";

let introRoom: ReturnType<typeof createRoom> | null = null;

export function drawGame(ctx: Ctx, g: GameState, A: Assets, fx: Fx, F: Fonts, time: number, debug: Set<string>) {
  ctx.save();
  if (fx.shake > 0 && g.save.settings.shake > 0) ctx.translate((Math.random() - 0.5) * fx.shake * 2, (Math.random() - 0.5) * fx.shake * 2);
  switch (g.scene) {
    case "title":
      drawTitle(ctx, g, A, F, time);
      break;
    case "intro": {
      if (!introRoom) introRoom = createRoom(LEVEL);
      const r = introRoom;
      drawIntro(ctx, g, A, F, (zoom) => {
        ctx.save();
        const p = r.player;
        const fy = LEVEL.wallBase + p.y * 0.55 - r.cam.y - 100;
        ctx.translate(p.x, fy);
        ctx.scale(zoom, zoom);
        ctx.translate(-p.x, -fy);
        drawRoom(ctx, g, r, A, fx, F, time, debug);
        ctx.restore();
      });
      break;
    }
    case "room":
    case "down":
    case "gameover":
      if (g.room && g.scene !== "gameover") drawRoom(ctx, g, g.room, A, fx, F, time, debug);
      else if (g.boss && g.scene !== "gameover") drawBoss(ctx, g, g.boss, A, fx, F, time);
      if (g.scene === "down") drawDown(ctx, g, F);
      if (g.scene === "gameover") drawGameOver(ctx, g, F);
      break;
    case "bossCard":
      drawBossCard(ctx, g, A, F, time);
      break;
    case "boss":
      if (g.boss) drawBoss(ctx, g, g.boss, A, fx, F, time);
      break;
    case "finisher":
      drawFinisher(ctx, g, A, F, time);
      break;
    case "results":
      drawResults(ctx, g, A, F);
      break;
    case "next":
      drawNext(ctx, g, A, F, time);
      break;
  }
  ctx.restore();
  if (g.scene === "room" || g.scene === "boss") drawBanner(ctx, fx, F.display, 1920, 1080);
  if (fx.flash > 0) {
    ctx.fillStyle = `rgba(184,50,58,${fx.flash * 0.03})`;
    ctx.fillRect(0, 0, 1920, 1080);
  }
  if (g.paused) drawPause(ctx, g, F);
  if (g.panel === "controls") drawControls(ctx, F);
  if (g.panel === "settings") drawSettings(ctx, g, F);
}
