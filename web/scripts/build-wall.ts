/**
 * build-wall.ts — Level 1 back wall directly from art/reference/berties-bustling-bubbles-keyart.jpeg.
 *
 * Output (web/public/game/canon/):
 *   wall-room.jpg     wall layer, crown molding down to the floor line (y 100..735 of 1920-wide wall crop):
 *                     flat cornice, Bertie + frozen bottles removed, clean bottle row above counter (h=96),
 *                     clock hands removed (drawn live in code), right window smoke preserved, wainscot ends.
 *   wall-barfront.png the bar counter only (polygon mask), patched from a straight counter section (no U-end).
 * Run from web/:  bun scripts/build-wall.ts
 */
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..", "..");
const KEYART = join(ROOT, "art", "reference", "berties-bustling-bubbles-keyart.jpeg");
const OUT = resolve(import.meta.dir, "..", "public", "game", "canon");
mkdirSync(OUT, { recursive: true });

// Extract the same 1920-wide wall crop directly in memory (no unused keyart-wallsrc.jpg in public/)
const BOX_SCALE = 2.501818;
const keyMeta = await sharp(KEYART).metadata();
const cropRegion = {
  left: Math.round(196 * BOX_SCALE),
  top: 0,
  width: Math.min(keyMeta.width!, Math.round(918 * BOX_SCALE)) - Math.round(196 * BOX_SCALE),
  height: Math.min(keyMeta.height!, Math.round(302 * BOX_SCALE)),
};
const srcPng = await sharp(KEYART)
  .extract(cropRegion)
  .resize({ width: 1920, kernel: "lanczos3" })
  .png()
  .toBuffer();

const TOP = 100;
const FLOOR = 735;
const meta = await sharp(srcPng).metadata();
const W = meta.width!;
const H = meta.height!;
const raw = await sharp(srcPng).raw().toBuffer();
const px = (x: number, y: number) => {
  const i = (Math.round(y) * W + Math.round(x)) * 3;
  return `rgb(${raw[i]},${raw[i + 1]},${raw[i + 2]})`;
};

const INK = "#0d0a07";
const mirror = px(700, 362);
const face = px(962, 218);
const smokeCol = px(1826, 536);

const copy = async (sx: number, sy: number, w: number, h: number, dx: number, dy: number) => ({
  input: await sharp(srcPng).extract({ left: sx, top: sy, width: w, height: h }).toBuffer(),
  left: dx,
  top: dy,
});

function wainscot(x0: number, x1: number, top: number) {
  let s = `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${H - top}" fill="#5b301d"/>`;
  s += `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="14" fill="#7a4429" stroke="${INK}" stroke-width="3"/>`;
  for (let x = x0 + 20; x < x1 - 60; x += 110) {
    s += `<rect x="${x}" y="${top + 30}" width="90" height="${FLOOR - top - 50}" rx="4" fill="#53291a" stroke="${INK}" stroke-width="2.5"/>`;
    s += `<line x1="${x + 8}" y1="${top + 38}" x2="${x + 8}" y2="${FLOOR - 28}" stroke="#7a4429" stroke-width="3"/>`;
  }
  s += `<line x1="${x0}" y1="${FLOOR}" x2="${x1}" y2="${FLOOR}" stroke="${INK}" stroke-width="4"/>`;
  return s;
}

