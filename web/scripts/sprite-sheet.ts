/**
 * Onion-skin check for the code-drawn rigs: renders each rig pose at 1:1 over the matching
 * frame of art/reference/sonny-animation-sheet.jpeg (plate at 100%, rig at 55%) plus the rig
 * alone, so line, proportion and pose can be compared with the canonical sheet.
 * Run from web/:  bun scripts/sprite-sheet.ts <out.png>
 */
import { createCanvas, loadImage } from "@napi-rs/canvas";
import sharp from "sharp";
import { drawSonny, type SonnyDraw } from "../game/render/sonny";

const SRC = "../art/reference/sonny-animation-sheet.jpeg";
const k = 2.501818;
const H = 440;
type Job = { box: number[]; d: Partial<SonnyDraw> & Pick<SonnyDraw, "view" | "action"> };
const jobs: Job[] = [
  { box: [930, 18, 1045, 222], d: { view: "front", action: "idle" } },
  { box: [50, 232, 152, 422], d: { view: "back", action: "walk", phase: Math.PI / 2 } },
  { box: [266, 232, 356, 422], d: { view: "back", action: "walk", phase: -Math.PI / 2 } },
  { box: [795, 18, 915, 222], d: { view: "side", action: "idle" } },
  { box: [566, 250, 704, 428], d: { view: "side", action: "walk", phase: 0.6 } },
  { box: [900, 250, 1044, 428], d: { view: "side", action: "walk", phase: -2.4 } },
];
const tiles: { buf: Buffer; w: number }[] = [];
for (const j of jobs) {
  const b = j.box;
  const buf = await sharp(SRC).extract({ left: Math.round(b[0] * k), top: Math.round(b[1] * k), width: Math.round((b[2] - b[0]) * k), height: Math.round((b[3] - b[1]) * k) }).resize({ height: H }).png().toBuffer();
  const m = await sharp(buf).metadata();
  tiles.push({ buf, w: Math.max(m.width!, 300) });
}
const W = tiles.reduce((a, t) => a + t.w * 2 + 24, 0);
const canvas = createCanvas(W, H + 20);
const ctx = canvas.getContext("2d");
ctx.fillStyle = "#efe0c0";
ctx.fillRect(0, 0, W, H + 20);
let x = 0;
const ANCHOR = { front: 128, back: 118, side: 104 } as const;
for (let i = 0; i < jobs.length; i++) {
  const img = await loadImage(tiles[i].buf);
  ctx.globalAlpha = 1;
  ctx.drawImage(img, x, 10);
  const d: SonnyDraw = { dir: 1, phase: 0, t: 0.5, time: 0, height: H, ...jobs[i].d } as SonnyDraw;
  ctx.globalAlpha = 0.55;
  drawSonny(ctx as unknown as CanvasRenderingContext2D, x + ANCHOR[d.view], 10 + H, d);
  ctx.globalAlpha = 1;
  drawSonny(ctx as unknown as CanvasRenderingContext2D, x + tiles[i].w + 12 + ANCHOR[d.view], 10 + H, d);
  x += tiles[i].w * 2 + 24;
}
await Bun.write(process.argv[2], canvas.toBuffer("image/png"));
console.log("wrote", process.argv[2], W);
