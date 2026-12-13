/**
 * Offline end-to-end visual check: runs the seeded bot through the real sim and renders
 * selected frames across the full 10-stage campaign via @napi-rs/canvas (no browser needed).
 * Run from web/:  bun scripts/render-frames.ts <outDir> [seed]
 */
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { CAMPAIGN } from "../game/data/campaign";
import { ALL_ASSET_IDS, type Assets } from "../game/engine/assets";
import { botInput, createBot } from "../game/logic/bot";
import { createGame, stepGame } from "../game/logic/game";
import { defaultSave } from "../game/logic/save";
import { drawGame } from "../game/render/draw";
import { clearFx, createFx, fxEvent, stepFx, type FxSpace } from "../game/render/fx";

const out = process.argv[2] ?? "/tmp";
const seed = Number(process.argv[3] ?? 1935);
mkdirSync(out, { recursive: true });

const dir = join(import.meta.dir, "..", "public", "game", "canon");
const A: Record<string, unknown> = {};
for (const id of ALL_ASSET_IDS) {
  const full = join(dir, id);
  if (existsSync(full)) A[id] = await loadImage(full);
}
void GlobalFonts;

const canvas = createCanvas(1920, 1080);
const ctx = canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
const F = { display: "serif", hand: "sans-serif" };

async function snap(name: string, g: ReturnType<typeof createGame>, fx: ReturnType<typeof createFx>, time: number) {
  drawGame(ctx, g, A as Assets, fx, F, time, new Set());
  await Bun.write(join(out, `${name}.png`), canvas.toBuffer("image/png"));
  console.log("shot", name);
}

// 1. Title + Map + Level Select
{
  const save = defaultSave();
  save.clearedStages = ["bertie", "charlie", "desi", "tippi"];
  save.clearedBertie = true;
  save.currentStage = 4;
  save.levelReached = 4;
  save.unlockedLauncher = true;
  const g = createGame(seed, save);
  const fx = createFx();
  await snap("00-title", g, fx, 20);
  g.scene = "map";
  g.stageIndex = 4;
  g.stageId = "bessie";
  g.sf = 40;
  await snap("00-map", g, fx, 60);
  g.scene = "levelSelect";
  g.menu = 4;
  g.sf = 20;
  await snap("00-levelSelect", g, fx, 80);
}

// 2. Each of the 10 campaign stages via real sim + bot
for (const stage of CAMPAIGN) {
  const g = createGame(seed + stage.index * 37, defaultSave(), { initialStage: stage.id, unlockAll: true });
  const bot = createBot();
  const fx = createFx();
  let lastScene = g.scene;
  const taken = new Set<string>();
  const want = new Set(
    stage.kind === "level"
      ? ["room", "bossCard", "boss", "finisher"]
      : stage.kind === "chase"
        ? ["chase"]
        : ["labyrinth", "ending"],
  );

  for (let i = 0; i < 60 * 60 * 5; i++) {
    stepGame(g, botInput(bot, g));
    const space: FxSpace =
      g.scene === "boss" ? "boss" : g.scene === "room" ? "room" : g.scene === "chase" ? "chase" : "screen";
    for (const e of g.events) fxEvent(fx, e, space, 1, false);
    g.events.length = 0;
    stepFx(fx);
    if (g.scene !== lastScene) {
      clearFx(fx);
      lastScene = g.scene;
    }

    if (g.scene === "room" && g.sf === 120 && !taken.has("room")) {
      taken.add("room");
      await snap(`${String(stage.index + 1).padStart(2, "0")}-${stage.id}-room`, g, fx, i);
    }
    if (g.scene === "bossCard" && g.sf === 60 && !taken.has("bossCard")) {
      taken.add("bossCard");
      await snap(`${String(stage.index + 1).padStart(2, "0")}-${stage.id}-bossCard`, g, fx, i);
    }
    if (g.scene === "boss" && g.sf === 180 && !taken.has("boss")) {
      taken.add("boss");
      await snap(`${String(stage.index + 1).padStart(2, "0")}-${stage.id}-boss`, g, fx, i);
    }
    if (g.scene === "finisher" && g.sf === 180 && !taken.has("finisher")) {
      taken.add("finisher");
      await snap(`${String(stage.index + 1).padStart(2, "0")}-${stage.id}-finisher`, g, fx, i);
    }
    if (g.scene === "chase" && g.sf === 180 && !taken.has("chase")) {
      taken.add("chase");
      await snap(`${String(stage.index + 1).padStart(2, "0")}-${stage.id}`, g, fx, i);
    }
    if (g.scene === "labyrinth" && g.sf === 80 && !taken.has("labyrinth")) {
      taken.add("labyrinth");
      await snap(`${String(stage.index + 1).padStart(2, "0")}-${stage.id}`, g, fx, i);
    }
    if (g.scene === "ending" && g.sf === 120 && !taken.has("ending")) {
      taken.add("ending");
      await snap(`${String(stage.index + 1).padStart(2, "0")}-ending`, g, fx, i);
    }

    if (taken.size >= want.size) break;
    if (g.stageId !== stage.id && g.scene !== "ending") break;
  }
}
