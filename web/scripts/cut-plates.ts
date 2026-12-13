/**
 * cut-plates.ts — derive transparent game sprites from the canonical plates in art/reference/.
 *
 * Algorithm (per cutout):
 *   1. crop the plate by the manifest box (full-res)
 *   2. ink = near-black pixels; dilate ink by 2px to seal hairline outline gaps
 *   3. flood-fill every non-ink pixel reachable from the crop border => parchment background
 *   4. strip the 3px parchment halo that the dilation left outside the outline
 *   5. keep the largest 8-connected component (+ any >= minFrac of it) => drops speckles,
 *      motion lines, lettering and floor brush-strokes that do not touch the figure
 *   6. trim, resize (lanczos) to the target height, write PNG with alpha
 *
 * Run from web/:  bun run art:cut
 */
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

type Box = [number, number, number, number];
type Cutout = {
  id: string;
  plate: string;
  box: Box;
  height: number;
  minFrac?: number;
  /** preview-coord seeds inside sealed ink that are negative space (flood -> transparent) */
  holes?: [number, number][];
  /** preview-coord polygons of attached debris to erase */
  erase?: [number, number][][];
  /** crop edges allowed to seed the background flood (default all four) */
  openEdges?: ("top" | "bottom" | "left" | "right")[];
};
type Letter = { id: string; plate: string; box: Box; height: number };
type Plate = { id: string; plate: string; box: Box; width: number };
type Manifest = { boxScale: number; outDir: string; cutouts: Cutout[]; plates: Plate[]; letters: Letter[] };

const ROOT = resolve(import.meta.dir, "..", "..");
const REF = join(ROOT, "art", "reference");
const manifest = JSON.parse(
  readFileSync(join(ROOT, "art", "pipeline", "cutouts.json"), "utf8"),
) as Manifest;
const OUT = join(ROOT, manifest.outDir);
mkdirSync(OUT, { recursive: true });

const INK_LUM = 78;

function scaleBox(box: Box, meta: { width: number; height: number }) {
  const s = manifest.boxScale;
  const left = Math.max(0, Math.round(box[0] * s));
  const top = Math.max(0, Math.round(box[1] * s));
  const right = Math.min(meta.width, Math.round(box[2] * s));
  const bottom = Math.min(meta.height, Math.round(box[3] * s));
  return { left, top, width: right - left, height: bottom - top };
}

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

function floodBorder(
  passable: Uint8Array,
  w: number,
  h: number,
  edges: string[] = ["top", "bottom", "left", "right"],
  seeds: number[] = [],
): Uint8Array {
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
    if (edges.includes("top")) push(x);
    if (edges.includes("bottom")) push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    if (edges.includes("left")) push(y * w);
    if (edges.includes("right")) push(y * w + w - 1);
  }
  for (const sd of seeds) push(sd);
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

function components(mask: Uint8Array, w: number, h: number) {
  const label = new Int32Array(w * h);
  const sizes: number[] = [0];
  const stack = new Int32Array(w * h);
  let next = 1;
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || label[s]) continue;
    let sp = 0;
    let size = 0;
    stack[sp++] = s;
    label[s] = next;
    while (sp > 0) {
      const i = stack[--sp];
      size++;
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = yy * w + xx;
          if (mask[j] && !label[j]) {
            label[j] = next;
            stack[sp++] = j;
          }
        }
      }
    }
    sizes.push(size);
    next++;
  }
  return { label, sizes };
}