const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <!-- flat cornice replaces the perspective tin ceiling (clock left intact) -->
  <rect x="0" y="${TOP}" width="${W}" height="50" fill="#3a2216"/>
  <line x1="0" y1="${TOP + 48}" x2="${W}" y2="${TOP + 48}" stroke="${INK}" stroke-width="4"/>
  <line x1="0" y1="${TOP + 14}" x2="${W}" y2="${TOP + 14}" stroke="#5a3523" stroke-width="3"/>
  <!-- mirror repainted flat (removes Bertie's head and frozen bottles) -->
  <rect x="672" y="338" width="542" height="222" fill="${mirror}"/>
  <polygon points="720,540 800,345 850,345 770,540" fill="#ffffff" opacity="0.28"/>
  <polygon points="1080,540 1150,345 1172,345 1102,540" fill="#ffffff" opacity="0.22"/>
  <!-- flat dark bar back below bottle shelf (prevents duplicate counter U-end) -->
  <rect x="672" y="636" width="542" height="${FLOOR - 636}" fill="#4a2614"/>
  <!-- clock hands painted out -->
  <circle cx="942" cy="198" r="35" fill="${face}"/>
  <!-- right-edge pilaster over side-wall junction -->
  <rect x="1870" y="${TOP + 48}" width="${W - 1870}" height="${FLOOR - TOP - 48}" fill="#4f2918" stroke="${INK}" stroke-width="4"/>
  <line x1="1886" y1="${TOP + 70}" x2="1886" y2="${FLOOR - 40}" stroke="#7a4429" stroke-width="4"/>
  ${wainscot(0, 472, 594)}
  ${wainscot(1408, W, 598)}
</svg>`;

// Soft pointed cel smoke wisp continuation over the patched glass so smoke finishes naturally above the sill
const smokeFinishSvg = `<svg width="64" height="36" xmlns="http://www.w3.org/2000/svg">
  <path d="M 16,0 Q 34,6 30,18 Q 26,24 14,22 Q 20,14 8,6 Z" fill="${smokeCol}" opacity="0.72"/>
  <path d="M 17,0 Q 35,6 31,18 Q 26,24 14,22" fill="none" stroke="${INK}" stroke-width="2" opacity="0.45"/>
</svg>`;

const composites = [
  { input: Buffer.from(svg), left: 0, top: 0 },
  // Bottle row refilled cleanly below mirror (y=558, h=78 -> zero shelf-back white boxes, zero counter U-end)
  await copy(520, 558, 240, 78, 672, 558),
  await copy(520, 558, 240, 78, 912, 558),
  await copy(560, 558, 62, 78, 1152, 558),
  // Right window bottom-right: replace ONLY wolf patron's ears with matching glass, then restore clean vertical frame & sill!
  await copy(1716, 544, 62, 26, 1774, 544),
  // Clean horizontal bottom window sill + silver molding stopping neatly at right inner vertical frame
  await copy(1560, 568, 76, 30, 1770, 568),
  // Clean right vertical inner silver + outer wood window frame copied from smoke-free band y=506..546
  await copy(1834, 506, 36, 40, 1834, 544),
  // Clean outer bottom-right wood frame corner join (y=580..598)
  await copy(1580, 580, 56, 18, 1814, 580),
  // Natural smoke wisp finish above sill
  { input: Buffer.from(smokeFinishSvg), left: 1806, top: 539 },
  // Clock cap restored over flat cornice
  await copy(902, 108, 76, 22, 902, 108),
  await copy(872, 128, 136, 24, 872, 128),
];
const painted = await sharp(srcPng).composite(composites).png().toBuffer();
await sharp(painted)
  .extract({ left: 0, top: TOP, width: W, height: FLOOR - TOP })
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(join(OUT, "wall-room.jpg"));

// Bar counter: polygon-masked, with Bertie's middle arms painted out cleanly as flat cel mahogany counter
const barTop = 640;
const barBottom = H;
const barPatchSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <!-- dark back bar recess behind counter -->
  <rect x="780" y="650" width="372" height="44" fill="#502a18"/>
  <line x1="780" y1="694" x2="1152" y2="694" stroke="${INK}" stroke-width="3.5"/>
  <!-- flat mahogany counter surface matching key-art tone -->
  <rect x="780" y="696" width="372" height="24" fill="#7c4627"/>
</svg>`;
const counterSrc = await sharp(srcPng)
  .composite([{ input: Buffer.from(barPatchSvg), left: 0, top: 0 }])
  .png()
  .toBuffer();
const counter = await sharp(counterSrc)
  .extract({ left: 0, top: barTop, width: W, height: barBottom - barTop })
  .ensureAlpha()
  .raw()
  .toBuffer();
const poly: [number, number][] = [
  [398, barBottom], [398, 702], [412, 674], [446, 657], [1428, 655], [1462, 668], [1490, 702], [1490, barBottom],
].map(([x, y]) => [x, y - barTop]);
const bw = W;
const bh = barBottom - barTop;
for (let y = 0; y < bh; y++) {
  for (let x = 0; x < bw; x++) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    counter[(y * bw + x) * 4 + 3] = inside ? 255 : 0;
  }
}
await sharp(counter, { raw: { width: bw, height: bh, channels: 4 } })
  .extract({ left: 390, top: 0, width: 1110, height: bh })
  .png({ compressionLevel: 9, palette: true, quality: 92, dither: 0 })
  .toFile(join(OUT, "wall-barfront.png"));
console.log("ok wall-room.jpg", W, FLOOR - TOP, "| wall-barfront.png 1110x" + bh);
