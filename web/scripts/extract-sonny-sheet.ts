/**
 * extract-sonny-sheet.ts
 * Extracts the 12 clean hand-inked poses from rows 2 and 3 of art/reference/sonny-animation-sheet.jpeg
 * (4 back-walk poses, 3 side-run poses, 5 bowling poses) — deliberately skipping smudged row-1 feet.
 *
 * Outputs into _overhaul-raw/sheet-ink/:
 *   - individual transparent ink PNGs (sonny-ink-*.png)
 *   - a clean composite reference sheet on #FF00FF magenta (sonny-rows23-ink-grid.png) for faithful cel colorization
 *
 * Run from web/:  bun scripts/extract-sonny-sheet.ts
 */
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..", "..");
const SRC = join(ROOT, "art", "reference", "sonny-animation-sheet.jpeg");
const OUT = join(ROOT, "_overhaul-raw", "sheet-ink");
mkdirSync(OUT, { recursive: true });

const meta = await sharp(SRC).metadata();
const W = meta.width!;
const H = meta.height!;

// Normalized [x0, y0, x1, y1] fractions verified on 2752x1536 sonny-animation-sheet.jpeg
const POSES: Array<{ id: string; box: [number, number, number, number] }> = [
  // Row 2 left: 4 back-walk poses
  { id: "walk_back_0", box: [0.03, 0.37, 0.145, 0.69] },
  { id: "walk_back_1", box: [0.145, 0.37, 0.245, 0.69] },
  { id: "walk_back_2", box: [0.235, 0.37, 0.34, 0.69] },
  { id: "walk_back_3", box: [0.33, 0.37, 0.445, 0.69] },
  // Row 2 right: 3 side-run poses
  { id: "run_side_0", box: [0.505, 0.405, 0.665, 0.695] },
  { id: "run_side_1", box: [0.66, 0.405, 0.82, 0.695] },
  { id: "run_side_2", box: [0.815, 0.405, 0.985, 0.695] },
  // Row 3: 5 bowling poses (heavy swing windup -> release -> follow-through)
  { id: "bowl_0", box: [0.055, 0.69, 0.20, 0.99] },
  { id: "bowl_1", box: [0.245, 0.69, 0.40, 0.99] },
  { id: "bowl_2", box: [0.415, 0.70, 0.595, 0.99] },
  { id: "bowl_3", box: [0.60, 0.70, 0.805, 0.99] },
  { id: "bowl_4", box: [0.825, 0.69, 0.975, 0.99] },
];

function dilate(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let k = -r; k <= r && !v; k++) {
        const xx = x + k;
        if (xx >= 0 && xx < w && src[y * w + xx]) v = 1;
      }
      tmp[y * w + x] = v;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let k = -r; k <= r && !v; k++) {
        const yy = y + k;
        if (yy >= 0 && yy < h && tmp[yy * w + x]) v = 1;
      }
      out[y * w + x] = v;
    }
  }
  return out;
}

function floodFromBorder(passable: Uint8Array, w: number, h: number): Uint8Array {
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let sp = 0;
  const push = (i: number) => {
    if (passable[i] && !seen[i]) {
      seen[i] = 1;
      stack[sp++] = i;
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (sp > 0) {
    const i = stack[--sp];
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < w * (h - 1)) push(i + w);
  }
  return seen;
}

function largestComponent(mask: Uint8Array, w: number, h: number): Uint8Array {
  const labels = new Int32Array(w * h);
  const sizes: number[] = [0];
  const stack = new Int32Array(w * h);
  let next = 1;
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || labels[s]) continue;
    let sp = 0;
    let sz = 0;
    stack[sp++] = s;
    labels[s] = next;
    while (sp > 0) {
      const i = stack[--sp];
      sz++;
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = yy * w + xx;
          if (mask[j] && !labels[j]) {
            labels[j] = next;
            stack[sp++] = j;
          }
        }
      }
    }
    sizes.push(sz);
    next++;
  }
  let best = 1;
  for (let k = 1; k < sizes.length; k++) if (sizes[k] > sizes[best]) best = k;
  const out = new Uint8Array(w * h);
  // Keep largest + any connected piece >= 4% of largest (e.g. detached bowling ball in bowl_2/3)
  const thresh = sizes[best] * 0.04;
  for (let i = 0; i < w * h; i++) if (labels[i] && sizes[labels[i]] >= thresh) out[i] = 1;
  return out;
}

const cellW = 360;
const cellH = 360;
const cols = 4;
const rows = 3;
const gridComposites: sharp.OverlayOptions[] = [];

for (let idx = 0; idx < POSES.length; idx++) {
  const p = POSES[idx];
  const left = Math.max(0, Math.round(p.box[0] * W));
  const top = Math.max(0, Math.round(p.box[1] * H));
  const width = Math.min(W - left, Math.round((p.box[2] - p.box[0]) * W));
  const height = Math.min(H - top, Math.round((p.box[3] - p.box[1]) * H));

  const { data, info } = await sharp(SRC)
    .extract({ left, top, width, height })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const cw = info.width;
  const ch = info.height;
  const n = cw * ch;
  const ink = new Uint8Array(n);
  const paper = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    ink[i] = lum < 175 ? 1 : 0;
    paper[i] = lum > 235 ? 1 : 0;
  }

  const sealed = dilate(ink, cw, ch, 3);
  const passable = new Uint8Array(n);
  for (let i = 0; i < n; i++) passable[i] = sealed[i] ? 0 : 1;
  const bg = floodFromBorder(passable, cw, ch);
  const nearBg = dilate(bg, cw, ch, 2);
  const fgRaw = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (bg[i]) continue;
    if (nearBg[i] && !ink[i] && paper[i]) continue;
    fgRaw[i] = 1;
  }
  const fg = largestComponent(fgRaw, cw, ch);

  let x0 = cw,
    y0 = ch,
    x1 = 0,
    y1 = 0;
  for (let i = 0; i < n; i++) {
    data[i * 4 + 3] = fg[i] ? 255 : 0;
    if (fg[i]) {
      const x = i % cw;
      const y = (i - x) / cw;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  const pad = 6;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(cw - 1, x1 + pad);
  y1 = Math.min(ch - 1, y1 + pad);

  const trimmed = await sharp(data, { raw: { width: cw, height: ch, channels: 4 } })
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .png()
    .toBuffer();

  const outFile = join(OUT, `sonny-ink-${p.id}.png`);
  await Bun.write(outFile, trimmed);

  const fit = await sharp(trimmed)
    .resize({ width: cellW - 28, height: cellH - 28, fit: "inside", kernel: "lanczos3" })
    .png()
    .toBuffer();
  const fm = await sharp(fit).metadata();
  const gx = (idx % cols) * cellW + Math.round((cellW - fm.width!) / 2);
  const gy = Math.floor(idx / cols) * cellH + (cellH - 14 - fm.height!); // anchor soles at bottom of cell
  gridComposites.push({ input: fit, left: gx, top: gy });
  console.log(`ok ${p.id.padEnd(12)} ${x1 - x0 + 1}x${y1 - y0 + 1}`);
}

await sharp({
  create: { width: cols * cellW, height: rows * cellH, channels: 4, background: { r: 255, g: 0, b: 255, alpha: 1 } },
})
  .composite(gridComposites)
  .png()
  .toFile(join(OUT, "sonny-rows23-ink-grid.png"));

console.log("Wrote _overhaul-raw/sheet-ink/sonny-rows23-ink-grid.png (1440x1080)");