async function cut(c: Cutout) {
  const src = join(REF, c.plate);
  const meta = await sharp(src).metadata();
  const region = scaleBox(c.box, { width: meta.width!, height: meta.height! });
  const { data, info } = await sharp(src)
    .extract(region)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const n = w * h;
  const ink = new Uint8Array(n);
  const parchmentLike = new Uint8Array(n);
  // Measure exact warm-parchment background color from non-ink border pixels of this crop
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let bgN = 0;
  const sampleBorder = (x: number, y: number) => {
    const j = (y * w + x) * 4;
    const r = data[j];
    const g = data[j + 1];
    const b = data[j + 2];
    if (r > 180 && g > 155 && b > 105 && r - b >= 20) {
      bgR += r;
      bgG += g;
      bgB += b;
      bgN++;
    }
  };
  for (let x = 0; x < w; x += 4) {
    sampleBorder(x, 0);
    sampleBorder(x, h - 1);
  }
  for (let y = 0; y < h; y += 4) {
    sampleBorder(0, y);
    sampleBorder(w - 1, y);
  }
  const refR = bgN > 10 ? bgR / bgN : 230;
  const refG = bgN > 10 ? bgG / bgN : 213;
  const refB = bgN > 10 ? bgB / bgN : 181;

  for (let i = 0; i < n; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    ink[i] = lum < INK_LUM && sat < 70 ? 1 : 0;
    // Strict warm-parchment match: excludes white shirts, grey metal, pink fabric, and tan skin!
    parchmentLike[i] =
      Math.abs(r - refR) <= 24 && Math.abs(g - refG) <= 24 && Math.abs(b - refB) <= 26 && r - b >= 24 ? 1 : 0;
  }
  const sealed = dilate(ink, w, h, 2);
  const passable = new Uint8Array(n);
  for (let i = 0; i < n; i++) passable[i] = sealed[i] ? 0 : 1;
  const s0 = manifest.boxScale;
  const toLocal = (px: number, py: number) => [Math.round(px * s0) - region.left, Math.round(py * s0) - region.top];
  const seeds: number[] = [];
  for (const [hx, hy] of c.holes ?? []) {
    const [lx, ly] = toLocal(hx, hy);
    let found = -1;
    // Only allow a tiny +-4px (1.6 preview px) nudge — never jump onto neighboring character parts!
    for (let rad = 0; rad <= 4 && found < 0; rad += 1) {
      for (let dy = -rad; dy <= rad && found < 0; dy += 1) {
        for (let dx = -rad; dx <= rad && found < 0; dx += 1) {
          const sx = lx + dx;
          const sy = ly + dy;
          if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
          const idx = sy * w + sx;
          if (parchmentLike[idx] && passable[idx]) found = idx;
        }
      }
    }
    if (found < 0) {
      console.log(`WARN ${c.id}: hole seed ${hx},${hy} is not parchment; skipped`);
      continue;
    }
    seeds.push(found);
  }
  const bg = floodBorder(passable, w, h, c.openEdges, seeds);
  for (const poly of c.erase ?? []) {
    const pts = poly.map(([px, py]) => toLocal(px, py));
    const ys = pts.map((p) => p[1]);
    for (let y = Math.max(0, Math.min(...ys)); y <= Math.min(h - 1, Math.max(...ys)); y++) {
      for (let x = 0; x < w; x++) {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i];
          const [xj, yj] = pts[j];
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) bg[y * w + x] = 1;
      }
    }
  }
  const nearBg = dilate(bg, w, h, 3);
  const fg = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (bg[i]) continue;
    if (nearBg[i] && !ink[i] && parchmentLike[i]) continue;
    fg[i] = 1;
  }
  const { label, sizes } = components(fg, w, h);
  let largest = 1;
  for (let k = 1; k < sizes.length; k++) if (sizes[k] > sizes[largest]) largest = k;
  const minSize = sizes[largest] * (c.minFrac ?? 1);
  const keep = new Uint8Array(sizes.length);
  for (let k = 1; k < sizes.length; k++) keep[k] = sizes[k] >= minSize ? 1 : 0;
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  let kept = 0;
  for (let i = 0; i < n; i++) {
    const on = keep[label[i]] === 1;
    data[i * 4 + 3] = on ? 255 : 0;
    if (on) {
      kept++;
      const x = i % w;
      const y = (i - x) / w;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (kept === 0) throw new Error(`${c.id}: empty cutout`);
  const pad = 4;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(w - 1, x1 + pad);
  y1 = Math.min(h - 1, y1 + pad);
  const out = join(OUT, `${c.id}.png`);
  const res = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .resize({ height: c.height, kernel: "lanczos3" })
    .png({ compressionLevel: 9, palette: true, quality: 92, dither: 0 })
    .toFile(out);
  // Self-check: corners must be transparent and coverage sane.
  const check = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cw = check.info.width;
  const ch = check.info.height;
  const a = (x: number, y: number) => check.data[(y * cw + x) * 4 + 3];
  let opaque = 0;
  for (let i = 0; i < cw * ch; i++) if (check.data[i * 4 + 3] > 128) opaque++;
  const coverage = opaque / (cw * ch);
  const cornersClear = c.openEdges ? true : [a(0, 0), a(cw - 1, 0), a(0, ch - 1), a(cw - 1, ch - 1)].every((v) => v < 32);
  const ok = cornersClear && coverage > 0.12 && coverage < 0.95;
  console.log(
    `${ok ? "ok  " : "WARN"} ${c.id.padEnd(16)} ${res.width}x${res.height} coverage=${coverage.toFixed(2)}`,
  );
  if (!ok) process.exitCode = 1;
}

async function plate(p: Plate) {
  const src = join(REF, p.plate);
  const meta = await sharp(src).metadata();
  const region = scaleBox(p.box, { width: meta.width!, height: meta.height! });
  const out = join(OUT, `${p.id}.jpg`);
  const res = await sharp(src)
    .extract(region)
    .resize({ width: p.width, kernel: "lanczos3" })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(out);
  console.log(`ok   ${p.id.padEnd(16)} ${res.width}x${res.height}`);
}

/** Hand lettering: alpha from ink darkness, speckles dropped (fonts only for dynamic text). */
async function letter(l: Letter) {
  const src = join(REF, l.plate);
  const meta = await sharp(src).metadata();
  const region = scaleBox(l.box, { width: meta.width!, height: meta.height! });
  const { data, info } = await sharp(src).extract(region).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const n = w * h;
  const dark = new Uint8Array(n);
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    lum[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    dark[i] = lum[i] < 110 ? 1 : 0;
  }
  const { label, sizes } = components(dark, w, h);
  const largest = Math.max(...sizes.slice(1));
  const keepMask = new Uint8Array(n);
  for (let i = 0; i < n; i++) keepMask[i] = label[i] && sizes[label[i]] >= largest * 0.04 ? 1 : 0;
  const near = dilate(keepMask, w, h, 2);
  for (let i = 0; i < n; i++) {
    const a = near[i] ? Math.max(0, Math.min(1, (215 - lum[i]) / 110)) : 0;
    data[i * 4] = 13;
    data[i * 4 + 1] = 10;
    data[i * 4 + 2] = 7;
    data[i * 4 + 3] = Math.round(a * 255);
  }
  const out = join(OUT, `${l.id}.png`);
  const res = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .trim({ threshold: 1 })
    .resize({ height: l.height, kernel: "lanczos3" })
    .png({ compressionLevel: 9, palette: true, quality: 92, dither: 0 })
    .toFile(out);
  console.log(`ok   ${l.id.padEnd(16)} ${res.width}x${res.height}`);
}

const only = process.argv[2];
for (const c of manifest.cutouts) if (!only || c.id.startsWith(only)) await cut(c);
for (const p of manifest.plates) if (!only || p.id.startsWith(only)) await plate(p);
for (const l of manifest.letters ?? []) if (!only || l.id.startsWith(only)) await letter(l);
