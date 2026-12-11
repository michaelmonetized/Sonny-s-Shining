/**
 * build-wall.ts — Level 1 back wall from berties-bustling-bubbles-keyart.jpeg (art review #2).
 *
 * Input: keyart-wallsrc.jpg (key-art crop at ~1:1, 1920 wide) from cut-plates.ts.
 * Output (web/public/game/canon/):
 *   wall-room.jpg     wall layer, crown molding down to the floor line (y 100..735 of the source):
 *                     perspective tin ceiling replaced by a flat cornice band, Bertie + his
 *                     frozen bottles removed (mirror repainted flat, bottle row refilled from the
 *                     plate's own shelves), clock hands painted out (drawn live in code at 11:47),
 *                     booth patrons / plant / sliced tables at both ends replaced by a flat
 *                     wainscot band (code booths and a plant stand in front of it in-game).
 *   wall-barfront.png the bar counter only (polygon mask), so the live Bertie cutout can stand
 *                     between the two layers.
 * Run from web/ after art:cut:  bun scripts/build-wall.ts
 */
import sharp from "sharp";
import { join, resolve } from "node:path";

const OUT = resolve(import.meta.dir, "..", "public", "game", "canon");
const SRC = join(OUT, "keyart-wallsrc.jpg");
const TOP = 100;
const FLOOR = 735;

const base = sharp(SRC);
const meta = await base.metadata();
const W = meta.width!;
const H = meta.height!;
const raw = await sharp(SRC).raw().toBuffer();
const px = (x: number, y: number) => {
  const i = (Math.round(y) * W + Math.round(x)) * 3;
  return `rgb(${raw[i]},${raw[i + 1]},${raw[i + 2]})`;
};

const INK = "#0d0a07";
const mirror = px(700, 362);
const face = px(962, 218);

const copy = async (sx: number, sy: number, w: number, h: number, dx: number, dy: number) => ({
  input: await sharp(SRC).extract({ left: sx, top: sy, width: w, height: h }).toBuffer(),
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
  <rect x="0" y="${TOP}" width="848" height="50" fill="#3a2216"/>
  <rect x="1036" y="${TOP}" width="${W - 1036}" height="50" fill="#3a2216"/>
  <line x1="0" y1="${TOP + 48}" x2="848" y2="${TOP + 48}" stroke="${INK}" stroke-width="4"/>
  <line x1="1036" y1="${TOP + 48}" x2="${W}" y2="${TOP + 48}" stroke="${INK}" stroke-width="4"/>
  <line x1="0" y1="${TOP + 14}" x2="848" y2="${TOP + 14}" stroke="#5a3523" stroke-width="3"/>
  <line x1="1036" y1="${TOP + 14}" x2="${W}" y2="${TOP + 14}" stroke="#5a3523" stroke-width="3"/>
  <!-- mirror repainted flat (removes Bertie's head and the frozen bottles) -->
  <rect x="672" y="338" width="542" height="210" fill="${mirror}"/>
  <polygon points="720,520 800,345 850,345 770,520" fill="#ffffff" opacity="0.28"/>
  <polygon points="1080,520 1150,345 1172,345 1102,520" fill="#ffffff" opacity="0.22"/>
  <!-- clock hands painted out -->
  <circle cx="942" cy="198" r="37" fill="${face}"/>
  <!-- right-edge patron removed: dark wood pilaster over the side-wall junction -->
  <rect x="1782" y="${TOP + 48}" width="${W - 1782}" height="${FLOOR - TOP - 48}" fill="#4f2918" stroke="${INK}" stroke-width="4"/>
  <rect x="1800" y="${TOP + 70}" width="${W - 1818}" height="${FLOOR - TOP - 100}" rx="6" fill="#5b301d" stroke="${INK}" stroke-width="2.5"/>
  <line x1="1812" y1="${TOP + 80}" x2="1812" y2="${FLOOR - 40}" stroke="#7a4429" stroke-width="4"/>
  ${wainscot(0, 472, 594)}
  ${wainscot(1408, W, 598)}
</svg>`;

const composites = [
  { input: Buffer.from(svg), left: 0, top: 0 },
  // bottle row refilled from the plate's own shelves (behind where Bertie stood); after the
  // mirror paint so bottle necks are not cut flat
  await copy(470, 540, 290, 115, 760, 540),
  await copy(1150, 540, 100, 115, 1050, 540),
];
const painted = await sharp(SRC).composite(composites).png().toBuffer();
await sharp(painted)
  .extract({ left: 0, top: TOP, width: W, height: FLOOR - TOP })
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(join(OUT, "wall-room.jpg"));

// Bar counter: polygon-masked, with Bertie's arms replaced by counter-top from the left run.
const barTop = 640;
const barBottom = H;
const counterSrc = await sharp(SRC).composite([await copy(470, 650, 300, 60, 800, 650)]).png().toBuffer();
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
  .png({ compressionLevel: 9 })
  .toFile(join(OUT, "wall-barfront.png"));
console.log("ok wall-room.jpg", W, FLOOR - TOP, "| wall-barfront.png 1110x" + bh, "(x offset 390, y offset", barTop - TOP, ")");
