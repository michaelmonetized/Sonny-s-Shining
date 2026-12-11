/**
 * Offline end-to-end visual check: runs the seeded bot through the real sim and renders
 * selected frames with the real renderer via @napi-rs/canvas (no browser needed).
 * Run from web/:  bun scripts/render-frames.ts <outDir> [seed]
 */
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { ASSET_IDS, type Assets } from "../game/engine/assets";
import { botInput, createBot } from "../game/logic/bot";
import { createGame, stepGame } from "../game/logic/game";
import { drawGame } from "../game/render/draw";
import { createFx, fxEvent, stepFx } from "../game/render/fx";

const out = process.argv[2] ?? "/tmp";
const seed = Number(process.argv[3] ?? 1935);
const dir = join(import.meta.dir, "..", "public", "game", "canon");
const A: Record<string, unknown> = {};
for (const id of ASSET_IDS) {
  if (readdirSync(dir).includes(id)) A[id] = await loadImage(join(dir, id));
}
void GlobalFonts;
const canvas = createCanvas(1920, 1080);
const ctx = canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
const g = createGame(seed);
const bot = createBot();
const fx = createFx();
const F = { display: "serif", hand: "sans-serif" };
const shots: Record<string, number[]> = { title: [5], intro: [60, 200], room: [40, 400, 900], bossCard: [60], boss: [100, 400, 700], finisher: [60, 200, 380], results: [60], next: [60] };
const taken = new Set<string>();
let lastScene = "";
for (let i = 0; i < 60 * 60 * 6; i++) {
  stepGame(g, botInput(bot, g));
  for (const e of g.events) fxEvent(fx, e, g.scene === "boss" ? "boss" : "room", 1, false);
  g.events.length = 0;
  stepFx(fx);
  if (g.scene !== lastScene) lastScene = g.scene;
  const want = shots[g.scene];
  if (want?.includes(g.sf) && !taken.has(`${g.scene}-${g.sf}`)) {
    taken.add(`${g.scene}-${g.sf}`);
    drawGame(ctx, g, A as Assets, fx, F, i, new Set());
    await Bun.write(join(out, `frame-${g.scene}-${g.sf}.png`), canvas.toBuffer("image/png"));
    console.log("shot", g.scene, g.sf);
  }
  if (g.scene === "next" && g.sf > 70) break;
}
