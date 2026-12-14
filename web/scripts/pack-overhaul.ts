/**
 * pack-overhaul.ts
 * Extracts, chroma-keys (magenta #FF00FF / green #00FF00 / ink-sealed white), spill-suppresses,
 * scale-normalizes, sole-pivot-anchors, and packs every Level 1 + Shared overhaul sprite sheet
 * and painted background into content-hashed WebP atlases (hard cap <= 2048x2048 per atlas)
 * under web/public/game/overhaul/, and generates web/game/render/atlasData.ts.
 *
 * Run from web/:  bun scripts/pack-overhaul.ts
 */
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..", "..");
const GEN = join(ROOT, "_overhaul-raw", "gen");
const OUT_DIR = resolve(import.meta.dir, "..", "public", "game", "overhaul");
const ATLAS_TS = resolve(import.meta.dir, "..", "game", "render", "atlasData.ts");

mkdirSync(OUT_DIR, { recursive: true });
// Clean old hashed files before repacking
for (const f of readdirSync(OUT_DIR)) {
  if (f.endsWith(".webp") || f.endsWith(".png")) rmSync(join(OUT_DIR, f));
}

type ChromaMode = "magenta" | "green" | "white";
type PivotMode = "sole" | "torsoSole" | "center" | "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

interface ExtractSpec {
  id: string;
  src: string;
  /** Fractional crop [x0, y0, x1, y1] in 0..1 */
  box: [number, number, number, number];
  chroma: ChromaMode;
  targetH: number;
  pivot: PivotMode;
  /** Optional nose-locked horizontal pivot offset from maxOpaqueX (clamped to [0, rw]) for wide trailing-smear frames */
  pivotXFromRight?: number;
  flipX?: boolean;
  /** Keep small disconnected pieces like sparks/stars/speed-lines (default true for fx/smear) */
  keepSmall?: boolean;
  /** Preserve target refH separately from trimmed height (for crouch/squash frames so scale stays uniform!) */
  refH?: number;
  /** Strip translucent outer pink/magenta glow halos up to dark ink outlines (e.g. lamp glow, dash ghosting) */
  stripHalo?: boolean;
  /** Optional max width cap (px) keeping wide combat sprites <= 620px for 640x640 hit-flash scratch while preserving apparent scale via refH */
  maxW?: number;
  /** Flood-fill chroma strictly from sheet borders (protects interior colors inside closed circular medallions!) */
  borderFlood?: boolean;
}

function gridBox(cols: number, rows: number, col: number, row: number, padX = 0.004, padY = 0.004): [number, number, number, number] {
  return [
    Math.max(0, col / cols + padX),
    Math.max(0, row / rows + padY),
    Math.min(1, (col + 1) / cols - padX),
    Math.min(1, (row + 1) / rows - padY),
  ];
}

function isChromaPixel(r: number, g: number, b: number, mode: ChromaMode): boolean {
  if (mode === "magenta") {
    // Pure magenta (#FF00FF), near-magenta fringes, AND dark magenta shadow ovals under shoes
    const minRB = Math.min(r, b);
    const diffRB = Math.abs(r - b);
    if (r > 155 && b > 155 && g < 115 && minRB - g > 65) return true;
    // Soft shadow oval on magenta ground (purple-magenta hue: r & b close, both clearly higher than g)
    if (r > 95 && b > 95 && diffRB < 45 && minRB - g > 50 && g < 75) return true;
    return false;
  }
  if (mode === "green") {
    const maxRB = Math.max(r, b);
    if (g > 155 && r < 115 && b < 115 && g - maxRB > 65) return true;
    if (g > 105 && g - maxRB > 55 && maxRB < 85) return true;
    return false;
  }
  // White chroma (only used on ink-sealed sonny_run_side_8!)
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  return r > 236 && g > 236 && b > 236 && sat < 16;
}

function dilateMask(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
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

function floodBorder(passable: Uint8Array, w: number, h: number): Uint8Array {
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

interface CutSprite {
  id: string;
  buf: Buffer;
  w: number;
  h: number;
  refH: number;
  pivotX: number;
  pivotY: number;
}

interface SheetCacheEntry {
  data: Buffer;
  width: number;
  height: number;
  chromaMasks: Map<string, { bg: Uint8Array; labels: Int32Array; comps: Array<{ id: number; x0: number; y0: number; x1: number; y1: number; size: number; cx: number; cy: number }> }>;
}

const imgCache = new Map<string, SheetCacheEntry>();
async function loadRawSrc(file: string): Promise<SheetCacheEntry> {
  let hit = imgCache.get(file);
  if (!hit) {
    const p = join(GEN, file);
    const { data, info } = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    hit = { data, width: info.width, height: info.height, chromaMasks: new Map() };
    imgCache.set(file, hit);
  }
  return hit;
}

/** Run connected-component labeling ONCE per source sheet so wide outstretched poses NEVER clip across grid lines! */
function getSheetComponents(src: SheetCacheEntry, chroma: ChromaMode, borderFlood = false) {
  const cacheKey = `${chroma}:${borderFlood ? "flood" : "global"}`;
  let hit = src.chromaMasks.get(cacheKey);
  if (hit) return hit;
  const w = src.width;
  const h = src.height;
  const n = w * h;
  const bg = new Uint8Array(n);
  if (chroma === "white") {
    const ink = new Uint8Array(n);
    const white = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const r = src.data[i * 4],
        g = src.data[i * 4 + 1],
        b = src.data[i * 4 + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      ink[i] = lum < 96 ? 1 : 0;
      white[i] = isChromaPixel(r, g, b, "white") ? 1 : 0;
    }
    const sealed = dilateMask(ink, w, h, 1);
    const pass = new Uint8Array(n);
    for (let i = 0; i < n; i++) pass[i] = !sealed[i] && white[i] ? 1 : 0;
    const outer = floodBorder(pass, w, h);
    const nearOuter = dilateMask(outer, w, h, 2);
    for (let i = 0; i < n; i++) if (outer[i] || (nearOuter[i] && !ink[i] && white[i])) bg[i] = 1;
  } else if (borderFlood) {
    const pass = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (isChromaPixel(src.data[i * 4], src.data[i * 4 + 1], src.data[i * 4 + 2], chroma)) pass[i] = 1;
    }
    const outer = floodBorder(pass, w, h);
    for (let i = 0; i < n; i++) bg[i] = outer[i];
  } else {
    for (let i = 0; i < n; i++) {
      if (isChromaPixel(src.data[i * 4], src.data[i * 4 + 1], src.data[i * 4 + 2], chroma)) bg[i] = 1;
    }
  }

  const labels = new Int32Array(n);
  const comps: Array<{ id: number; x0: number; y0: number; x1: number; y1: number; size: number; cx: number; cy: number }> = [];
  const stack = new Int32Array(n);
  let next = 1;
  for (let s = 0; s < n; s++) {
    if (bg[s] || labels[s]) continue;
    let sp = 0;
    let sz = 0;
    let x0 = w,
      y0 = h,
      x1 = 0,
      y1 = 0;
    let sumX = 0,
      sumY = 0;
    stack[sp++] = s;
    labels[s] = next;
    while (sp > 0) {
      const i = stack[--sp];
      sz++;
      const x = i % w;
      const y = (i - x) / w;
      sumX += x;
      sumY += y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = yy * w + xx;
          if (!bg[j] && !labels[j]) {
            labels[j] = next;
            stack[sp++] = j;
          }
        }
      }
    }
    comps.push({ id: next, x0, y0, x1, y1, size: sz, cx: sumX / sz, cy: sumY / sz });
    next++;
  }
  hit = { bg, labels, comps };
  src.chromaMasks.set(cacheKey, hit);
  return hit;
}

async function extractSprite(spec: ExtractSpec): Promise<CutSprite> {
  const src = await loadRawSrc(spec.src);
  const seg = getSheetComponents(src, spec.chroma, spec.borderFlood ?? false);
  const bx0 = Math.round(spec.box[0] * src.width);
  const by0 = Math.round(spec.box[1] * src.height);
  const bx1 = Math.round(spec.box[2] * src.width);
  const by1 = Math.round(spec.box[3] * src.height);
  const bCx = (bx0 + bx1) / 2;
  const bCy = (by0 + by1) / 2;

  // Find every component whose centroid lies inside the cell box!
  const insideComps = seg.comps.filter((c) => c.size >= 16 && c.cx >= bx0 && c.cx <= bx1 && c.cy >= by0 && c.cy <= by1);
  if (insideComps.length === 0) {
    throw new Error(`No sprite island found inside cell for ${spec.id}`);
  }
  // Pick the primary (largest) component in this cell, plus any accessory/detached pieces inside the same cell
  // (e.g., flying maid cap, floating stars, speed lines, bowling ball, glass shards, sparks)
  const main = insideComps.reduce((best, c) => (c.size > best.size ? c : best), insideComps[0]);
  const minSub = spec.keepSmall ? 14 : Math.max(24, main.size * 0.015);
  const keepIds = new Set<number>([main.id]);
  for (const c of insideComps) {
    if (c.size >= minSub) keepIds.add(c.id);
  }
  // If a tiny detached piece (like a speed line or star) slightly drifts outside the cell edge within 26px of main's bbox, include it too when keepSmall
  if (spec.keepSmall) {
    for (const c of seg.comps) {
      if (keepIds.has(c.id) || c.size < 14 || c.size > main.size * 0.35) continue;
      const distX = Math.max(0, Math.max(main.x0 - c.x1, c.x0 - main.x1));
      const distY = Math.max(0, Math.max(main.y0 - c.y1, c.y0 - main.y1));
      const dCell = Math.hypot(c.cx - bCx, c.cy - bCy);
      if (distX <= 26 && distY <= 26 && dCell < Math.max(bx1 - bx0, by1 - by0) * 0.65) {
        keepIds.add(c.id);
      }
    }
  }

  let sx0 = src.width,
    sy0 = src.height,
    sx1 = 0,
    sy1 = 0;
  for (const c of seg.comps) {
    if (!keepIds.has(c.id)) continue;
    if (c.x0 < sx0) sx0 = c.x0;
    if (c.y0 < sy0) sy0 = c.y0;
    if (c.x1 > sx1) sx1 = c.x1;
    if (c.y1 > sy1) sy1 = c.y1;
  }
  const pad = 2;
  sx0 = Math.max(0, sx0 - pad);
  sy0 = Math.max(0, sy0 - pad);
  sx1 = Math.min(src.width - 1, sx1 + pad);
  sy1 = Math.min(src.height - 1, sy1 + pad);
  const cw = sx1 - sx0 + 1;
  const ch = sy1 - sy0 + 1;
  const n = cw * ch;

  const rgba = Buffer.alloc(n * 4);
  const localBg = new Uint8Array(n);
  const fg = new Uint8Array(n);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const si = (sy0 + y) * src.width + (sx0 + x);
      const li = y * cw + x;
      const on = keepIds.has(seg.labels[si]);
      if (on) {
        fg[li] = 1;
        rgba[li * 4] = src.data[si * 4];
        rgba[li * 4 + 1] = src.data[si * 4 + 1];
        rgba[li * 4 + 2] = src.data[si * 4 + 2];
        rgba[li * 4 + 3] = 255;
      } else {
        localBg[li] = 1;
      }
    }
  }

  // Optional outer pink/magenta halo strip (stops strictly at dark ink outlines & warm/burgundy interior colors!)
  if (spec.stripHalo && spec.chroma === "magenta") {
    const q = new Int32Array(n);
    let head = 0;
    let tail = 0;
    const seen = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (localBg[i]) {
        q[tail++] = i;
        seen[i] = 1;
      }
    }
    while (head < tail) {
      const i = q[head++];
      const x = i % cw;
      const y = (i - x) / cw;
      const neighbors = [
        x > 0 ? i - 1 : -1,
        x < cw - 1 ? i + 1 : -1,
        y > 0 ? i - cw : -1,
        y < ch - 1 ? i + cw : -1,
      ];
      for (const j of neighbors) {
        if (j < 0 || seen[j] || !fg[j]) continue;
        const r = rgba[j * 4];
        const g = rgba[j * 4 + 1];
        const b = rgba[j * 4 + 2];
        // Pink/magenta glow/ghost over #FF00FF has high blue+red relative to green, and is clearly lighter than dark ink/burgundy
        const isPinkHalo = r > 125 && b > 105 && b - g > 14 && r - g > 16;
        if (isPinkHalo) {
          seen[j] = 1;
          fg[j] = 0;
          localBg[j] = 1;
          rgba[j * 4 + 3] = 0;
          q[tail++] = j;
        }
      }
    }
  }

  // Spill suppression on foreground pixels adjacent to chroma background (plus full despill when stripHalo is set!)
  const nearBg = dilateMask(localBg, cw, ch, 2);
  let x0 = cw,
    y0 = ch,
    x1 = 0,
    y1 = 0;
  for (let i = 0; i < n; i++) {
    if (!fg[i]) continue;
    let r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    let b = rgba[i * 4 + 2];
    if (nearBg[i] || (spec.stripHalo && spec.chroma === "magenta")) {
      if (spec.chroma === "magenta") {
        const excess = Math.min(r, b) - g;
        if (excess > (spec.stripHalo ? 20 : 35)) {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (nearBg[i] && lum > 110) {
            const alpha = Math.max(0, Math.min(255, Math.round(255 * (1 - (excess - 25) / 85))));
            rgba[i * 4 + 3] = alpha;
            r = Math.min(r, g + 14);
            b = Math.min(b, g + 12);
          } else if (spec.stripHalo && b > g + 16 && r > 110) {
            // Convert residual interior pink motion-ghost strokes to crisp warm parchment-tan speed streaks!
            b = Math.min(b, Math.round(g * 0.85));
            r = Math.min(235, Math.round(r * 0.94));
          } else {
            r = Math.min(r, g + 10);
            b = Math.min(b, g + 10);
          }
          rgba[i * 4] = r;
          rgba[i * 4 + 2] = b;
        }
      } else if (spec.chroma === "green") {
        const maxRB = Math.max(r, b);
        const excess = g - maxRB;
        if (excess > 30) {
          const alpha = Math.max(0, Math.min(255, Math.round(255 * (1 - (excess - 30) / 95))));
          rgba[i * 4 + 3] = alpha;
          rgba[i * 4 + 1] = Math.min(g, maxRB + 10);
        }
      }
    }
    if (rgba[i * 4 + 3] > 16) {
      const x = i % cw;
      const y = (i - x) / cw;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }

  if (x1 <= x0 || y1 <= y0) throw new Error(`Empty sprite extracted: ${spec.id}`);
  x0 = Math.max(0, x0 - 1);
  y0 = Math.max(0, y0 - 1);
  x1 = Math.min(cw - 1, x1 + 1);
  y1 = Math.min(ch - 1, y1 + 1);

  const trimW = x1 - x0 + 1;
  const trimH = y1 - y0 + 1;
  let pipe = sharp(rgba, { raw: { width: cw, height: ch, channels: 4 } }).extract({
    left: x0,
    top: y0,
    width: trimW,
    height: trimH,
  });
  if (spec.flipX) pipe = pipe.flop();
  let effectiveH = spec.targetH;
  let effectiveRefH = spec.refH ?? spec.targetH;
  if (spec.maxW) {
    const estW = Math.round((trimW * spec.targetH) / Math.max(1, trimH));
    if (estW > spec.maxW) {
      const k = spec.maxW / estW;
      effectiveH = Math.max(16, Math.round(spec.targetH * k));
      effectiveRefH = Math.max(16, Math.round(effectiveRefH * k));
    }
  }
  const resized = await pipe
    .resize({ height: effectiveH, kernel: "lanczos3" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rw = resized.info.width;
  const rh = resized.info.height;
  // Sanity check: verify no empty sprite and calculate exact sole-line anchor!
  let opaqueCount = 0;
  let bottomSumX = 0;
  let bottomCount = 0;
  let minOpaqueY = rh;
  let maxOpaqueY = 0;
  let maxOpaqueX = 0;
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      if (resized.data[(y * rw + x) * 4 + 3] > 128) {
        opaqueCount++;
        if (y < minOpaqueY) minOpaqueY = y;
        if (y > maxOpaqueY) maxOpaqueY = y;
        if (x > maxOpaqueX) maxOpaqueX = x;
      }
    }
  }
  const coverage = opaqueCount / (rw * rh);
  if (coverage < 0.04) throw new Error(`Low coverage (${coverage.toFixed(3)}) on ${spec.id}`);

  // Compute sole pivot from lowest 8% opaque rows (feet!) so character never jitters horizontally!
  const footBandTop = Math.max(0, maxOpaqueY - Math.max(6, Math.round(rh * 0.08)));
  for (let y = footBandTop; y <= maxOpaqueY; y++) {
    for (let x = 0; x < rw; x++) {
      if (resized.data[(y * rw + x) * 4 + 3] > 128) {
        bottomSumX += x;
        bottomCount++;
      }
    }
  }
  const footCenterX = bottomCount > 0 ? Math.round(bottomSumX / bottomCount) : Math.round(rw / 2);

  let pivotX = Math.round(rw / 2);
  let pivotY = maxOpaqueY;
  if (spec.pivotXFromRight !== undefined) {
    pivotX = Math.max(0, Math.min(rw, maxOpaqueX - spec.pivotXFromRight));
    pivotY = maxOpaqueY;
  } else if (spec.pivot === "torsoSole") {
    // Upper-torso centroid (25%..58% vertical span) keeps head/chest rock-steady across extended strides & mirrors
    const spanH = Math.max(1, maxOpaqueY - minOpaqueY);
    const y0 = Math.floor(minOpaqueY + spanH * 0.25);
    const y1 = Math.ceil(minOpaqueY + spanH * 0.58);
    let torsoSumX = 0;
    let torsoCount = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = 0; x < rw; x++) {
        if (resized.data[(y * rw + x) * 4 + 3] > 128) {
          torsoSumX += x;
          torsoCount++;
        }
      }
    }
    pivotX = torsoCount > 0 ? Math.round(torsoSumX / torsoCount) : Math.round(rw / 2);
    pivotY = maxOpaqueY;
  } else if (spec.pivot === "sole") {
    // Blend 60% foot center + 40% bbox center for rock-steady run cycles
    pivotX = Math.round(footCenterX * 0.6 + (rw / 2) * 0.4);
    pivotY = maxOpaqueY;
  } else if (spec.pivot === "center") {
    pivotX = Math.round(rw / 2);
    pivotY = Math.round(rh / 2);
  } else if (spec.pivot === "topLeft") {
    pivotX = 0;
    pivotY = 0;
  } else if (spec.pivot === "topRight") {
    pivotX = rw;
    pivotY = 0;
  } else if (spec.pivot === "bottomLeft") {
    pivotX = 0;
    pivotY = rh;
  } else if (spec.pivot === "bottomRight") {
    pivotX = rw;
    pivotY = rh;
  }

  const pngBuf = await sharp(resized.data, { raw: { width: rw, height: rh, channels: 4 } }).png().toBuffer();
  return {
    id: spec.id,
    buf: pngBuf,
    w: rw,
    h: rh,
    refH: effectiveRefH,
    pivotX,
    pivotY,
  };
}

/** First-Fit shelf bin-packer enforcing hard <= 2048x2048 texture cap! */
async function packAtlas(
  atlasKey: string,
  specs: ExtractSpec[],
  maxW = 2048,
  maxH = 2048,
): Promise<{
  file: string;
  width: number;
  height: number;
  bytes: number;
  frames: Record<string, { x: number; y: number; w: number; h: number; refH: number; pivotX: number; pivotY: number }>;
}> {
  const sprites: CutSprite[] = [];
  for (const s of specs) {
    sprites.push(await extractSprite(s));
  }
  // Sort tallest first, widest second for tight First-Fit shelf packing
  const sorted = [...sprites].sort((a, b) => b.h - a.h || b.w - a.w);
  const pad = 4;
  const shelves: Array<{ y: number; h: number; curX: number }> = [];
  let nextY = pad;
  let usedW = 0;
  const placed: Array<{ s: CutSprite; x: number; y: number }> = [];

  for (const s of sorted) {
    let targetShelf: { y: number; h: number; curX: number } | null = null;
    for (const sh of shelves) {
      if (s.h <= sh.h && sh.curX + s.w + pad <= maxW) {
        targetShelf = sh;
        break;
      }
    }
    if (!targetShelf) {
      if (pad + s.w + pad > maxW || nextY + s.h + pad > maxH) {
        throw new Error(`Atlas ${atlasKey} exceeded ${maxW}x${maxH} at sprite ${s.id} (${s.w}x${s.h})`);
      }
      targetShelf = { y: nextY, h: s.h, curX: pad };
      shelves.push(targetShelf);
      nextY += s.h + pad;
    }
    placed.push({ s, x: targetShelf.curX, y: targetShelf.y });
    targetShelf.curX += s.w + pad;
    if (targetShelf.curX > usedW) usedW = targetShelf.curX;
  }

  const atlasW = Math.min(maxW, Math.ceil(usedW / 8) * 8);
  const atlasH = Math.min(maxH, Math.ceil(nextY / 8) * 8);

  const webpBuf = await sharp({
    create: { width: atlasW, height: atlasH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite(placed.map((p) => ({ input: p.s.buf, left: p.x, top: p.y })))
    .webp({ quality: 82, alphaQuality: 85, effort: 6 })
    .toBuffer();

  const hash = createHash("sha256").update(webpBuf).digest("hex").slice(0, 8);
  const file = `${atlasKey}.${hash}.webp`;
  writeFileSync(join(OUT_DIR, file), webpBuf);

  const frames: Record<string, { x: number; y: number; w: number; h: number; refH: number; pivotX: number; pivotY: number }> = {};
  for (const p of placed) {
    frames[p.s.id] = {
      x: p.x,
      y: p.y,
      w: p.s.w,
      h: p.s.h,
      refH: p.s.refH,
      pivotX: p.s.pivotX,
      pivotY: p.s.pivotY,
    };
  }
  console.log(`ATLAS ${atlasKey.padEnd(16)} -> ${file.padEnd(28)} ${atlasW}x${atlasH} (${sprites.length} frames, ${(webpBuf.length / 1024).toFixed(1)} KB)`);
  return { file, width: atlasW, height: atlasH, bytes: webpBuf.length, frames };
}

/** Write single opaque WebP backdrop with content hash. */
async function packOpaqueImage(atlasKey: string, buf: Buffer) {
  const webpBuf = await sharp(buf).webp({ quality: 80, effort: 6 }).toBuffer();
  const meta = await sharp(webpBuf).metadata();
  const hash = createHash("sha256").update(webpBuf).digest("hex").slice(0, 8);
  const file = `${atlasKey}.${hash}.webp`;
  writeFileSync(join(OUT_DIR, file), webpBuf);
  console.log(`IMAGE ${atlasKey.padEnd(16)} -> ${file.padEnd(28)} ${meta.width}x${meta.height} (${(webpBuf.length / 1024).toFixed(1)} KB)`);
  return {
    file,
    width: meta.width!,
    height: meta.height!,
    bytes: webpBuf.length,
    frames: {
      [atlasKey]: { x: 0, y: 0, w: meta.width!, h: meta.height!, refH: meta.height!, pivotX: 0, pivotY: 0 },
    },
  };
}

/**
 * Bake 4 pre-rendered 480x270 1930s celluloid film-grain + soft dark vignette frames
 * into ONE 960x540 WebP (single-pass composite at runtime, zero per-frame allocations!).
 */
async function bakePostGrainAtlas() {
  const fw = 480;
  const fh = 270;
  const W = fw * 2;
  const H = fh * 2;
  const rgba = Buffer.alloc(W * H * 4);

  // Deterministic PRNG for organic celluloid film grain & specks
  let seed = 19351231;
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let q = 0; q < 4; q++) {
    const ox = (q % 2) * fw;
    const oy = Math.floor(q / 2) * fh;
    // Occasional delicate hair scratch x position for frames 1 & 3 (frame 0 stays spotless for reducedFlashing static mode!)
    const scratchX = q === 1 ? 132 : q === 3 ? 358 : -1;

    for (let y = 0; y < fh; y++) {
      const ny = (y / fh - 0.5) * 2; // -1..1
      for (let x = 0; x < fw; x++) {
        const nx = (x / fw - 0.5) * 2; // -1..1
        const r2 = nx * nx * 0.85 + ny * ny * 1.15;
        // Soft warm dark edge vignette (0 at center, ~0.38 at extreme corners — never hides gameplay!)
        const vig = Math.max(0, Math.min(1, (Math.sqrt(r2) - 0.52) / 0.88));
        const vigAlpha = vig * vig * 0.42;

        // Subtle organic celluloid grain (bright warm / dark sepia micro-specks)
        const gNoise = nextRand();
        const dustSpeck = q > 0 && nextRand() > 0.99935;
        const onScratch = scratchX >= 0 && Math.abs(x - scratchX) === 0 && (y + q * 47) % 19 < 13;

        let cr = 18;
        let cg = 11;
        let cb = 6;
        let ca = vigAlpha;

        if (onScratch) {
          cr = 232;
          cg = 220;
          cb = 196;
          ca = Math.max(ca, 0.14);
        } else if (dustSpeck) {
          cr = 240;
          cg = 228;
          cb = 202;
          ca = Math.max(ca, 0.22);
        } else {
          // Subtle grain film texture layered with vignette
          const grainAlpha = 0.055 + gNoise * 0.055;
          if (gNoise > 0.55) {
            // faint warm celluloid highlight grain blended gently
            const mix = grainAlpha / (ca + grainAlpha + 0.0001);
            cr = Math.round(cr * (1 - mix) + 220 * mix);
            cg = Math.round(cg * (1 - mix) + 200 * mix);
            cb = Math.round(cb * (1 - mix) + 165 * mix);
          }
          ca = Math.min(0.52, ca + grainAlpha * 0.55);
        }

        const idx = ((oy + y) * W + (ox + x)) * 4;
        rgba[idx] = cr;
        rgba[idx + 1] = cg;
        rgba[idx + 2] = cb;
        rgba[idx + 3] = Math.round(ca * 255);
      }
    }
  }

  const webpBuf = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
    .webp({ quality: 82, alphaQuality: 88, effort: 6 })
    .toBuffer();
  const hash = createHash("sha256").update(webpBuf).digest("hex").slice(0, 8);
  const file = `post-grain.${hash}.webp`;
  writeFileSync(join(OUT_DIR, file), webpBuf);
  console.log(`GRAIN post-grain       -> ${file.padEnd(28)} ${W}x${H} (${(webpBuf.length / 1024).toFixed(1)} KB)`);
  return {
    file,
    width: W,
    height: H,
    bytes: webpBuf.length,
    frames: {
      grain_0: { x: 0, y: 0, w: fw, h: fh, refH: fh, pivotX: 0, pivotY: 0 },
      grain_1: { x: fw, y: 0, w: fw, h: fh, refH: fh, pivotX: 0, pivotY: 0 },
      grain_2: { x: 0, y: fh, w: fw, h: fh, refH: fh, pivotX: 0, pivotY: 0 },
      grain_3: { x: fw, y: fh, w: fw, h: fh, refH: fh, pivotX: 0, pivotY: 0 },
    },
  };
}

/* ================================================================ BUILD ALL ATLASES */

const SONNY_H = 290;

// 1. Sonny A (Idles, Front Walk, Back Walk from animation sheet, 8-frame Side Run + Side Transitions)
const sonnyASpecs: ExtractSpec[] = [
  // Front idles (upright only, non-mirrorable due to "Sonny" pocket script; jarring squat idle_front_1 removed)
  { id: "sonny_idle_front_0", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_idle_front_2", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_idle_front_3", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  // True straight-on Front Walk (sheet-uniform scale matching sonny_idle_front_0; non-mirrorable "Sonny" pocket)
  { id: "sonny_walk_front_0", src: "sonny_front_and_transitions_v2.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_walk_front_1", src: "sonny_front_and_transitions_v2.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_walk_front_2", src: "sonny_front_and_transitions_v2.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: Math.round(SONNY_H * (335 / 336)), refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_walk_front_3", src: "sonny_front_and_transitions_v2.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: Math.round(SONNY_H * (335 / 336)), refH: SONNY_H, pivot: "torsoSole" },
  // Back walk (canonical pure rear frames extracted & colored directly from sonny-animation-sheet.jpeg!)
  { id: "sonny_walk_back_0", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 0, 0), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_walk_back_1", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 1, 0), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_walk_back_2", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 2, 0), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  // Cohesive 8-cel Side Run cycle (sheet-uniform scaled forward-leaning stride; zero upright pops, zero squats, zero sheet_run)
  { id: "sonny_run_0", src: "sonny_run_side_v2.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: 263, refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_run_1", src: "sonny_run_side_v2.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 264, refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_run_2", src: "sonny_run_side_v2.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 279, refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_run_3", src: "sonny_run_side_8.png", box: gridBox(4, 2, 0, 1), chroma: "white", targetH: 274, refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_run_4", src: "sonny_run_side_v2.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: 263, refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_run_5", src: "sonny_run_side_v2.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: 265, refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_run_6", src: "sonny_run_side_v2.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 279, refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_run_7", src: "sonny_run_side_8.png", box: gridBox(4, 2, 0, 1), chroma: "white", targetH: 274, refH: SONNY_H, pivot: "torsoSole" },
  // Side transitions (idle-to-run push-off, run-to-idle heel-brake settle, left-to-right turn-around pivot)
  { id: "sonny_run_start", src: "sonny_front_and_transitions_v2.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: 276, refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_run_stop", src: "sonny_front_and_transitions_v2.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 280, refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_turn_side", src: "sonny_front_and_transitions_v2.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: 270, refH: SONNY_H, pivot: "torsoSole" },
];

// 2. Sonny B (Monotonic Dash, Punches, Heavy Bowling 5f from animation sheet, Towel, Boss Crouch/Jump/Land, Side/Back Idle, Hurt, KO)
const sonnyBSpecs: ExtractSpec[] = [
  // Clean on-model 4-pose Dash (proportional heights, torsoSole pivot, zero off-model scarf or pink ghosting!)
  { id: "sonny_dash_0", src: "sonny_dash_combat_side.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 255, refH: SONNY_H, pivot: "torsoSole", keepSmall: false },
  { id: "sonny_dash_1", src: "sonny_dash_combat_side.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 238, refH: SONNY_H, pivot: "torsoSole", keepSmall: false },
  { id: "sonny_dash_2", src: "sonny_dash_combat_side.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: 246, refH: SONNY_H, pivot: "torsoSole", keepSmall: false },
  { id: "sonny_dash_3", src: "sonny_dash_combat_side.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 255, refH: SONNY_H, pivot: "torsoSole", keepSmall: false },
  // Light punch & towel/shoot side
  { id: "sonny_punch_wind", src: "sonny_front_actions.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_light_0", src: "sonny_dash_combat_side.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_light_1", src: "sonny_dash_combat_side.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_punch_front", src: "sonny_front_actions.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_punch_back", src: "sonny_front_actions.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  // Heavy bowling swing (5 canonical poses from sonny-animation-sheet.jpeg!)
  { id: "sonny_heavy_0", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 3, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_heavy_1", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 0, 2), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_heavy_2", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 1, 2), chroma: "magenta", targetH: Math.round(SONNY_H * 0.90), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_heavy_3", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 2, 2), chroma: "magenta", targetH: Math.round(SONNY_H * 0.80), refH: SONNY_H, pivot: "sole", keepSmall: true },
  { id: "sonny_heavy_4", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 3, 2), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_heavy_front", src: "sonny_front_actions.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  // Towel open / hold / throw-shoot
  { id: "sonny_towel_open", src: "sonny_front_actions.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 1.05), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_towel_hold", src: "sonny_front_actions.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 1.1), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_towel_side", src: "sonny_dash_combat_side.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_shoot_side", src: "sonny_dash_combat_side.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  // Boss platforming + Side/Back idles + Hurt + KO
  { id: "sonny_crouch_side", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 0.72), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_jump_rise", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 1.08), refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_jump_apex", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 0.76), refH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_land", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 0.78), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_idle_side_0", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_idle_side_1", src: "sonny_front_and_transitions_v2.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_idle_back_0", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_idle_back_1", src: "sonny_front_actions.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: SONNY_H, pivot: "torsoSole" },
  { id: "sonny_hurt_side", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_hurt_front", src: "sonny_front_actions.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_ko", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: Math.round(SONNY_H * 0.56), refH: SONNY_H, pivot: "sole" },
];

// 3. Boss Bertie (all 16 on-model poses, normalized to 420px tall so all 16 fit tightly under 2048x2048!)
const BERTIE_H = 400;
const bertieSpecs: ExtractSpec[] = [
  { id: "bertie_idle_0", src: "bertie_idle_windup.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: BERTIE_H, pivot: "sole" },
  { id: "bertie_idle_1", src: "bertie_idle_windup.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(BERTIE_H * 0.92), refH: BERTIE_H, pivot: "sole" },
  { id: "bertie_idle_2", src: "bertie_idle_windup.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: BERTIE_H, pivot: "sole" },
  { id: "bertie_idle_3", src: "bertie_idle_windup.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: BERTIE_H, pivot: "sole" },
  { id: "bertie_windup_0", src: "bertie_idle_windup.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: Math.round(BERTIE_H * 0.86), refH: BERTIE_H, pivot: "sole" },
  { id: "bertie_windup_1", src: "bertie_idle_windup.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(BERTIE_H * 0.95), refH: BERTIE_H, pivot: "sole" },
  { id: "bertie_windup_2", src: "bertie_idle_windup.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(BERTIE_H * 1.04), refH: BERTIE_H, pivot: "sole" },
  { id: "bertie_windup_3", src: "bertie_idle_windup.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: Math.round(BERTIE_H * 1.04), refH: BERTIE_H, pivot: "sole" },
  { id: "bertie_throw_0", src: "bertie_attacks_reactions.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: BERTIE_H, pivot: "sole" },
  { id: "bertie_throw_1", src: "bertie_attacks_reactions.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: BERTIE_H, pivot: "sole" },
  { id: "bertie_slide_0", src: "bertie_attacks_reactions.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: Math.round(BERTIE_H * 0.86), refH: BERTIE_H, pivot: "sole" },
  { id: "bertie_slide_1", src: "bertie_attacks_reactions.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: Math.round(BERTIE_H * 0.82), refH: BERTIE_H, pivot: "sole" },
  { id: "bertie_hurt", src: "bertie_attacks_reactions.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: BERTIE_H, pivot: "sole", keepSmall: true },
  { id: "bertie_steamed", src: "bertie_attacks_reactions.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(BERTIE_H * 0.96), refH: BERTIE_H, pivot: "sole", keepSmall: true },
  { id: "bertie_ko", src: "bertie_attacks_reactions.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(BERTIE_H * 0.96), refH: BERTIE_H, pivot: "sole" },
  { id: "bertie_trashcan", src: "bertie_attacks_reactions.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: Math.round(BERTIE_H * 0.85), refH: BERTIE_H, pivot: "sole", keepSmall: true },
];

// 4. Level 1 Actors (8 Waitress poses + 4 Patrons + 2 Dancing Couples + 2 Jazz Musicians)
const WAITRESS_H = 260;
const level1ActorSpecs: ExtractSpec[] = [
  { id: "waitress_idle", src: "waitress_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: WAITRESS_H, pivot: "sole" },
  { id: "waitress_walk_0", src: "waitress_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: WAITRESS_H, pivot: "sole" },
  { id: "waitress_walk_1", src: "waitress_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: WAITRESS_H, pivot: "sole" },
  { id: "waitress_walk_front", src: "waitress_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: WAITRESS_H, pivot: "sole" },
  { id: "waitress_windup", src: "waitress_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: Math.round(WAITRESS_H * 1.08), refH: WAITRESS_H, pivot: "sole" },
  { id: "waitress_swing", src: "waitress_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(WAITRESS_H * 0.92), refH: WAITRESS_H, pivot: "sole" },
  { id: "waitress_throw_wind", src: "waitress_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(WAITRESS_H * 1.04), refH: WAITRESS_H, pivot: "sole" },
  { id: "waitress_hurt", src: "waitress_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: WAITRESS_H, pivot: "sole", keepSmall: true },
  // Crowd (Patrons, Dancers, Jazz Trio)
  { id: "patron_0", src: "level1_crowd_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 150, pivot: "sole" },
  { id: "patron_1", src: "level1_crowd_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 150, pivot: "sole" },
  { id: "patron_2", src: "level1_crowd_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: 150, pivot: "sole" },
  { id: "patron_3", src: "level1_crowd_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 150, pivot: "sole" },
  { id: "dancer_0", src: "level1_crowd_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: 250, pivot: "sole" },
  { id: "dancer_1", src: "level1_crowd_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: 250, pivot: "sole" },
  { id: "musician_brass", src: "level1_crowd_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 240, pivot: "sole" },
  { id: "musician_drums", src: "level1_crowd_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: 240, pivot: "sole" },
];

// 5. Level 1 Painted Props, Barfront & Layer 2 Cropped Edge Foreground Silhouettes
// (Shared pickups/hazards prop_puddle/prop_glass/prop_hotdog/prop_pie live in fx-shared for all stages 1-5!)
const level1PropSpecs: ExtractSpec[] = [
  { id: "prop_table", src: "level1_props_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 185, pivot: "sole", stripHalo: true },
  { id: "prop_chairs", src: "level1_props_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 180, pivot: "sole" },
  { id: "prop_booth", src: "level1_props_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: 200, pivot: "sole" },
  { id: "prop_stool", src: "level1_props_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 120, pivot: "sole" },
  { id: "prop_plant", src: "level1_props_sheet.png", box: [0.005, 0.505, 0.245, 0.995], chroma: "magenta", targetH: 220, pivot: "sole" },
  { id: "prop_stage", src: "level1_props_sheet.png", box: [0.245, 0.505, 0.50, 0.995], chroma: "magenta", targetH: 300, pivot: "sole" },
  // Bar counter front & Layer 2 dark silhouetted foreground corners (targetH=300 saves ~2.2 MB RGBA while staying >1:1 at height=255!)
  { id: "prop_barfront", src: "level1_fg_and_barfront.png", box: [0.005, 0.02, 0.495, 0.49], chroma: "magenta", targetH: 280, pivot: "sole" },
  { id: "fg_left", src: "level1_fg_and_barfront.png", box: [0.505, 0.005, 0.995, 0.495], chroma: "magenta", targetH: 300, pivot: "bottomLeft" },
  { id: "fg_right", src: "level1_fg_and_barfront.png", box: [0.005, 0.505, 0.495, 0.995], chroma: "magenta", targetH: 300, pivot: "bottomRight" },
];

// 6. Shared FX, Shared Pickups/Hazards, Shared Projectiles & Smoke Wisps
const fxSharedSpecs: ExtractSpec[] = [
  // Shared Room Pickups & Floor Hazards (available across Levels 1-5 even after Stage 1 LRU eviction!)
  { id: "prop_puddle", src: "level1_props_sheet.png", box: [0.502, 0.52, 0.642, 0.98], chroma: "magenta", targetH: 80, pivot: "center", keepSmall: true },
  { id: "prop_glass", src: "level1_props_sheet.png", box: [0.644, 0.52, 0.748, 0.98], chroma: "magenta", targetH: 90, pivot: "center", keepSmall: true },
  { id: "prop_hotdog", src: "level1_props_sheet.png", box: [0.752, 0.52, 0.872, 0.98], chroma: "magenta", targetH: 96, pivot: "center" },
  { id: "prop_pie", src: "level1_props_sheet.png", box: [0.874, 0.52, 0.995, 0.98], chroma: "magenta", targetH: 108, pivot: "center", keepSmall: true },
  // 4 distinct muzzle flashes (all pointing cleanly right; col 3 flipped!)
  { id: "fx_muzzle_0", src: "fx_muzzle_hit_dust.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 180, pivot: "center" },
  { id: "fx_muzzle_1", src: "fx_muzzle_hit_dust.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 180, pivot: "center" },
  { id: "fx_muzzle_2", src: "sonny_dash_smear_and_muzzle.png", box: gridBox(2, 2, 0, 1), chroma: "magenta", targetH: 185, pivot: "center" },
  { id: "fx_muzzle_3", src: "fx_muzzle_hit_dust.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 160, pivot: "center", flipX: true },
  // Hit sparks & Dust
  { id: "fx_hit_0", src: "fx_muzzle_hit_dust.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: 200, pivot: "center", keepSmall: true },
  { id: "fx_hit_1", src: "fx_muzzle_hit_dust.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: 200, pivot: "center", keepSmall: true },
  { id: "fx_dust_ring", src: "fx_muzzle_hit_dust.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 170, pivot: "center" },
  { id: "fx_dust_puff", src: "fx_muzzle_hit_dust.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: 160, pivot: "center", keepSmall: true },
  // Enemy death burst (3 stages) + Bertie steam cloud
  { id: "fx_death_0", src: "fx_death_and_projectiles.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 240, pivot: "center", keepSmall: true },
  { id: "fx_death_1", src: "fx_death_and_projectiles.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 260, pivot: "center", keepSmall: true },
  { id: "fx_death_2", src: "fx_death_and_projectiles.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: 260, pivot: "center", keepSmall: true },
  { id: "fx_steam", src: "fx_death_and_projectiles.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 220, pivot: "sole" },
  // Pink Parry Starburst (4 frames from green-screen sheet!)
  { id: "fx_parry_0", src: "fx_parry_green.png", box: gridBox(2, 2, 0, 0), chroma: "green", targetH: 220, pivot: "center", keepSmall: true },
  { id: "fx_parry_1", src: "fx_parry_green.png", box: gridBox(2, 2, 1, 0), chroma: "green", targetH: 260, pivot: "center", keepSmall: true },
  { id: "fx_parry_2", src: "fx_parry_green.png", box: gridBox(2, 2, 0, 1), chroma: "green", targetH: 260, pivot: "center", keepSmall: true },
  { id: "fx_parry_3", src: "fx_parry_green.png", box: gridBox(2, 2, 1, 1), chroma: "green", targetH: 240, pivot: "center", keepSmall: true },
  // Level 1 Projectiles (bottle with catchable glow, shaker, gold glass, silver tray, flaming bowling ball!)
  { id: "proj_bottle", src: "fx_death_and_projectiles.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: 120, pivot: "center", keepSmall: true },
  { id: "proj_shaker", src: "fx_death_and_projectiles.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: 112, pivot: "center" },
  { id: "proj_gold_glass", src: "fx_death_and_projectiles.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 116, pivot: "center", keepSmall: true },
  { id: "proj_tray", src: "fx_death_and_projectiles.png", box: [0.752, 0.505, 0.992, 0.675], chroma: "magenta", targetH: 76, pivot: "center", keepSmall: true },
  { id: "proj_bowling", src: "fx_death_and_projectiles.png", box: [0.72, 0.685, 0.995, 0.995], chroma: "magenta", targetH: 112, pivot: "center", keepSmall: true },
  // Animated speakeasy smoke wisps
  { id: "fx_smoke_0", src: "level1_fg_and_barfront.png", box: [0.51, 0.515, 0.74, 0.835], chroma: "magenta", targetH: 180, pivot: "sole" },
  { id: "fx_smoke_1", src: "level1_fg_and_barfront.png", box: [0.695, 0.545, 0.88, 0.855], chroma: "magenta", targetH: 180, pivot: "sole" },
  { id: "fx_smoke_2", src: "level1_fg_and_barfront.png", box: [0.875, 0.555, 0.995, 0.925], chroma: "magenta", targetH: 190, pivot: "sole" },
];

// 7. Sonny-Original 1935 Title Cards & HUD Frames
const hudCardSpecs: ExtractSpec[] = [
  { id: "card_ready", src: "hud_and_title_cards.png", box: gridBox(2, 2, 0, 0), chroma: "magenta", targetH: 280, pivot: "center", keepSmall: true },
  { id: "card_last_call", src: "hud_and_title_cards.png", box: gridBox(2, 2, 1, 0), chroma: "magenta", targetH: 300, pivot: "center", keepSmall: true },
  { id: "card_knockout", src: "hud_and_title_cards.png", box: gridBox(2, 2, 0, 1), chroma: "magenta", targetH: 300, pivot: "center", keepSmall: true },
  { id: "hud_plaque", src: "hud_and_title_cards.png", box: [0.505, 0.515, 0.905, 0.985], chroma: "magenta", targetH: 220, pivot: "topLeft" },
  { id: "hud_hp_pip", src: "sonny_dash_smear_and_muzzle.png", box: gridBox(2, 2, 1, 1), chroma: "magenta", targetH: 96, pivot: "center" },
];

type PackedFrameMap = Record<string, { x: number; y: number; w: number; h: number; refH: number; pivotX: number; pivotY: number }>;
const atlases: Record<string, { file: string; width: number; height: number; bytes: number; frames: PackedFrameMap }> = {};

atlases["sonny-a"] = await packAtlas("sonny-a", sonnyASpecs);
atlases["sonny-b"] = await packAtlas("sonny-b", sonnyBSpecs);
atlases["fx-shared"] = await packAtlas("fx-shared", fxSharedSpecs);
atlases["hud-cards"] = await packAtlas("hud-cards", hudCardSpecs);
atlases["post-grain"] = await bakePostGrainAtlas();
atlases["bertie"] = await packAtlas("bertie", bertieSpecs);
atlases["level1-actors"] = await packAtlas("level1-actors", level1ActorSpecs);
atlases["level1-props"] = await packAtlas("level1-props", level1PropSpecs);

// Painted Level 1 Room Back Wall (Layer 0) — extract upper 81% (wall down to crisp baseboard) at 1920x640
const roomWallMeta = await sharp(join(GEN, "level1_bg_room_wall.png")).metadata();
const roomWallH = Math.round(roomWallMeta.height! * 0.815);
const roomWallBuf = await sharp(join(GEN, "level1_bg_room_wall.png"))
  .extract({ left: 0, top: 0, width: roomWallMeta.width!, height: roomWallH })
  .resize({ width: 1920, height: 640, fit: "fill", kernel: "lanczos3" })
  .png()
  .toBuffer();
atlases["level1-bg-room-wall"] = await packOpaqueImage("level1-bg-room-wall", roomWallBuf);

// Painted Level 1 Room Checkered Floor Tile (Layer 1) — 100% seamless straight-on painterly 1930s gouache
// checkerboard (1920x480 = 16x4 tiles of 120x120) with periodic multi-octave gouache brushwork & scuffs,
// warm chandelier center glow, hand-inked tile grout — ZERO wood baseboard trim bars, ZERO mirror zig-zag!
async function bakeSeamlessRoomFloor(): Promise<Buffer> {
  const W = 1920;
  const H = 480;
  const tileW = 120;
  const tileH = 120;

  // Deterministic periodic 2D value-noise helper (strictly tileable on period px, py!)
  const hash2 = (ix: number, iy: number, seed: number): number => {
    let h = ((ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) & 0xffff) / 65535 - 0.5;
  };
  const periodicNoise = (x: number, y: number, periodX: number, periodY: number, seed: number): number => {
    const fx = (x / W) * periodX;
    const fy = (y / H) * periodY;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const ix0 = ((x0 % periodX) + periodX) % periodX;
    const ix1 = (ix0 + 1) % periodX;
    const iy0 = ((y0 % periodY) + periodY) % periodY;
    const iy1 = (iy0 + 1) % periodY;
    const a = hash2(ix0, iy0, seed);
    const b = hash2(ix1, iy0, seed);
    const c = hash2(ix0, iy1, seed);
    const d = hash2(ix1, iy1, seed);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };

  const raw = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    const ty = Math.floor(y / tileH);
    const ly = y % tileH;
    const poolY = Math.sin((y / H) * Math.PI * 2);
    for (let x = 0; x < W; x++) {
      const tx = Math.floor(x / tileW);
      const lx = x % tileW;
      const isCream = (tx + ty) % 2 === 0;

      // Multi-octave painterly gouache brushwork + fine paper grain (100% periodic in X & Y!)
      const brush =
        periodicNoise(x, y, 24, 12, 11) * 26 +
        periodicNoise(x, y, 64, 24, 29) * 14 +
        periodicNoise(x, y, 160, 64, 47) * 8 +
        periodicNoise(x, y, 480, 120, 71) * 4;

      const centerDist = Math.abs(x - 960) / 960;
      const warmPool = (1 - centerDist * centerDist * 0.34) * (0.95 + poolY * 0.03);
      // Slight organic tile-edge darkening (hand-inked wobble +/- 1px)
      const wobble = Math.round(periodicNoise(x, y, 96, 48, 83) * 1.6);
      const seamX = lx + wobble <= 1 || lx + wobble >= tileW - 2;
      const seamY = ly + wobble <= 1 || ly + wobble >= tileH - 2;
      const edgeWear = Math.min(lx, tileW - 1 - lx, ly, tileH - 1 - ly) < 7 ? -8 : 0;
      const tileTint = hash2(tx, ty, 97) * 16;

      let r: number;
      let gg: number;
      let b: number;
      if (seamX || seamY) {
        r = 22 + brush * 0.15;
        gg = 17 + brush * 0.12;
        b = 13 + brush * 0.1;
      } else if (isCream) {
        const sc = brush + tileTint + edgeWear;
        r = (232 + sc) * warmPool;
        gg = (211 + sc * 0.92) * warmPool;
        b = (166 + sc * 0.78) * warmPool;
      } else {
        const sc = brush * 0.55 + tileTint * 0.5 + edgeWear * 0.35;
        r = (38 + sc) * (0.9 + warmPool * 0.16);
        gg = (31 + sc * 0.9) * (0.9 + warmPool * 0.16);
        b = (25 + sc * 0.8) * (0.9 + warmPool * 0.16);
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(10, Math.min(246, Math.round(r)));
      raw[idx + 1] = Math.max(8, Math.min(236, Math.round(gg)));
      raw[idx + 2] = Math.max(6, Math.min(208, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}
const roomFloorBuf = await bakeSeamlessRoomFloor();
atlases["level1-bg-room-floor"] = await packOpaqueImage("level1-bg-room-floor", roomFloorBuf);

// Painted Level 1 Boss Arena (True Side View, 1920x1080)
const bossArenaBuf = await sharp(join(GEN, "level1_bg_boss_arena.png"))
  .resize({ width: 1920, height: 1080, fit: "fill", kernel: "lanczos3" })
  .png()
  .toBuffer();
atlases["level1-bg-boss"] = await packOpaqueImage("level1-bg-boss", bossArenaBuf);

/* ================================================================ LEVELS 2-5 ATLASES */

// Periodic multi-octave 2D value-noise helper shared across seamless gouache floor & brick bakers
function makePeriodicNoise(W: number, H: number) {
  const hash2 = (ix: number, iy: number, seed: number): number => {
    let h = ((ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) & 0xffff) / 65535 - 0.5;
  };
  const noise = (x: number, y: number, px: number, py: number, seed: number): number => {
    const fx = (x / W) * px;
    const fy = (y / H) * py;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const ix0 = ((x0 % px) + px) % px;
    const ix1 = (ix0 + 1) % px;
    const iy0 = ((y0 % py) + py) % py;
    const iy1 = (iy0 + 1) % py;
    const a = hash2(ix0, iy0, seed);
    const b = hash2(ix1, iy0, seed);
    const c = hash2(ix0, iy1, seed);
    const d = hash2(ix1, iy1, seed);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };
  return { hash2, noise };
}

/** Level 2: seamless 1920x480 wet moonlit alley cobblestones with warm center tungsten pool. */
async function bakeLevel2CobblesFloor(): Promise<Buffer> {
  const W = 1920;
  const H = 480;
  const { hash2, noise } = makePeriodicNoise(W, H);
  const raw = Buffer.alloc(W * H * 3);
  const rowH = 40;
  const colW = 80;
  for (let y = 0; y < H; y++) {
    const row = Math.floor(y / rowH);
    const ly = y % rowH;
    const xShift = (row % 2) * (colW / 2);
    for (let x = 0; x < W; x++) {
      const sx = (x + xShift) % W;
      const col = Math.floor(sx / colW);
      const lx = sx % colW;
      const brush =
        noise(x, y, 32, 16, 201) * 20 +
        noise(x, y, 96, 36, 211) * 11 +
        noise(x, y, 240, 80, 223) * 6;
      const wob = Math.round(noise(x, y, 96, 48, 227) * 1.8);
      const mortar = lx + wob <= 2 || lx + wob >= colW - 2 || ly + wob <= 2 || ly + wob >= rowH - 2;
      const stoneVar = hash2(col, row, 229) * 24;
      const centerDist = Math.abs(x - 960) / 960;
      const moonWarm = Math.max(0, 1 - centerDist * centerDist * 1.25);
      const wetSpec = ly > 3 && ly < 11 && lx > 6 && lx < colW - 8 ? 14 : 0;

      let r: number;
      let g: number;
      let b: number;
      if (mortar) {
        r = 22 + brush * 0.2;
        g = 25 + brush * 0.2;
        b = 34 + brush * 0.25;
      } else {
        const base = 60 + stoneVar + brush * 0.7 + wetSpec;
        r = base * 0.92 + moonWarm * 22;
        g = base * 0.98 + moonWarm * 17;
        b = base * 1.18 + moonWarm * 4;
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(12, Math.min(230, Math.round(r)));
      raw[idx + 1] = Math.max(14, Math.min(228, Math.round(g)));
      raw[idx + 2] = Math.max(18, Math.min(238, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

/** Level 3: seamless 1920x480 painted wrought-iron fire-escape grating over moonlit shadow. */
async function bakeLevel3GratingFloor(): Promise<Buffer> {
  const W = 1920;
  const H = 480;
  const { noise } = makePeriodicNoise(W, H);
  const raw = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    const gy = y % 24;
    const isHBar = gy < 5 || gy === 12;
    for (let x = 0; x < W; x++) {
      const gx = x % 48;
      const isVBar = gx < 6 || (gx >= 23 && gx <= 26);
      const brush = noise(x, y, 48, 24, 307) * 14 + noise(x, y, 160, 64, 311) * 7;
      const centerGlow = 1 - Math.pow((x - 960) / 960, 2) * 0.25;
      let r: number;
      let g: number;
      let b: number;
      if (isHBar || isVBar) {
        const hi = gy === 1 || gx === 1 ? 18 : 0;
        r = (58 + hi + brush * 0.5) * centerGlow;
        g = (65 + hi + brush * 0.5) * centerGlow;
        b = (78 + hi + brush * 0.6) * centerGlow;
      } else {
        // Deep blue-slate moonlit shadow beneath iron slats
        r = 24 + brush * 0.3;
        g = 29 + brush * 0.3;
        b = 42 + brush * 0.4;
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(10, Math.min(180, Math.round(r)));
      raw[idx + 1] = Math.max(12, Math.min(185, Math.round(g)));
      raw[idx + 2] = Math.max(18, Math.min(205, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

/** Level 3: standalone seamless 640x180 painted brownstone brick tile for interior switchback void bands (zero atlas bleed!). */
async function bakeLevel3BrickTile(): Promise<Buffer> {
  const W = 640;
  const H = 180;
  const { hash2, noise } = makePeriodicNoise(W, H);
  const raw = Buffer.alloc(W * H * 3);
  const bh = 30;
  const bw = 80;
  for (let y = 0; y < H; y++) {
    const row = Math.floor(y / bh);
    const ly = y % bh;
    const xOff = (row % 2) * (bw / 2);
    for (let x = 0; x < W; x++) {
      const sx = (x + xOff) % W;
      const col = Math.floor(sx / bw);
      const lx = sx % bw;
      const brush = noise(x, y, 16, 8, 353) * 18 + noise(x, y, 64, 24, 359) * 10;
      const mortar = lx <= 2 || ly <= 2;
      const tint = hash2(col, row, 367) * 26;
      let r: number;
      let g: number;
      let b: number;
      if (mortar) {
        r = 44 + brush * 0.25;
        g = 28 + brush * 0.2;
        b = 22 + brush * 0.2;
      } else {
        r = 122 + tint + brush * 0.7;
        g = 68 + tint * 0.6 + brush * 0.45;
        b = 48 + tint * 0.4 + brush * 0.35;
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(18, Math.min(210, Math.round(r)));
      raw[idx + 1] = Math.max(12, Math.min(150, Math.round(g)));
      raw[idx + 2] = Math.max(10, Math.min(120, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

/** Level 4: seamless 1920x480 lacquered crimson-mahogany cabaret dancefloor planks with warm central spotlight sheen. */
async function bakeLevel4CabaretFloor(): Promise<Buffer> {
  const W = 1920;
  const H = 480;
  const { hash2, noise } = makePeriodicNoise(W, H);
  const raw = Buffer.alloc(W * H * 3);
  const plankH = 40;
  const plankW = 240;
  for (let y = 0; y < H; y++) {
    const row = Math.floor(y / plankH);
    const ly = y % plankH;
    const xOff = (row % 2) * 120;
    for (let x = 0; x < W; x++) {
      const sx = (x + xOff) % W;
      const col = Math.floor(sx / plankW);
      const lx = sx % plankW;
      const grain = noise(x, y, 16, 48, 401) * 18 + noise(x, y, 48, 120, 409) * 10;
      const seam = ly <= 1 || lx <= 1;
      const pVar = hash2(col, row, 419) * 20;
      const cd = Math.abs(x - 960) / 960;
      const spot = 1 - cd * cd * 0.42;
      let r: number;
      let g: number;
      let b: number;
      if (seam) {
        r = 28;
        g = 11;
        b = 14;
      } else {
        r = (118 + pVar + grain) * (0.78 + spot * 0.44);
        g = (42 + pVar * 0.45 + grain * 0.4) * (0.72 + spot * 0.42);
        b = (48 + pVar * 0.4 + grain * 0.35) * (0.72 + spot * 0.35);
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(12, Math.min(220, Math.round(r)));
      raw[idx + 1] = Math.max(6, Math.min(130, Math.round(g)));
      raw[idx + 2] = Math.max(8, Math.min(120, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

/** Level 5: seamless 1920x480 Art Deco royal-plum & midnight-violet checkered ballroom floor with subtle brass grout. */
async function bakeLevel5BallroomFloor(): Promise<Buffer> {
  const W = 1920;
  const H = 480;
  const { hash2, noise } = makePeriodicNoise(W, H);
  const raw = Buffer.alloc(W * H * 3);
  const tile = 120;
  for (let y = 0; y < H; y++) {
    const ty = Math.floor(y / tile);
    const ly = y % tile;
    for (let x = 0; x < W; x++) {
      const tx = Math.floor(x / tile);
      const lx = x % tile;
      const isLight = (tx + ty) % 2 === 0;
      const brush = noise(x, y, 24, 12, 503) * 20 + noise(x, y, 72, 28, 509) * 11 + noise(x, y, 200, 80, 521) * 5;
      const wob = Math.round(noise(x, y, 96, 48, 523) * 1.4);
      const seam = lx + wob <= 1 || lx + wob >= tile - 2 || ly + wob <= 1 || ly + wob >= tile - 2;
      const cd = Math.abs(x - 960) / 960;
      const pool = 1 - cd * cd * 0.32;
      const tTint = hash2(tx, ty, 541) * 14;
      let r: number;
      let g: number;
      let b: number;
      if (seam) {
        r = 74 * pool;
        g = 56 * pool;
        b = 42 * pool;
      } else if (isLight) {
        const sc = brush + tTint;
        r = (118 + sc) * pool;
        g = (76 + sc * 0.75) * pool;
        b = (154 + sc * 0.95) * pool;
      } else {
        const sc = brush * 0.55 + tTint * 0.4;
        r = (42 + sc) * (0.85 + pool * 0.22);
        g = (28 + sc * 0.7) * (0.85 + pool * 0.22);
        b = (64 + sc * 0.95) * (0.85 + pool * 0.22);
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(12, Math.min(220, Math.round(r)));
      raw[idx + 1] = Math.max(10, Math.min(185, Math.round(g)));
      raw[idx + 2] = Math.max(18, Math.min(235, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

// --- LEVEL 2: CHARLIE'S CRACKING CANTINA ---
const CHARLIE_H = 360;
const charlieSpecs: ExtractSpec[] = [
  // Idle & Taunt (Row 1 of charlie_boss_idle_windup — natively faces LEFT!)
  { id: "charlie_idle_0", src: "charlie_boss_idle_windup.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: CHARLIE_H, maxW: 540, pivot: "sole" },
  { id: "charlie_idle_1", src: "charlie_boss_idle_windup.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(CHARLIE_H * 0.92), refH: CHARLIE_H, maxW: 540, pivot: "sole" },
  { id: "charlie_idle_2", src: "charlie_boss_idle_windup.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: CHARLIE_H, maxW: 540, pivot: "sole" },
  { id: "charlie_idle_3", src: "charlie_boss_idle_windup.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: CHARLIE_H, maxW: 540, pivot: "sole" },
  // Skillet juggle windups + low foaming scuttle-charge/wave crouch (Row 2 -> flipX: true to face LEFT cleanly!)
  { id: "charlie_windup_0", src: "charlie_boss_idle_windup.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: CHARLIE_H, maxW: 540, pivot: "sole", flipX: true },
  { id: "charlie_windup_1", src: "charlie_boss_idle_windup.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: CHARLIE_H, maxW: 540, pivot: "sole", flipX: true },
  { id: "charlie_charge_wind_0", src: "charlie_boss_idle_windup.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(CHARLIE_H * 0.80), refH: CHARLIE_H, maxW: 540, pivot: "sole", flipX: true },
  { id: "charlie_charge_wind_1", src: "charlie_boss_idle_windup.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: Math.round(CHARLIE_H * 0.78), refH: CHARLIE_H, maxW: 540, pivot: "sole", flipX: true, keepSmall: true },
  // Active Attacks, Reactions & Stock-Pot Fatality (charlie_boss_attacks_reactions -> flipX: true so all face LEFT!)
  { id: "charlie_throw", src: "charlie_boss_attacks_reactions.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: CHARLIE_H, maxW: 540, pivot: "sole", flipX: true },
  { id: "charlie_charge_0", src: "charlie_boss_attacks_reactions.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(CHARLIE_H * 0.76), refH: CHARLIE_H, maxW: 560, pivot: "sole", flipX: true, keepSmall: true },
  { id: "charlie_charge_1", src: "charlie_boss_attacks_reactions.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: Math.round(CHARLIE_H * 0.74), refH: CHARLIE_H, maxW: 560, pivot: "sole", flipX: true, keepSmall: true },
  { id: "charlie_foam_roar", src: "charlie_boss_attacks_reactions.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: Math.round(CHARLIE_H * 0.96), refH: CHARLIE_H, maxW: 580, pivot: "sole", flipX: true, keepSmall: true },
  { id: "charlie_hurt", src: "charlie_boss_attacks_reactions.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: CHARLIE_H, maxW: 540, pivot: "sole", flipX: true, keepSmall: true },
  { id: "charlie_enrage", src: "charlie_boss_attacks_reactions.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: CHARLIE_H, maxW: 540, pivot: "sole", flipX: true, keepSmall: true },
  { id: "charlie_ko", src: "charlie_boss_attacks_reactions.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(CHARLIE_H * 0.90), refH: CHARLIE_H, maxW: 540, pivot: "sole", flipX: true },
  { id: "charlie_stockpot", src: "charlie_boss_attacks_reactions.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: Math.round(CHARLIE_H * 0.88), refH: CHARLIE_H, maxW: 520, pivot: "sole", keepSmall: true },
];

const RAT_H = 250;
const level2ActorSpecs: ExtractSpec[] = [
  { id: "rat_idle", src: "kitchen_rat_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: RAT_H, maxW: 420, pivot: "sole" },
  { id: "rat_walk_0", src: "kitchen_rat_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: RAT_H, maxW: 420, pivot: "sole" },
  { id: "rat_walk_1", src: "kitchen_rat_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: RAT_H, maxW: 420, pivot: "sole" },
  { id: "rat_walk_front", src: "kitchen_rat_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: RAT_H, maxW: 420, pivot: "sole", keepSmall: true },
  { id: "rat_windup", src: "kitchen_rat_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: Math.round(RAT_H * 1.06), refH: RAT_H, maxW: 440, pivot: "sole" },
  { id: "rat_swing", src: "kitchen_rat_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(RAT_H * 0.92), refH: RAT_H, maxW: 460, pivot: "sole" },
  { id: "rat_throw_wind", src: "kitchen_rat_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(RAT_H * 1.04), refH: RAT_H, maxW: 440, pivot: "sole" },
  { id: "rat_hurt", src: "kitchen_rat_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: RAT_H, maxW: 440, pivot: "sole", keepSmall: true },
];

const level2PropSpecs: ExtractSpec[] = [
  { id: "prop_dumpster", src: "level2_props_and_fg.png", box: [0.01, 0.05, 0.27, 0.45], chroma: "magenta", targetH: 220, pivot: "sole" },
  { id: "prop_boxstack", src: "level2_props_and_fg.png", box: [0.27, 0.05, 0.53, 0.45], chroma: "magenta", targetH: 195, pivot: "sole" },
  { id: "prop_steam_grate", src: "level2_props_and_fg.png", box: [0.54, 0.05, 0.76, 0.45], chroma: "magenta", targetH: 135, pivot: "center", keepSmall: true },
  { id: "proj_pan", src: "level2_props_and_fg.png", box: [0.77, 0.02, 0.99, 0.23], chroma: "magenta", targetH: 96, pivot: "center", keepSmall: true },
  { id: "proj_gold_pan", src: "level2_props_and_fg.png", box: [0.77, 0.23, 0.99, 0.48], chroma: "magenta", targetH: 102, pivot: "center", keepSmall: true, stripHalo: true },
  { id: "prop_truck", src: "level2_props_and_fg.png", box: [0.01, 0.52, 0.39, 0.96], chroma: "magenta", targetH: 260, pivot: "sole" },
  { id: "proj_foam", src: "level2_props_and_fg.png", box: [0.39, 0.54, 0.58, 0.92], chroma: "magenta", targetH: 118, pivot: "center", keepSmall: true },
  { id: "l2_fg_left", src: "level2_props_and_fg.png", box: [0.58, 0.47, 0.79, 0.97], chroma: "magenta", targetH: 300, pivot: "bottomLeft" },
  { id: "l2_fg_right", src: "level2_props_and_fg.png", box: [0.80, 0.47, 0.995, 0.97], chroma: "magenta", targetH: 300, pivot: "bottomRight" },
];

// --- LEVEL 3: DESI'S DARLING DWELLINGS (ALL combat sprites face LEFT natively with forward "DDD.", allowMirror: false!) ---
const DESI_H = 380;
const desiSpecs: ExtractSpec[] = [
  // Left-facing Idle, Taunt & Windups (desi_left_a.png — flopped col order, forward "DDD.")
  { id: "desi_idle_0", src: "desi_left_a.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: DESI_H, maxW: 520, pivot: "sole" },
  { id: "desi_idle_1", src: "desi_left_a.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: Math.round(DESI_H * 0.93), refH: DESI_H, maxW: 520, pivot: "sole" },
  { id: "desi_idle_2", src: "desi_left_a.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: DESI_H, maxW: 520, pivot: "sole" },
  { id: "desi_rain_wind", src: "desi_left_a.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: DESI_H, maxW: 520, pivot: "sole" },
  { id: "desi_crow_inhale", src: "desi_left_a.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: DESI_H, maxW: 520, pivot: "sole" },
  { id: "desi_swoop_wind", src: "desi_left_a.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(DESI_H * 0.86), refH: DESI_H, maxW: 540, pivot: "sole" },
  { id: "desi_crow_roar", src: "desi_left_a.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(DESI_H * 0.94), refH: DESI_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "desi_vase_throw", src: "desi_left_a.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: Math.round(DESI_H * 0.96), refH: DESI_H, maxW: 540, pivot: "sole" },
  // Left-facing Swoops, Hurt, Enrage, KO & Cornice Lobber (desi_left_b.png — forward "DDD.")
  { id: "desi_swoop_0", src: "desi_left_b.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(DESI_H * 0.86), refH: DESI_H, maxW: 560, pivot: "sole" },
  { id: "desi_swoop_1", src: "desi_left_b.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: Math.round(DESI_H * 0.62), refH: DESI_H, maxW: 580, pivot: "sole" },
  { id: "desi_hurt", src: "desi_left_b.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: DESI_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "desi_enrage", src: "desi_left_b.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: DESI_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "desi_ko", src: "desi_left_b.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(DESI_H * 0.96), refH: DESI_H, maxW: 520, pivot: "sole", keepSmall: true },
  { id: "desi_cornice_wind", src: "desi_left_b.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: DESI_H, maxW: 500, pivot: "sole" },
  { id: "desi_cornice_throw", src: "desi_left_b.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: Math.round(DESI_H * 0.92), refH: DESI_H, maxW: 540, pivot: "sole" },
  // Dedicated un-mirrored RIGHT-facing Boss Card portrait + Fatality "LINE DRY" gags (forward "DDD."!)
  { id: "desi_card_right", src: "desi_boss_idle_windup.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: DESI_H, maxW: 520, pivot: "sole" },
  { id: "desi_zipline", src: "desi_boss_attacks_reactions.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(DESI_H * 0.88), refH: DESI_H, maxW: 560, pivot: "center" },
  { id: "desi_robe_fall", src: "desi_boss_attacks_reactions.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: Math.round(DESI_H * 0.72), refH: DESI_H, maxW: 460, pivot: "center" },
];

const TENANT_H = 245;
const level3ActorSpecs: ExtractSpec[] = [
  // Raccoon Tenant (8 full poses)
  { id: "raccoon_idle", src: "tenant_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: TENANT_H, maxW: 420, pivot: "sole" },
  { id: "raccoon_walk_0", src: "tenant_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: TENANT_H, maxW: 420, pivot: "sole" },
  { id: "raccoon_walk_1", src: "tenant_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: TENANT_H, maxW: 420, pivot: "sole" },
  { id: "raccoon_walk_front", src: "tenant_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: TENANT_H, maxW: 420, pivot: "sole" },
  { id: "raccoon_windup", src: "tenant_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: Math.round(TENANT_H * 1.06), refH: TENANT_H, maxW: 440, pivot: "sole" },
  { id: "raccoon_swing", src: "tenant_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(TENANT_H * 0.90), refH: TENANT_H, maxW: 460, pivot: "sole" },
  { id: "raccoon_throw_wind", src: "tenant_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(TENANT_H * 1.06), refH: TENANT_H, maxW: 440, pivot: "sole" },
  { id: "raccoon_hurt", src: "tenant_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: TENANT_H, maxW: 440, pivot: "sole", keepSmall: true },
  // Striped-Pajama Tabby Cat & Pink-Cap Pigeon variants (green chroma protects pigeon pink nightcap & rose sheen!)
  { id: "cat_idle", src: "tenant_variants_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: TENANT_H, maxW: 420, pivot: "sole" },
  { id: "cat_walk", src: "tenant_variants_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: TENANT_H, maxW: 420, pivot: "sole" },
  { id: "cat_swing", src: "tenant_variants_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "green", targetH: Math.round(TENANT_H * 1.05), refH: TENANT_H, maxW: 460, pivot: "sole" },
  { id: "cat_hurt", src: "tenant_variants_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "green", targetH: TENANT_H, maxW: 440, pivot: "sole", keepSmall: true },
  { id: "pigeon_idle", src: "tenant_variants_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: Math.round(TENANT_H * 0.92), refH: TENANT_H, maxW: 420, pivot: "sole" },
  { id: "pigeon_walk", src: "tenant_variants_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: Math.round(TENANT_H * 0.92), refH: TENANT_H, maxW: 420, pivot: "sole" },
  { id: "pigeon_swing", src: "tenant_variants_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: Math.round(TENANT_H * 0.96), refH: TENANT_H, maxW: 460, pivot: "sole" },
  { id: "pigeon_hurt", src: "tenant_variants_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: Math.round(TENANT_H * 0.96), refH: TENANT_H, maxW: 440, pivot: "sole", keepSmall: true },
];

const level3PropSpecs: ExtractSpec[] = [
  { id: "prop_railing", src: "level3_props_and_fg.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 135, pivot: "sole" },
  { id: "proj_vase", src: "level3_props_and_fg.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 108, pivot: "center" },
  { id: "proj_note", src: "level3_props_and_fg.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: 110, pivot: "center", stripHalo: true },
  { id: "proj_crow_wave", src: "level3_props_and_fg.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 120, pivot: "center", keepSmall: true, flipX: true },
  { id: "prop_window", src: "level3_props_and_fg.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: 155, pivot: "center" },
  { id: "l3_fg_left", src: "level3_props_and_fg.png", box: [0.255, 0.49, 0.50, 0.96], chroma: "magenta", targetH: 300, pivot: "bottomLeft" },
  { id: "l3_fg_right", src: "level3_props_and_fg.png", box: [0.55, 0.49, 0.745, 0.96], chroma: "magenta", targetH: 300, pivot: "bottomRight" },
  { id: "prop_clothesline", src: "level3_props_and_fg.png", box: [0.745, 0.50, 0.998, 0.96], chroma: "magenta", targetH: 165, pivot: "center", keepSmall: true },
];

// --- LEVEL 4: TIPPI'S TANTALIZING TANGO (green chroma protects violet-lavender raven plumage; flipX normalizes ALL combat poses to face LEFT!) ---
const TIPPI_H = 360;
const tippiSpecs: ExtractSpec[] = [
  { id: "tippi_idle_0", src: "tippi_boss_idle_windup.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: TIPPI_H, maxW: 520, pivot: "sole", flipX: true },
  { id: "tippi_idle_1", src: "tippi_boss_idle_windup.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: Math.round(TIPPI_H * 0.90), refH: TIPPI_H, maxW: 520, pivot: "sole", flipX: true },
  { id: "tippi_idle_2", src: "tippi_boss_idle_windup.png", box: gridBox(4, 2, 2, 0), chroma: "green", targetH: TIPPI_H, maxW: 520, pivot: "sole", flipX: true },
  { id: "tippi_idle_3", src: "tippi_boss_idle_windup.png", box: gridBox(4, 2, 3, 0), chroma: "green", targetH: TIPPI_H, maxW: 540, pivot: "sole", flipX: true },
  { id: "tippi_fan_wind", src: "tippi_boss_idle_windup.png", box: [0.01, 0.50, 0.25, 0.99], chroma: "green", targetH: TIPPI_H, maxW: 540, pivot: "sole", flipX: true },
  { id: "tippi_juggle_wind", src: "tippi_boss_idle_windup.png", box: [0.25, 0.50, 0.43, 0.99], chroma: "green", targetH: Math.round(TIPPI_H * 0.96), refH: TIPPI_H, maxW: 520, pivot: "sole", flipX: true },
  { id: "tippi_swoop_wind", src: "tippi_boss_idle_windup.png", box: [0.42, 0.50, 0.78, 0.99], chroma: "green", targetH: Math.round(TIPPI_H * 0.96), refH: TIPPI_H, maxW: 580, pivot: "sole", flipX: true },
  { id: "tippi_flourish_wind", src: "tippi_boss_idle_windup.png", box: [0.78, 0.50, 0.99, 0.99], chroma: "green", targetH: TIPPI_H, maxW: 520, pivot: "sole" },
  { id: "tippi_kick", src: "tippi_boss_attacks_reactions.png", box: [0.01, 0.01, 0.24, 0.49], chroma: "green", targetH: TIPPI_H, maxW: 540, pivot: "sole", flipX: true },
  { id: "tippi_follow", src: "tippi_boss_attacks_reactions.png", box: [0.24, 0.01, 0.44, 0.49], chroma: "green", targetH: TIPPI_H, maxW: 540, pivot: "sole", flipX: true },
  { id: "tippi_swoop_0", src: "tippi_boss_attacks_reactions.png", box: [0.44, 0.01, 0.77, 0.49], chroma: "green", targetH: Math.round(TIPPI_H * 0.94), refH: TIPPI_H, maxW: 580, pivot: "sole", flipX: true },
  { id: "tippi_swoop_1", src: "tippi_boss_attacks_reactions.png", box: [0.765, 0.01, 0.995, 0.49], chroma: "green", targetH: Math.round(TIPPI_H * 0.88), refH: TIPPI_H, maxW: 580, pivot: "sole", flipX: true },
  { id: "tippi_hurt", src: "tippi_boss_attacks_reactions.png", box: [0.01, 0.50, 0.24, 0.99], chroma: "green", targetH: TIPPI_H, maxW: 520, pivot: "sole", flipX: true, keepSmall: true },
  { id: "tippi_enrage", src: "tippi_boss_attacks_reactions.png", box: [0.24, 0.46, 0.55, 0.99], chroma: "green", targetH: TIPPI_H, maxW: 560, pivot: "sole", flipX: true },
  { id: "tippi_ko", src: "tippi_boss_attacks_reactions.png", box: [0.54, 0.49, 0.75, 0.99], chroma: "green", targetH: TIPPI_H, maxW: 520, pivot: "sole", flipX: true, keepSmall: true },
  { id: "tippi_pole", src: "tippi_boss_attacks_reactions.png", box: [0.76, 0.43, 0.96, 0.99], chroma: "green", targetH: Math.round(TIPPI_H * 1.05), refH: TIPPI_H, maxW: 480, pivot: "sole" },
];

// SHARED BY LEVELS 4 & 5: Noir Club Patron (Fedora Trenchcoat cohesive cast) + proj_stiletto!
const PATRON_H = 255;
const patronActorSpecs: ExtractSpec[] = [
  { id: "patron_enemy_idle", src: "patron_enemy_sheet.png", box: [0.02, 0.02, 0.19, 0.49], chroma: "magenta", targetH: PATRON_H, maxW: 420, pivot: "sole" },
  { id: "patron_enemy_walk_0", src: "patron_enemy_sheet.png", box: [0.20, 0.02, 0.35, 0.49], chroma: "magenta", targetH: PATRON_H, maxW: 420, pivot: "sole" },
  { id: "patron_enemy_walk_1", src: "patron_enemy_sheet.png", box: [0.35, 0.02, 0.51, 0.49], chroma: "magenta", targetH: PATRON_H, maxW: 420, pivot: "sole" },
  { id: "patron_enemy_walk_front", src: "patron_enemy_sheet.png", box: [0.80, 0.02, 0.97, 0.49], chroma: "magenta", targetH: PATRON_H, maxW: 420, pivot: "sole" },
  { id: "patron_enemy_windup", src: "patron_enemy_sheet.png", box: [0.02, 0.51, 0.21, 0.98], chroma: "magenta", targetH: PATRON_H, maxW: 440, pivot: "sole" },
  { id: "patron_enemy_swing", src: "patron_enemy_sheet.png", box: [0.21, 0.51, 0.60, 0.98], chroma: "magenta", targetH: Math.round(PATRON_H * 0.92), refH: PATRON_H, maxW: 520, pivot: "sole" },
  { id: "patron_enemy_throw_wind", src: "patron_enemy_sheet.png", box: [0.59, 0.50, 0.77, 0.98], chroma: "magenta", targetH: Math.round(PATRON_H * 1.06), refH: PATRON_H, maxW: 440, pivot: "sole" },
  { id: "patron_enemy_hurt", src: "patron_enemy_sheet.png", box: [0.77, 0.51, 0.98, 0.98], chroma: "magenta", targetH: PATRON_H, maxW: 440, pivot: "sole", keepSmall: true },
  // Stiletto projectile packed right into shared patron-actors so BOTH Level 4 & Level 5 have it even after LRU eviction!
  { id: "proj_stiletto", src: "level4_props_and_fg.png", box: [0.76, 0.04, 0.98, 0.46], chroma: "green", targetH: 100, pivot: "center", keepSmall: true },
];

const level4PropSpecs: ExtractSpec[] = [
  { id: "prop_cage", src: "level4_props_and_fg.png", box: [0.02, 0.00, 0.23, 0.48], chroma: "green", targetH: 270, pivot: "sole" },
  { id: "prop_pole", src: "level4_props_and_fg.png", box: [0.28, 0.01, 0.46, 0.49], chroma: "green", targetH: 300, pivot: "sole" },
  { id: "prop_tippi_booth", src: "level4_props_and_fg.png", box: [0.50, 0.05, 0.75, 0.46], chroma: "green", targetH: 200, pivot: "sole" },
  { id: "proj_gold_stiletto", src: "level4_props_and_fg.png", box: [0.03, 0.52, 0.24, 0.95], chroma: "green", targetH: 104, pivot: "center", keepSmall: true },
  { id: "prop_tippi_sconce", src: "level4_props_and_fg.png", box: [0.28, 0.52, 0.47, 0.95], chroma: "green", targetH: 140, pivot: "center" },
  { id: "l4_fg_left", src: "level4_props_and_fg.png", box: [0.52, 0.51, 0.74, 0.98], chroma: "green", targetH: 300, pivot: "bottomLeft" },
  { id: "l4_fg_right", src: "level4_props_and_fg.png", box: [0.77, 0.51, 0.98, 0.98], chroma: "green", targetH: 300, pivot: "bottomRight" },
];

// --- LEVEL 5: BESSIE'S BOUNCING BALLROOM (green chroma protects purple sequins, pink vinyl labels & purple boots!) ---
const BESSIE_H = 365;
const bessieSpecs: ExtractSpec[] = [
  // Bessie poses normalized to face LEFT (no text on Bessie!)
  { id: "bessie_idle_0", src: "bessie_boss_idle_windup.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: BESSIE_H, maxW: 500, pivot: "sole" },
  { id: "bessie_idle_1", src: "bessie_boss_idle_windup.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: Math.round(BESSIE_H * 0.92), refH: BESSIE_H, maxW: 500, pivot: "sole", flipX: true },
  { id: "bessie_idle_2", src: "bessie_boss_idle_windup.png", box: gridBox(4, 2, 2, 0), chroma: "green", targetH: BESSIE_H, maxW: 500, pivot: "sole", flipX: true },
  { id: "bessie_idle_3", src: "bessie_boss_idle_windup.png", box: gridBox(4, 2, 3, 0), chroma: "green", targetH: BESSIE_H, maxW: 500, pivot: "sole", flipX: true },
  { id: "bessie_scratch_wind", src: "bessie_boss_idle_windup.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: Math.round(BESSIE_H * 0.95), refH: BESSIE_H, maxW: 520, pivot: "sole", flipX: true, keepSmall: true },
  { id: "bessie_record_wind", src: "bessie_boss_idle_windup.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: Math.round(BESSIE_H * 1.04), refH: BESSIE_H, maxW: 520, pivot: "sole", flipX: true },
  { id: "bessie_bass_wind", src: "bessie_boss_idle_windup.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: BESSIE_H, maxW: 520, pivot: "sole", flipX: true },
  { id: "bessie_fan_wind", src: "bessie_boss_idle_windup.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: BESSIE_H, maxW: 520, pivot: "sole", flipX: true },
  { id: "bessie_record_throw", src: "bessie_boss_attacks_reactions.png", box: [0.01, 0.04, 0.34, 0.48], chroma: "green", targetH: Math.round(BESSIE_H * 0.96), refH: BESSIE_H, maxW: 560, pivot: "sole", flipX: true, keepSmall: true },
  { id: "bessie_bass_slam", src: "bessie_boss_attacks_reactions.png", box: [0.34, 0.04, 0.52, 0.48], chroma: "green", targetH: Math.round(BESSIE_H * 0.88), refH: BESSIE_H, maxW: 500, pivot: "sole", flipX: true },
  { id: "bessie_fan_follow", src: "bessie_boss_attacks_reactions.png", box: [0.53, 0.04, 0.72, 0.48], chroma: "green", targetH: BESSIE_H, maxW: 520, pivot: "sole" },
  // STANDALONE UN-MIRRORED DJ BOOTH ("Bessie's BOUNCING BALLROOM" — NEVER flipX, allowMirror: false in CLIPS!)
  { id: "bessie_booth", src: "bessie_boss_attacks_reactions.png", box: [0.72, 0.06, 0.99, 0.48], chroma: "green", targetH: 265, pivot: "sole" },
  { id: "bessie_hurt", src: "bessie_boss_attacks_reactions.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: BESSIE_H, maxW: 520, pivot: "sole", flipX: true, keepSmall: true },
  { id: "bessie_enrage", src: "bessie_boss_attacks_reactions.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: BESSIE_H, maxW: 520, pivot: "sole", flipX: true, keepSmall: true },
  { id: "bessie_ko", src: "bessie_boss_attacks_reactions.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: Math.round(BESSIE_H * 0.96), refH: BESSIE_H, maxW: 520, pivot: "sole", flipX: true, keepSmall: true },
  { id: "bessie_final_spin", src: "bessie_boss_attacks_reactions.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: Math.round(BESSIE_H * 0.94), refH: BESSIE_H, maxW: 520, pivot: "center" },
];

const BOUNCER_H = 290;
const level5ActorSpecs: ExtractSpec[] = [
  // Gorilla Bouncer (8 poses on magenta chroma)
  { id: "bouncer_idle", src: "bouncer_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: BOUNCER_H, maxW: 460, pivot: "sole" },
  { id: "bouncer_walk_0", src: "bouncer_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: BOUNCER_H, maxW: 460, pivot: "sole" },
  { id: "bouncer_walk_1", src: "bouncer_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: BOUNCER_H, maxW: 460, pivot: "sole" },
  { id: "bouncer_walk_front", src: "bouncer_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: BOUNCER_H, maxW: 460, pivot: "sole" },
  { id: "bouncer_windup", src: "bouncer_sheet.png", box: [0.01, 0.50, 0.27, 0.99], chroma: "magenta", targetH: Math.round(BOUNCER_H * 1.05), refH: BOUNCER_H, maxW: 480, pivot: "sole" },
  { id: "bouncer_swing", src: "bouncer_sheet.png", box: [0.23, 0.50, 0.55, 0.99], chroma: "magenta", targetH: Math.round(BOUNCER_H * 0.96), refH: BOUNCER_H, maxW: 540, pivot: "sole" },
  { id: "bouncer_guard", src: "bouncer_sheet.png", box: [0.54, 0.50, 0.74, 0.99], chroma: "magenta", targetH: BOUNCER_H, maxW: 460, pivot: "sole" },
  { id: "bouncer_hurt", src: "bouncer_sheet.png", box: [0.71, 0.50, 0.99, 0.99], chroma: "magenta", targetH: BOUNCER_H, maxW: 480, pivot: "sole", keepSmall: true },
  // Art Deco Ballroom Seated Patrons & Dancing Couples (green chroma!)
  { id: "bessie_patron_0", src: "level5_crowd_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: 150, pivot: "sole" },
  { id: "bessie_patron_1", src: "level5_crowd_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: 155, pivot: "sole" },
  { id: "bessie_patron_2", src: "level5_crowd_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "green", targetH: 150, pivot: "sole" },
  { id: "bessie_patron_3", src: "level5_crowd_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "green", targetH: 155, pivot: "sole", keepSmall: true },
  { id: "bessie_dancer_0", src: "level5_crowd_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: 245, pivot: "sole" },
  { id: "bessie_dancer_1", src: "level5_crowd_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: 245, pivot: "sole", keepSmall: true },
];

const level5PropSpecs: ExtractSpec[] = [
  { id: "prop_pillar", src: "level5_props_and_fg.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: 260, pivot: "sole" },
  { id: "prop_velvet_rope", src: "level5_props_and_fg.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: 145, pivot: "sole" },
  { id: "prop_bessie_table", src: "level5_props_and_fg.png", box: gridBox(4, 2, 2, 0), chroma: "green", targetH: 185, pivot: "sole", keepSmall: true },
  { id: "proj_record", src: "level5_props_and_fg.png", box: [0.76, 0.03, 0.99, 0.27], chroma: "green", targetH: 96, pivot: "center", keepSmall: true },
  { id: "proj_gold_record", src: "level5_props_and_fg.png", box: [0.76, 0.27, 0.99, 0.49], chroma: "green", targetH: 102, pivot: "center", keepSmall: true },
  { id: "proj_bass", src: "level5_props_and_fg.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: 120, pivot: "center", keepSmall: true },
  { id: "proj_glass_clear", src: "level5_props_and_fg.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: 112, pivot: "center", keepSmall: true },
  { id: "l5_fg_left", src: "level5_props_and_fg.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: 300, pivot: "bottomLeft", keepSmall: true },
  { id: "l5_fg_right", src: "level5_props_and_fg.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: 300, pivot: "bottomRight" },
  { id: "prop_bessie_chairs", src: "level5_crowd_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: 175, pivot: "sole" },
  { id: "prop_shattered_doors", src: "level5_crowd_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: 260, pivot: "sole" },
];

// Pack Levels 2-5 sprite atlases
atlases["charlie"] = await packAtlas("charlie", charlieSpecs);
atlases["level2-actors"] = await packAtlas("level2-actors", level2ActorSpecs);
atlases["level2-props"] = await packAtlas("level2-props", level2PropSpecs);
imgCache.clear();
atlases["desi"] = await packAtlas("desi", desiSpecs);
atlases["level3-actors"] = await packAtlas("level3-actors", level3ActorSpecs);
atlases["level3-props"] = await packAtlas("level3-props", level3PropSpecs);
imgCache.clear();
atlases["tippi"] = await packAtlas("tippi", tippiSpecs);
atlases["patron-actors"] = await packAtlas("patron-actors", patronActorSpecs);
atlases["level4-props"] = await packAtlas("level4-props", level4PropSpecs);
imgCache.clear();
atlases["bessie"] = await packAtlas("bessie", bessieSpecs);
atlases["level5-actors"] = await packAtlas("level5-actors", level5ActorSpecs);
atlases["level5-props"] = await packAtlas("level5-props", level5PropSpecs);
imgCache.clear();

// Pack Levels 2-5 painted room walls, baked seamless floors/brick & boss arenas
async function packWallCropped(key: string, file: string, leftFrac: number, topFrac: number, widthFrac: number, heightFrac: number) {
  const m = await sharp(join(GEN, file)).metadata();
  const buf = await sharp(join(GEN, file))
    .extract({
      left: Math.round(m.width! * leftFrac),
      top: Math.round(m.height! * topFrac),
      width: Math.round(m.width! * widthFrac),
      height: Math.round(m.height! * heightFrac),
    })
    .resize({ width: 1920, height: 640, fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();
  return packOpaqueImage(key, buf);
}
async function packBossArena(key: string, file: string) {
  const buf = await sharp(join(GEN, file))
    .resize({ width: 1920, height: 1080, fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();
  return packOpaqueImage(key, buf);
}

// Level 2 wall: crop 3.4% parchment margin off outer frame so 100% full-bleed down to curb!
atlases["level2-bg-room-wall"] = await packWallCropped("level2-bg-room-wall", "level2_bg_room_wall.png", 0.034, 0.034, 0.932, 0.805);
atlases["level2-bg-room-floor"] = await packOpaqueImage("level2-bg-room-floor", await bakeLevel2CobblesFloor());
atlases["level2-bg-boss"] = await packBossArena("level2-bg-boss", "level2_bg_boss_arena.png");

atlases["level3-bg-room-wall"] = await packWallCropped("level3-bg-room-wall", "level3_bg_room_wall.png", 0, 0, 1, 0.88);
atlases["level3-bg-room-floor"] = await packOpaqueImage("level3-bg-room-floor", await bakeLevel3GratingFloor());
atlases["level3-bg-brick"] = await packOpaqueImage("level3-bg-brick", await bakeLevel3BrickTile());
atlases["level3-bg-boss"] = await packBossArena("level3-bg-boss", "level3_bg_boss_arena.png");

atlases["level4-bg-room-wall"] = await packWallCropped("level4-bg-room-wall", "level4_bg_room_wall.png", 0, 0, 1, 0.91);
atlases["level4-bg-room-floor"] = await packOpaqueImage("level4-bg-room-floor", await bakeLevel4CabaretFloor());
atlases["level4-bg-boss"] = await packBossArena("level4-bg-boss", "level4_bg_boss_arena.png");

atlases["level5-bg-room-wall"] = await packWallCropped("level5-bg-room-wall", "level5_bg_room_wall.png", 0, 0, 1, 0.845);
atlases["level5-bg-room-floor"] = await packOpaqueImage("level5-bg-room-floor", await bakeLevel5BallroomFloor());
atlases["level5-bg-boss"] = await packBossArena("level5-bg-boss", "level5_bg_boss_arena.png");

/* ================================================================ STAGE 6 (CHASE) & LEVELS 7-9 ATLASES */

/** Stage 6: seamless 1920x540 overhead midnight wet asphalt avenue, Art Deco stone sidewalks & yellow lane dashes. */
async function bakeChaseRoadTile(): Promise<Buffer> {
  const W = 1920;
  const H = 540;
  const { hash2, noise } = makePeriodicNoise(W, H);
  const raw = Buffer.alloc(W * H * 3);
  const ROAD_L = 400;
  const ROAD_R = 1520;
  const SW_L = 328;
  const SW_R = 1592;
  const DIVIDERS = [680, 960, 1240];

  for (let y = 0; y < H; y++) {
    const swRow = Math.floor(y / 90);
    const swLy = y % 90;
    const dashY = y % 108;
    const isDash = dashY < 50;
    for (let x = 0; x < W; x++) {
      const brush = noise(x, y, 36, 18, 601) * 16 + noise(x, y, 120, 48, 607) * 8 + noise(x, y, 320, 108, 613) * 4;
      let r = 21;
      let g = 25;
      let b = 38;

      if (x < SW_L || x >= SW_R) {
        // Midnight alley/rooftop void margins under scrolling painted Art Deco rooftops
        r = 20 + brush * 0.25;
        g = 24 + brush * 0.25;
        b = 38 + brush * 0.35;
      } else if (x < ROAD_L || x >= ROAD_R) {
        // Art Deco concrete sidewalks (328..400 & 1520..1592) with crisp curb ink border
        const curbInk = x <= SW_L + 3 || x >= SW_R - 4 || x >= ROAD_L - 4 && x < ROAD_L || x >= ROAD_R && x < ROAD_R + 4;
        const curbLip = (x >= ROAD_L - 10 && x < ROAD_L - 4) || (x >= ROAD_R + 4 && x < ROAD_R + 10);
        const slabSeam = swLy <= 2;
        if (curbInk) {
          r = 16;
          g = 14;
          b = 14;
        } else if (slabSeam) {
          r = 76;
          g = 73;
          b = 68;
        } else {
          const slabTint = hash2(x < 960 ? 0 : 1, swRow, 617) * 14;
          const lift = curbLip ? 24 : 0;
          r = 136 + slabTint + lift + brush * 0.65;
          g = 132 + slabTint + lift + brush * 0.62;
          b = 122 + slabTint + lift + brush * 0.58;
        }
      } else {
        // Wet midnight asphalt avenue (400..1520)
        const onDivider = isDash && DIVIDERS.some((dx) => Math.abs(x - dx) <= 3);
        const onDividerInk = isDash && DIVIDERS.some((dx) => Math.abs(x - dx) === 4 || (Math.abs(x - dx) <= 4 && (dashY === 0 || dashY === 49)));
        const curbShadow = Math.min(x - ROAD_L, ROAD_R - 1 - x) < 18 ? -10 : 0;
        // Subtle darker worn tire tracks in each of the 4 lanes (540, 820, 1100, 1380)
        const laneWear = [540, 820, 1100, 1380].some((lx) => Math.abs(Math.abs(x - lx) - 24) < 10) ? -6 : 0;
        const sheen = Math.max(0, 1 - Math.pow((x - 960) / 560, 2)) * 10;
        if (onDivider) {
          r = 242 + brush * 0.25;
          g = 194 + brush * 0.2;
          b = 76 + brush * 0.15;
        } else if (onDividerInk) {
          r = 18;
          g = 15;
          b = 14;
        } else {
          r = 46 + curbShadow + laneWear + sheen + brush * 0.55;
          g = 50 + curbShadow + laneWear + sheen + brush * 0.55;
          b = 60 + curbShadow + laneWear + sheen * 1.15 + brush * 0.65;
        }
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(10, Math.min(248, Math.round(r)));
      raw[idx + 1] = Math.max(10, Math.min(238, Math.round(g)));
      raw[idx + 2] = Math.max(10, Math.min(240, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

/** Level 7: seamless 1920x480 painted gouache industrial chop-shop concrete hangar slabs with oil wear & moonlight pool. */
async function bakeLevel7HangarFloor(): Promise<Buffer> {
  const W = 1920;
  const H = 480;
  const { hash2, noise } = makePeriodicNoise(W, H);
  const raw = Buffer.alloc(W * H * 3);
  const slabW = 240;
  const slabH = 120;
  for (let y = 0; y < H; y++) {
    const sy = Math.floor(y / slabH);
    const ly = y % slabH;
    for (let x = 0; x < W; x++) {
      const sx = Math.floor(x / slabW);
      const lx = x % slabW;
      const brush = noise(x, y, 24, 12, 701) * 18 + noise(x, y, 80, 32, 709) * 10 + noise(x, y, 240, 80, 719) * 5;
      const wob = Math.round(noise(x, y, 96, 48, 727) * 1.4);
      const seam = lx + wob <= 2 || ly + wob <= 2;
      const slabTint = hash2(sx, sy, 733) * 14;
      const cd = Math.abs(x - 960) / 960;
      const moon = Math.max(0, 1 - cd * cd * 1.35) * 20;
      const safetyStripe = Math.abs(x - 240) < 10 || Math.abs(x - 1680) < 10;
      let r: number;
      let g: number;
      let b: number;
      if (seam) {
        r = 46 + brush * 0.2;
        g = 49 + brush * 0.2;
        b = 53 + brush * 0.22;
      } else if (safetyStripe) {
        r = 186 + brush * 0.5;
        g = 148 + brush * 0.45;
        b = 62 + brush * 0.35;
      } else {
        const base = 104 + slabTint + brush * 0.65;
        r = base * 0.98 + moon * 0.9;
        g = base * 1.0 + moon * 0.95;
        b = base * 1.04 + moon * 1.15;
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(18, Math.min(220, Math.round(r)));
      raw[idx + 1] = Math.max(18, Math.min(220, Math.round(g)));
      raw[idx + 2] = Math.max(20, Math.min(228, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

/** Level 8: seamless 1920x480 weathered dark harbor timber wharf planks with rusty iron bolt heads & salty sheen. */
async function bakeLevel8WharfFloor(): Promise<Buffer> {
  const W = 1920;
  const H = 480;
  const { hash2, noise } = makePeriodicNoise(W, H);
  const raw = Buffer.alloc(W * H * 3);
  const plankH = 40;
  const plankW = 320;
  for (let y = 0; y < H; y++) {
    const row = Math.floor(y / plankH);
    const ly = y % plankH;
    const xOff = (row % 2) * 160;
    for (let x = 0; x < W; x++) {
      const sx = (x + xOff) % W;
      const col = Math.floor(sx / plankW);
      const lx = sx % plankW;
      const grain = noise(x, y, 14, 56, 809) * 18 + noise(x, y, 48, 120, 811) * 10;
      const seam = ly <= 2 || lx <= 2;
      const nail = (lx > 10 && lx < 16 || lx > plankW - 16 && lx < plankW - 10) && (ly > 9 && ly < 15 || ly > plankH - 15 && ly < plankH - 9);
      const pVar = hash2(col, row, 821) * 20;
      const cd = Math.abs(x - 960) / 960;
      const lamp = 1 - cd * cd * 0.34;
      let r: number;
      let g: number;
      let b: number;
      if (seam) {
        r = 22;
        g = 18;
        b = 16;
      } else if (nail) {
        r = 38;
        g = 36;
        b = 38;
      } else {
        r = (98 + pVar + grain) * (0.82 + lamp * 0.3);
        g = (78 + pVar * 0.8 + grain * 0.8) * (0.82 + lamp * 0.28);
        b = (60 + pVar * 0.65 + grain * 0.65) * (0.85 + lamp * 0.28);
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(12, Math.min(198, Math.round(r)));
      raw[idx + 1] = Math.max(10, Math.min(176, Math.round(g)));
      raw[idx + 2] = Math.max(10, Math.min(164, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

/** Level 9: seamless 1920x480 ten-lane polished maple bowling yacht deck (x=140..1762) with teak gutters & port/starboard brass-and-mahogany rails (x=0..120 & 1800..1920). */
async function bakeLevel9YachtFloor(): Promise<Buffer> {
  const W = 1920;
  const H = 480;
  const { hash2, noise } = makePeriodicNoise(W, H);
  const raw = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    const postY = y % 120;
    const isStanchion = postY >= 50 && postY <= 68;
    const arrowY = y % 240;
    for (let x = 0; x < W; x++) {
      const grain = noise(x, y, 96, 12, 907) * 14 + noise(x, y, 240, 32, 911) * 7;
      let r = 82;
      let g = 46;
      let b = 26;

      if (x < 120 || x >= 1800) {
        // Varnished mahogany & brass yacht deck railing flanking the 10-lane bowling floor
        const distIn = x < 120 ? x : 1919 - x;
        const ink = distIn <= 4 || distIn >= 115 || distIn === 28 || distIn === 86;
        const brassRail = distIn > 28 && distIn < 44 || (isStanchion && distIn >= 22 && distIn <= 54);
        if (ink) {
          r = 16;
          g = 11;
          b = 8;
        } else if (brassRail) {
          r = 216 + grain * 0.5;
          g = 166 + grain * 0.4;
          b = 72 + grain * 0.3;
        } else if (distIn < 28) {
          // Midnight ocean sliver outside gunwale
          r = 22 + grain * 0.25;
          g = 34 + grain * 0.3;
          b = 58 + grain * 0.4;
        } else {
          // Polished teak gunwale rail
          r = 104 + grain * 0.65;
          g = 56 + grain * 0.45;
          b = 30 + grain * 0.35;
        }
      } else if (x >= 140 && x < 1762) {
        const rel = x - 140;
        const lane = Math.floor(rel / 164);
        const lx = rel % 164;
        if (lane < 10 && lx < 146) {
          const strip = Math.floor(lx / 14.6);
          const stripTint = hash2(lane * 13 + strip, 1, 919) * 14;
          const border = lx <= 1 || lx >= 144;
          // Classic dark bowling lane triangle arrow centered at lx = 73, arrowY = 110..136
          const dy = arrowY - 110;
          const inArrow = dy >= 0 && dy <= 24 && Math.abs(lx - 73) <= dy * 0.48;
          const sheen = 1 - Math.pow((x - 960) / 860, 2) * 0.22;
          if (border) {
            r = 118;
            g = 82;
            b = 42;
          } else if (inArrow) {
            r = 74;
            g = 40;
            b = 22;
          } else {
            const alt = lane % 2 === 0 ? 6 : -6;
            r = (224 + alt + stripTint + grain * 0.8) * sheen;
            g = (186 + alt + stripTint * 0.85 + grain * 0.68) * sheen;
            b = (118 + alt * 0.6 + stripTint * 0.6 + grain * 0.5) * sheen;
          }
        } else {
          // Recessed dark teak gutter between lanes
          const gutterCenter = Math.abs(lx - 155) < 5 ? -10 : 0;
          r = 68 + gutterCenter + grain * 0.35;
          g = 38 + gutterCenter + grain * 0.25;
          b = 22 + gutterCenter + grain * 0.2;
        }
      } else {
        // Teak apron transition between gunwale and outer lane
        r = 88 + grain * 0.5;
        g = 52 + grain * 0.38;
        b = 28 + grain * 0.28;
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(10, Math.min(246, Math.round(r)));
      raw[idx + 1] = Math.max(8, Math.min(224, Math.round(g)));
      raw[idx + 2] = Math.max(6, Math.min(182, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

// --- STAGE 6: THE MIDNIGHT CHASE (green chroma protects pink limo fins; magenta chroma protects rooftops/props!) ---
const chaseActorSpecs: ExtractSpec[] = [
  { id: "chase_taxi_0", src: "chase_vehicles_props.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: 184, pivot: "center" },
  { id: "chase_taxi_ram", src: "chase_vehicles_props.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: 210, refH: 184, pivot: "center", keepSmall: true },
  { id: "chase_limo_0", src: "chase_vehicles_props.png", box: gridBox(4, 2, 2, 0), chroma: "green", targetH: 236, pivot: "center" },
  { id: "chase_tow_truck", src: "chase_vehicles_props.png", box: gridBox(4, 2, 3, 0), chroma: "green", targetH: 164, pivot: "center", keepSmall: true },
  { id: "chase_car_0", src: "chase_vehicles_props.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: 176, pivot: "center" },
  { id: "chase_car_1", src: "chase_vehicles_props.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: 176, pivot: "center" },
  { id: "chase_car_2", src: "chase_vehicles_props.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: 176, pivot: "center" },
  { id: "chase_car_3", src: "chase_vehicles_props.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: 176, pivot: "center" },
  { id: "chase_roof_0", src: "chase_rooftops_and_fg.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 235, pivot: "center" },
  { id: "chase_roof_1", src: "chase_rooftops_and_fg.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 235, pivot: "center" },
  { id: "chase_pickup_shield", src: "chase_rooftops_and_fg.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: 96, pivot: "center", keepSmall: true },
  { id: "chase_pickup_nitro", src: "chase_rooftops_and_fg.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 96, pivot: "center", keepSmall: true },
  { id: "chase_hydrant", src: "chase_rooftops_and_fg.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: 52, pivot: "center" },
  { id: "chase_streetlamp", src: "chase_rooftops_and_fg.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: 88, pivot: "center" },
  { id: "chase_fg_left", src: "chase_rooftops_and_fg.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 280, pivot: "bottomLeft" },
  { id: "chase_fg_right", src: "chase_rooftops_and_fg.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: 280, pivot: "bottomRight" },
];

// --- LEVEL 7: HARRY'S HOLY HAULERS (TEXT GUARD: ALL Harry poses carry forward "HARRY" -> ZERO flipX, allowMirror: false!) ---
const HARRY_H = 365;
const harrySpecs: ExtractSpec[] = [
  { id: "harry_idle_0", src: "harry_boss_idle_windup.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: HARRY_H, maxW: 520, pivot: "sole" },
  { id: "harry_idle_1", src: "harry_boss_idle_windup.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(HARRY_H * 0.92), refH: HARRY_H, maxW: 520, pivot: "sole" },
  { id: "harry_idle_2", src: "harry_boss_idle_windup.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: HARRY_H, maxW: 540, pivot: "sole" },
  { id: "harry_idle_3", src: "harry_boss_idle_windup.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: HARRY_H, maxW: 520, pivot: "sole" },
  { id: "harry_juggle_wind_0", src: "harry_boss_idle_windup.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: Math.round(HARRY_H * 1.04), refH: HARRY_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "harry_juggle_wind_1", src: "harry_boss_idle_windup.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(HARRY_H * 1.06), refH: HARRY_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "harry_hook_wind", src: "harry_boss_idle_windup.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(HARRY_H * 1.12), refH: HARRY_H, maxW: 520, pivot: "sole", keepSmall: true },
  // Patched charge windup & distinct opposite-leg lunge stride with crystal-clear "HARRY" chest patch!
  { id: "harry_charge_wind", src: "harry_charge_patch.png", box: [0.01, 0.02, 0.49, 0.98], chroma: "magenta", targetH: Math.round(HARRY_H * 0.90), refH: HARRY_H, maxW: 540, pivot: "sole" },
  { id: "harry_throw", src: "harry_boss_attacks_reactions.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: HARRY_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "harry_hook_pull", src: "harry_boss_attacks_reactions.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(HARRY_H * 1.10), refH: HARRY_H, maxW: 520, pivot: "sole", keepSmall: true },
  { id: "harry_charge_0", src: "harry_boss_attacks_reactions.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: Math.round(HARRY_H * 0.90), refH: HARRY_H, maxW: 550, pivot: "sole" },
  { id: "harry_charge_1", src: "harry_charge_patch.png", box: [0.49, 0.02, 0.99, 0.98], chroma: "magenta", targetH: Math.round(HARRY_H * 0.88), refH: HARRY_H, maxW: 550, pivot: "sole" },
  { id: "harry_hurt", src: "harry_boss_attacks_reactions.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: HARRY_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "harry_enrage", src: "harry_boss_attacks_reactions.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: HARRY_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "harry_ko", src: "harry_boss_attacks_reactions.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(HARRY_H * 0.88), refH: HARRY_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "harry_winch_wrapped", src: "harry_boss_attacks_reactions.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: HARRY_H, maxW: 480, pivot: "sole" },
  // Dedicated RIGHT-FACING Boss Card portrait with forward "HARRY" + Fatality #7 Panel 3 comic deli-chip stack!
  { id: "harry_card_right", src: "harry_extras.png", box: gridBox(2, 2, 0, 0), chroma: "magenta", targetH: HARRY_H, maxW: 540, pivot: "sole" },
  { id: "harry_chop_stack", src: "harry_extras.png", box: gridBox(2, 2, 1, 0), chroma: "magenta", targetH: 310, maxW: 420, pivot: "sole", keepSmall: true },
];

const MECHANIC_H = 250;
const level7ActorSpecs: ExtractSpec[] = [
  { id: "mechanic_idle", src: "mechanic_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: MECHANIC_H, maxW: 440, pivot: "sole" },
  { id: "mechanic_walk_0", src: "mechanic_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: MECHANIC_H, maxW: 440, pivot: "sole" },
  { id: "mechanic_walk_1", src: "mechanic_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: MECHANIC_H, maxW: 440, pivot: "sole" },
  { id: "mechanic_walk_front", src: "mechanic_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: MECHANIC_H, maxW: 440, pivot: "sole" },
  { id: "mechanic_windup", src: "mechanic_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: Math.round(MECHANIC_H * 1.06), refH: MECHANIC_H, maxW: 480, pivot: "sole" },
  { id: "mechanic_swing", src: "mechanic_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(MECHANIC_H * 0.94), refH: MECHANIC_H, maxW: 520, pivot: "sole", keepSmall: true },
  { id: "mechanic_throw_wind", src: "mechanic_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: MECHANIC_H, maxW: 480, pivot: "sole" },
  { id: "mechanic_hurt", src: "mechanic_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: MECHANIC_H, maxW: 480, pivot: "sole", keepSmall: true },
];

const level7PropSpecs: ExtractSpec[] = [
  { id: "prop_car_wreck", src: "level7_props_and_fg.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 185, pivot: "sole" },
  { id: "prop_tire_stack", src: "level7_props_and_fg.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 165, pivot: "sole" },
  { id: "prop_oil_slick", src: "level7_props_and_fg.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: 96, pivot: "center", keepSmall: true },
  { id: "prop_spark_wire_0", src: "level7_props_and_fg.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 112, pivot: "center", keepSmall: true },
  { id: "prop_spark_wire_1", src: "level7_props_and_fg.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: 142, refH: 112, pivot: "center", keepSmall: true },
  { id: "proj_muffler", src: "level7_props_and_fg.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: 110, pivot: "center" },
  { id: "l7_fg_left", src: "level7_props_and_fg.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 295, pivot: "bottomLeft", keepSmall: true },
  { id: "l7_fg_right", src: "level7_props_and_fg.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: 295, pivot: "bottomRight", keepSmall: true },
  { id: "prop_winch_hook", src: "harry_extras.png", box: gridBox(2, 2, 0, 1), chroma: "magenta", targetH: 132, pivot: "sole" },
  { id: "proj_wrench", src: "harry_extras.png", box: gridBox(2, 2, 1, 1), chroma: "magenta", targetH: 102, pivot: "center" },
];

// --- LEVEL 8: IVY'S ILLUMINATING IMPORTS (TEXT GUARD: prop_container carries "IMPORTS" -> NEVER mirrored!) ---
const IVY_H = 380;
const ivySpecs: ExtractSpec[] = [
  { id: "ivy_idle_0", src: "ivy_boss_idle_windup.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: IVY_H, maxW: 500, pivot: "sole" },
  { id: "ivy_idle_1", src: "ivy_boss_idle_windup.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(IVY_H * 0.97), refH: IVY_H, maxW: 500, pivot: "sole" },
  { id: "ivy_idle_2", src: "ivy_boss_idle_windup.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: IVY_H, maxW: 520, pivot: "sole" },
  { id: "ivy_rain_wind", src: "ivy_boss_idle_windup.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: Math.round(IVY_H * 1.04), refH: IVY_H, maxW: 560, pivot: "sole" },
  { id: "ivy_fan_wind", src: "ivy_boss_idle_windup.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: IVY_H, maxW: 540, pivot: "sole" },
  { id: "ivy_swoop_wind", src: "ivy_boss_idle_windup.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(IVY_H * 0.96), refH: IVY_H, maxW: 560, pivot: "sole" },
  { id: "ivy_cast_follow", src: "ivy_boss_idle_windup.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: IVY_H, maxW: 560, pivot: "sole" },
  { id: "ivy_tower_lob", src: "ivy_boss_idle_windup.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: Math.round(IVY_H * 1.04), refH: IVY_H, maxW: 540, pivot: "sole" },
  { id: "ivy_cast", src: "ivy_boss_attacks_reactions.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: IVY_H, maxW: 560, pivot: "sole" },
  { id: "ivy_swoop_0", src: "ivy_boss_attacks_reactions.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(IVY_H * 0.88), refH: IVY_H, maxW: 560, pivot: "sole" },
  { id: "ivy_swoop_1", src: "ivy_boss_attacks_reactions.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: Math.round(IVY_H * 0.86), refH: IVY_H, maxW: 560, pivot: "sole" },
  { id: "ivy_hurt", src: "ivy_boss_attacks_reactions.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: IVY_H, maxW: 560, pivot: "sole", keepSmall: true },
  { id: "ivy_enrage", src: "ivy_boss_attacks_reactions.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: Math.round(IVY_H * 1.04), refH: IVY_H, maxW: 560, pivot: "sole" },
  { id: "ivy_ko", src: "ivy_boss_attacks_reactions.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(IVY_H * 0.82), refH: IVY_H, maxW: 520, pivot: "sole", keepSmall: true },
  { id: "ivy_lamp_head", src: "ivy_boss_attacks_reactions.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: IVY_H, maxW: 480, pivot: "sole" },
  { id: "ivy_lamp_glow", src: "ivy_boss_attacks_reactions.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: Math.round(IVY_H * 1.06), refH: IVY_H, maxW: 520, pivot: "sole", keepSmall: true, stripHalo: true },
];

const DOCKER_H = 270;
const level8ActorSpecs: ExtractSpec[] = [
  { id: "docker_idle", src: "docker_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: DOCKER_H, maxW: 440, pivot: "sole" },
  { id: "docker_walk_0", src: "docker_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: DOCKER_H, maxW: 440, pivot: "sole" },
  { id: "docker_walk_1", src: "docker_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: DOCKER_H, maxW: 440, pivot: "sole" },
  { id: "docker_walk_front", src: "docker_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: DOCKER_H, maxW: 440, pivot: "sole" },
  { id: "docker_windup", src: "docker_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: DOCKER_H, maxW: 460, pivot: "sole" },
  { id: "docker_swing", src: "docker_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: DOCKER_H, maxW: 520, pivot: "sole" },
  { id: "docker_throw_wind", src: "docker_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: Math.round(DOCKER_H * 1.06), refH: DOCKER_H, maxW: 480, pivot: "sole" },
  { id: "docker_hurt", src: "docker_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: DOCKER_H, maxW: 480, pivot: "sole", flipX: true, keepSmall: true },
  // Ensemble #7 Variant 1: Slate-grey overalls Walrus with dual iron cargo hooks!
  { id: "docker2_idle", src: "docker_variant_sheet.png", box: gridBox(2, 2, 0, 0), chroma: "magenta", targetH: DOCKER_H, maxW: 440, pivot: "sole" },
  { id: "docker2_walk", src: "docker_variant_sheet.png", box: gridBox(2, 2, 1, 0), chroma: "magenta", targetH: DOCKER_H, maxW: 460, pivot: "sole" },
  { id: "docker2_swing", src: "docker_variant_sheet.png", box: gridBox(2, 2, 0, 1), chroma: "magenta", targetH: DOCKER_H, maxW: 520, pivot: "sole", keepSmall: true },
  { id: "docker2_hurt", src: "docker_variant_sheet.png", box: gridBox(2, 2, 1, 1), chroma: "magenta", targetH: DOCKER_H, maxW: 480, pivot: "sole", keepSmall: true },
];

const level8PropSpecs: ExtractSpec[] = [
  { id: "prop_container", src: "level8_props_and_fg.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 225, pivot: "sole" },
  { id: "prop_luxury_car", src: "level8_props_and_fg.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 180, pivot: "sole" },
  { id: "proj_lamp", src: "level8_props_and_fg.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: 120, pivot: "center", keepSmall: true },
  { id: "proj_pearl", src: "level8_props_and_fg.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 88, pivot: "center" },
  { id: "proj_gold_heirloom", src: "level8_props_and_fg.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: 112, pivot: "center", keepSmall: true },
  { id: "prop_wharf_lamp", src: "level8_props_and_fg.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: 255, pivot: "sole" },
  { id: "l8_fg_left", src: "level8_props_and_fg.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 280, pivot: "bottomLeft" },
  { id: "l8_fg_right", src: "level8_props_and_fg.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: 295, pivot: "bottomRight" },
];

// --- LEVEL 9: KEWPIE'S KICKING KLIPPER (green chroma protects pink pig & cummerbund; split into kewpie F1+Transform + kewpie-f2 F2+Fatality!) ---
const KEWPIE_H = 360;
const kewpieF1Specs: ExtractSpec[] = [
  { id: "kewpie_f1_idle_0", src: "kewpie_f1_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: KEWPIE_H, maxW: 520, pivot: "sole" },
  { id: "kewpie_f1_idle_1", src: "kewpie_f1_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: Math.round(KEWPIE_H * 0.96), refH: KEWPIE_H, maxW: 520, pivot: "sole", keepSmall: true },
  { id: "kewpie_f1_juggle_wind", src: "kewpie_f1_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "green", targetH: Math.round(KEWPIE_H * 1.04), refH: KEWPIE_H, maxW: 520, pivot: "sole" },
  { id: "kewpie_f1_throw", src: "kewpie_f1_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "green", targetH: KEWPIE_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "kewpie_f1_slide_wind", src: "kewpie_f1_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: Math.round(KEWPIE_H * 0.90), refH: KEWPIE_H, maxW: 540, pivot: "sole" },
  { id: "kewpie_f1_slide_release", src: "kewpie_f1_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: Math.round(KEWPIE_H * 0.92), refH: KEWPIE_H, maxW: 550, pivot: "sole", keepSmall: true },
  { id: "kewpie_f1_fan_wind", src: "kewpie_f1_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: KEWPIE_H, maxW: 520, pivot: "sole", keepSmall: true },
  { id: "kewpie_f1_hurt", src: "kewpie_f1_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: KEWPIE_H, maxW: 540, pivot: "sole", keepSmall: true },
  // 2-frame non-looping tuxedo-rip transformation (75f total -> reveals Form 2 "KEWPIE" shirt -> allowMirror: false!)
  { id: "kewpie_transform_0", src: "kewpie_f2_idle_transform.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: KEWPIE_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "kewpie_transform_1", src: "kewpie_f2_idle_transform.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: Math.round(KEWPIE_H * 1.04), refH: KEWPIE_H, maxW: 540, pivot: "sole", keepSmall: true },
];

const kewpieF2Specs: ExtractSpec[] = [
  // ALL Form 2 poses natively face LEFT with forward "KEWPIE" shirt -> ZERO flipX, allowMirror: false!
  { id: "kewpie_f2_idle_0", src: "kewpie_f2_idle_transform.png", box: gridBox(4, 2, 3, 0), chroma: "green", targetH: KEWPIE_H, maxW: 540, pivot: "sole", keepSmall: true },
  { id: "kewpie_f2_idle_1", src: "kewpie_f2_idle_transform.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: Math.round(KEWPIE_H * 0.96), refH: KEWPIE_H, maxW: 540, pivot: "sole" },
  { id: "kewpie_f2_juggle_wind", src: "kewpie_f2_idle_transform.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: Math.round(KEWPIE_H * 1.06), refH: KEWPIE_H, maxW: 540, pivot: "sole" },
  { id: "kewpie_f2_charge_wind", src: "kewpie_f2_idle_transform.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: Math.round(KEWPIE_H * 0.88), refH: KEWPIE_H, maxW: 550, pivot: "sole" },
  { id: "kewpie_f2_slide_wind", src: "kewpie_f2_idle_transform.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: Math.round(KEWPIE_H * 0.88), refH: KEWPIE_H, maxW: 550, pivot: "sole" },
  { id: "kewpie_f2_throw", src: "kewpie_f2_attacks_reactions.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: KEWPIE_H, maxW: 550, pivot: "sole", keepSmall: true },
  { id: "kewpie_f2_slide_throw", src: "kewpie_f2_attacks_reactions.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: Math.round(KEWPIE_H * 0.90), refH: KEWPIE_H, maxW: 550, pivot: "sole" },
  { id: "kewpie_f2_charge_0", src: "kewpie_f2_attacks_reactions.png", box: gridBox(4, 2, 2, 0), chroma: "green", targetH: Math.round(KEWPIE_H * 0.88), refH: KEWPIE_H, maxW: 550, pivot: "sole" },
  // Patched torn-sleeve opposite-leg charge stride B & crystal-clear "KEWPIE" inflated balloon Fatality #9 gag!
  { id: "kewpie_f2_charge_1", src: "kewpie_f2_patch.png", box: [0.01, 0.02, 0.50, 0.98], chroma: "green", targetH: Math.round(KEWPIE_H * 0.88), refH: KEWPIE_H, maxW: 560, pivot: "sole" },
  { id: "kewpie_f2_hurt", src: "kewpie_f2_attacks_reactions.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: KEWPIE_H, maxW: 540, pivot: "sole" },
  { id: "kewpie_f2_ko", src: "kewpie_f2_attacks_reactions.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: Math.round(KEWPIE_H * 0.92), refH: KEWPIE_H, maxW: 520, pivot: "sole", keepSmall: true },
  { id: "kewpie_inflate_0", src: "kewpie_f2_patch.png", box: [0.51, 0.02, 0.99, 0.98], chroma: "green", targetH: Math.round(KEWPIE_H * 1.08), refH: KEWPIE_H, maxW: 560, pivot: "sole" },
  { id: "kewpie_pop_burst", src: "kewpie_f2_attacks_reactions.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: 340, maxW: 480, pivot: "center", keepSmall: true },
];

const SAILOR_H = 240;
const level9ActorSpecs: ExtractSpec[] = [
  { id: "sailor_idle", src: "sailor_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: SAILOR_H, maxW: 420, pivot: "sole" },
  { id: "sailor_walk_0", src: "sailor_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: SAILOR_H, maxW: 420, pivot: "sole" },
  { id: "sailor_walk_1", src: "sailor_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: SAILOR_H, maxW: 420, pivot: "sole" },
  { id: "sailor_walk_front", src: "sailor_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: SAILOR_H, maxW: 420, pivot: "sole" },
  { id: "sailor_windup", src: "sailor_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: Math.round(SAILOR_H * 1.06), refH: SAILOR_H, maxW: 440, pivot: "sole" },
  { id: "sailor_swing", src: "sailor_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(SAILOR_H * 0.94), refH: SAILOR_H, maxW: 480, pivot: "sole", keepSmall: true },
  { id: "sailor_throw_wind", src: "sailor_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: SAILOR_H, maxW: 440, pivot: "sole" },
  { id: "sailor_hurt", src: "sailor_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: SAILOR_H, maxW: 460, pivot: "sole", keepSmall: true },
];

const level9PropSpecs: ExtractSpec[] = [
  { id: "prop_pin_rack", src: "level9_props_and_fg.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 175, pivot: "sole" },
  { id: "prop_fountain", src: "level9_props_and_fg.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 205, pivot: "sole", keepSmall: true },
  { id: "proj_pin", src: "level9_props_and_fg.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: 108, pivot: "center" },
  { id: "proj_gold_pin", src: "level9_props_and_fg.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 112, pivot: "center", keepSmall: true },
  { id: "proj_spiked_ball", src: "level9_props_and_fg.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: 112, pivot: "center" },
  { id: "proj_smoke", src: "level9_props_and_fg.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: 116, pivot: "center", keepSmall: true },
  { id: "l9_fg_left", src: "level9_props_and_fg.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 295, pivot: "bottomLeft" },
  { id: "l9_fg_right", src: "level9_props_and_fg.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: 295, pivot: "bottomRight" },
];

// Pack Stage 6 & Levels 7-9 sprite atlases + painted backdrops
atlases["chase-actors"] = await packAtlas("chase-actors", chaseActorSpecs);
atlases["chase-bg-road"] = await packOpaqueImage("chase-bg-road", await bakeChaseRoadTile());
imgCache.clear();

atlases["harry"] = await packAtlas("harry", harrySpecs);
atlases["level7-actors"] = await packAtlas("level7-actors", level7ActorSpecs);
atlases["level7-props"] = await packAtlas("level7-props", level7PropSpecs);
atlases["level7-bg-room-wall"] = await packWallCropped("level7-bg-room-wall", "level7_bg_room_wall.png", 0, 0, 1, 0.945);
atlases["level7-bg-room-floor"] = await packOpaqueImage("level7-bg-room-floor", await bakeLevel7HangarFloor());
atlases["level7-bg-boss"] = await packBossArena("level7-bg-boss", "level7_bg_boss_arena.png");
imgCache.clear();

atlases["ivy"] = await packAtlas("ivy", ivySpecs);
atlases["level8-actors"] = await packAtlas("level8-actors", level8ActorSpecs);
atlases["level8-props"] = await packAtlas("level8-props", level8PropSpecs);
atlases["level8-bg-room-wall"] = await packWallCropped("level8-bg-room-wall", "level8_bg_room_wall.png", 0, 0, 1, 0.86);
atlases["level8-bg-room-floor"] = await packOpaqueImage("level8-bg-room-floor", await bakeLevel8WharfFloor());
atlases["level8-bg-boss"] = await packBossArena("level8-bg-boss", "level8_bg_boss_arena.png");
imgCache.clear();

atlases["kewpie"] = await packAtlas("kewpie", kewpieF1Specs);
atlases["kewpie-f2"] = await packAtlas("kewpie-f2", kewpieF2Specs);
atlases["level9-actors"] = await packAtlas("level9-actors", level9ActorSpecs);
atlases["level9-props"] = await packAtlas("level9-props", level9PropSpecs);
atlases["level9-bg-room-wall"] = await packWallCropped("level9-bg-room-wall", "level9_bg_room_wall.png", 0, 0, 1, 0.895);
atlases["level9-bg-room-floor"] = await packOpaqueImage("level9-bg-room-floor", await bakeLevel9YachtFloor());
atlases["level9-bg-boss"] = await packBossArena("level9-bg-boss", "level9_bg_boss_arena.png");
imgCache.clear();

/* ================================================================ STAGE 10 (LABYRINTH & DAWN) + SHELL HERO / WORLD MAP / MEDALLIONS */

/** Bake seamless 1920x480 below-deck inlaid dark walnut parquet floor + central crimson-and-gold Art Deco runner (x=806..1114). */
async function bakeLabyrinthFloor(): Promise<Buffer> {
  const W = 1920;
  const H = 480;
  const { hash2, noise } = makePeriodicNoise(W, H);
  const raw = Buffer.alloc(W * H * 3);
  const plankH = 40;
  const plankW = 240;
  for (let y = 0; y < H; y++) {
    const row = Math.floor(y / plankH);
    const ly = y % plankH;
    const xOff = (row % 2) * 120;
    const dy = (y % 60) - 30;
    for (let x = 0; x < W; x++) {
      const grain = noise(x, y, 22, 72, 1009) * 14 + noise(x, y, 64, 160, 1013) * 8;
      let r: number;
      let g: number;
      let b: number;
      if (x >= 806 && x < 1114) {
        // Royal crimson velvet carpet runner leading straight to the far-wall doorway (x=816..1104)
        const distEdge = Math.min(x - 806, 1113 - x);
        const isInk = distEdge < 4 || distEdge === 16 || distEdge === 28;
        const isGoldTrim = distEdge >= 10 && distEdge <= 22 && !isInk;
        const dx = Math.abs(x - 960);
        const diamond = Math.abs((dx % 60) - 30) + Math.abs(dy);
        const isDiamond = distEdge > 34 && Math.abs(diamond - 24) < 3.2;
        if (isInk) {
          r = 16;
          g = 11;
          b = 10;
        } else if (isGoldTrim) {
          r = 212 + grain * 0.45;
          g = 164 + grain * 0.4;
          b = 68 + grain * 0.25;
        } else if (isDiamond) {
          r = 168 + grain * 0.4;
          g = 118 + grain * 0.35;
          b = 58 + grain * 0.25;
        } else {
          const weave = ((x + y) % 4 === 0 ? 5 : -3) + grain * 0.45;
          r = 118 + weave;
          g = 28 + weave * 0.35;
          b = 42 + weave * 0.45;
        }
      } else {
        // Polished dark mahogany/walnut parquet deck planks with brass side inlay accent strip
        const sx = (x + xOff) % W;
        const col = Math.floor(sx / plankW);
        const lx = sx % plankW;
        const seam = ly <= 2 || lx <= 2;
        const brassInlay = Math.abs(x - 165) <= 4 || Math.abs(x - 1755) <= 4;
        const pVar = hash2(col, row, 1021) * 16;
        const cd = Math.abs(x - 960) / 960;
        const lamp = 1 - cd * cd * 0.32;
        if (seam) {
          r = 22;
          g = 16;
          b = 14;
        } else if (brassInlay) {
          r = 194 + grain * 0.35;
          g = 148 + grain * 0.3;
          b = 64 + grain * 0.2;
        } else {
          r = (92 + pVar + grain) * (0.82 + lamp * 0.28);
          g = (66 + pVar * 0.78 + grain * 0.75) * (0.8 + lamp * 0.26);
          b = (52 + pVar * 0.65 + grain * 0.65) * (0.82 + lamp * 0.26);
        }
      }
      const idx = (y * W + x) * 3;
      raw[idx] = Math.max(10, Math.min(238, Math.round(r)));
      raw[idx + 1] = Math.max(8, Math.min(212, Math.round(g)));
      raw[idx + 2] = Math.max(8, Math.min(188, Math.round(b)));
    }
  }
  return sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

/** Pack straight-on 1920x480 Labyrinth wall cropped cleanly at the baseboard (optional dark ceiling trim pad). */
async function packWall480(key: string, file: string, topFrac: number, heightFrac: number, padTopPx = 0) {
  const srcPath = join(GEN, file);
  const m = await sharp(srcPath).metadata();
  const cropped = await sharp(srcPath)
    .extract({
      left: 0,
      top: Math.round(m.height! * topFrac),
      width: m.width!,
      height: Math.round(m.height! * heightFrac),
    })
    .png()
    .toBuffer();
  const padded =
    padTopPx > 0
      ? await sharp(cropped)
          .extend({ top: padTopPx, bottom: 0, left: 0, right: 0, background: { r: 44, g: 28, b: 20, alpha: 1 } })
          .png()
          .toBuffer()
      : cropped;
  const buf = await sharp(padded).resize({ width: 1920, height: 480, fit: "fill", kernel: "lanczos3" }).png().toBuffer();
  return packOpaqueImage(key, buf);
}

/** Pack full-bleed 1440x810 (exact 16:9) Shell Hero / World Map painting (trims 4px painterly outer margin). */
async function packShellPlate(key: string, file: string, trimPx = 4) {
  const srcPath = join(GEN, file);
  const m = await sharp(srcPath).metadata();
  const buf = await sharp(srcPath)
    .extract({ left: trimPx, top: trimPx, width: m.width! - trimPx * 2, height: m.height! - trimPx * 2 })
    .resize({ width: 1440, height: 810, fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();
  return packOpaqueImage(key, buf);
}

/** Pack full-HD 1920x1080 New Year's Day Dawn Ending painting (trims 4px outer margin). */
async function packDawnPlate(key: string, file: string, trimPx = 4) {
  const srcPath = join(GEN, file);
  const m = await sharp(srcPath).metadata();
  const buf = await sharp(srcPath)
    .extract({ left: trimPx, top: trimPx, width: m.width! - trimPx * 2, height: m.height! - trimPx * 2 })
    .resize({ width: 1920, height: 1080, fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();
  return packOpaqueImage(key, buf);
}

// Animated Lucy sprites (8 canonical poses on #00FF00 green chroma, ref art/reference/lucy-turnaround.jpeg)
const LUCY_H = 265;
const lucySpecs: ExtractSpec[] = [
  { id: "lucy_idle_0", src: "lucy_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: LUCY_H, maxW: 420, pivot: "sole" },
  { id: "lucy_idle_1", src: "lucy_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: LUCY_H, maxW: 420, pivot: "sole" },
  { id: "lucy_giggle_0", src: "lucy_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "green", targetH: LUCY_H, maxW: 420, pivot: "sole" },
  { id: "lucy_wave", src: "lucy_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "green", targetH: LUCY_H, maxW: 420, pivot: "sole" },
  { id: "lucy_flee_0", src: "lucy_sheet.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: LUCY_H, maxW: 420, pivot: "sole" },
  { id: "lucy_flee_1", src: "lucy_sheet.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: LUCY_H, maxW: 420, pivot: "sole" },
  { id: "lucy_gasp", src: "lucy_sheet.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: LUCY_H, maxW: 420, pivot: "sole", keepSmall: true },
  { id: "lucy_boat_helm", src: "lucy_sheet.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: 230, maxW: 340, pivot: "sole" },
];

// 10 Text-Free Art Deco Stage Medallions (borderFlood: true protects interior palette!) + 6 1935 Shell/Map UI Ornaments
const MED_H = 148;
const shellUiSpecs: ExtractSpec[] = [
  { id: "med_bertie", src: "shell_medallions_a.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", borderFlood: true, targetH: MED_H, pivot: "center" },
  { id: "med_charlie", src: "shell_medallions_a.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", borderFlood: true, targetH: MED_H, pivot: "center" },
  { id: "med_desi", src: "shell_medallions_a.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", borderFlood: true, targetH: MED_H, pivot: "center" },
  { id: "med_harry", src: "shell_medallions_a.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", borderFlood: true, targetH: MED_H, pivot: "center" },
  { id: "med_ivy", src: "shell_medallions_a.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", borderFlood: true, targetH: MED_H, pivot: "center" },
  { id: "ui_map_pin_active", src: "shell_medallions_a.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: 112, pivot: "center" },
  { id: "ui_padlock", src: "shell_medallions_a.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: 108, pivot: "center" },
  { id: "ui_bubble_gold", src: "shell_medallions_a.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: 116, pivot: "center" },
  { id: "med_tippi", src: "shell_medallions_b.png", box: gridBox(4, 2, 0, 0), chroma: "green", borderFlood: true, targetH: MED_H, pivot: "center" },
  { id: "med_bessie", src: "shell_medallions_b.png", box: gridBox(4, 2, 1, 0), chroma: "green", borderFlood: true, targetH: MED_H, pivot: "center" },
  { id: "med_chase", src: "shell_medallions_b.png", box: gridBox(4, 2, 2, 0), chroma: "green", borderFlood: true, targetH: MED_H, pivot: "center" },
  { id: "med_kewpie", src: "shell_medallions_b.png", box: gridBox(4, 2, 3, 0), chroma: "green", borderFlood: true, targetH: MED_H, pivot: "center" },
  { id: "med_labyrinth", src: "shell_medallions_b.png", box: gridBox(4, 2, 0, 1), chroma: "green", borderFlood: true, targetH: MED_H, pivot: "center" },
  { id: "ui_map_wreck", src: "shell_medallions_b.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: 108, pivot: "center", keepSmall: true },
  { id: "ui_music_note", src: "shell_medallions_b.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: 104, pivot: "center", keepSmall: true },
  { id: "ui_playbill_crest", src: "shell_medallions_b.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: 112, maxW: 340, pivot: "center" },
];

// Stage 10 Labyrinth obstacles, solid-sclera tracking masks, opera glove, fishing boat, L2 corners & stern railing (maxW: 1280!)
const labyrinthPropSpecs: ExtractSpec[] = [
  { id: "lab_prop_pillar", src: "labyrinth_props_and_fg.png", box: gridBox(4, 2, 0, 0), chroma: "green", targetH: 248, pivot: "sole" },
  { id: "lab_prop_table", src: "labyrinth_props_and_fg.png", box: gridBox(4, 2, 1, 0), chroma: "green", targetH: 175, pivot: "sole" },
  { id: "lab_prop_booth", src: "labyrinth_props_and_fg.png", box: gridBox(4, 2, 2, 0), chroma: "green", targetH: 205, pivot: "sole" },
  { id: "lab_prop_pinrack", src: "labyrinth_props_and_fg.png", box: gridBox(4, 2, 3, 0), chroma: "green", targetH: 185, pivot: "sole" },
  { id: "lab_mask_comedy", src: "labyrinth_props_and_fg.png", box: gridBox(4, 2, 0, 1), chroma: "green", targetH: 148, pivot: "center" },
  { id: "lab_mask_tragedy", src: "labyrinth_props_and_fg.png", box: gridBox(4, 2, 1, 1), chroma: "green", targetH: 148, pivot: "center" },
  { id: "lab_prop_glove", src: "labyrinth_props_and_fg.png", box: gridBox(4, 2, 2, 1), chroma: "green", targetH: 105, pivot: "center" },
  { id: "lab_fishing_boat", src: "labyrinth_props_and_fg.png", box: gridBox(4, 2, 3, 1), chroma: "green", targetH: 175, maxW: 340, pivot: "center" },
  { id: "lab_fg_left", src: "labyrinth_fg_railing.png", box: [0.01, 0.02, 0.48, 0.56], chroma: "green", targetH: 265, maxW: 440, pivot: "bottomLeft" },
  { id: "lab_fg_right", src: "labyrinth_fg_railing.png", box: [0.52, 0.02, 0.99, 0.56], chroma: "green", targetH: 265, maxW: 440, pivot: "bottomRight" },
  { id: "dawn_railing", src: "labyrinth_fg_railing.png", box: [0.01, 0.62, 0.99, 0.98], chroma: "green", targetH: 220, maxW: 1280, pivot: "bottomLeft" },
];

atlases["shell-title-bg"] = await packShellPlate("shell-title-bg", "shell_title_bg.png");
atlases["shell-map-bg"] = await packShellPlate("shell-map-bg", "shell_map_bg.png");
atlases["lucy-actors"] = await packAtlas("lucy-actors", lucySpecs);
atlases["shell-ui"] = await packAtlas("shell-ui", shellUiSpecs);
imgCache.clear();

atlases["labyrinth-props"] = await packAtlas("labyrinth-props", labyrinthPropSpecs);
atlases["labyrinth-bg-mirror"] = await packWall480("labyrinth-bg-mirror", "labyrinth_bg_mirror.png", 0, 0.736);
atlases["labyrinth-bg-mask"] = await packWall480("labyrinth-bg-mask", "labyrinth_bg_mask.png", 0, 0.722);
atlases["labyrinth-bg-red"] = await packWall480("labyrinth-bg-red", "labyrinth_bg_red.png", 0, 0.686);
// +22px dark walnut top ceiling pad shifts "STERN DECK" plaque cleanly below the top Labyrinth room header plaque!
atlases["labyrinth-bg-collection"] = await packWall480("labyrinth-bg-collection", "labyrinth_bg_collection.png", 0, 0.724, 22);
atlases["labyrinth-bg-floor"] = await packOpaqueImage("labyrinth-bg-floor", await bakeLabyrinthFloor());
atlases["labyrinth-bg-dawn"] = await packDawnPlate("labyrinth-bg-dawn", "labyrinth_bg_dawn.png");
imgCache.clear();

// Shell-visible atlases ordered FIRST so Title, Medallions, Lucy & World Map decode in Wave 1 right after Start Gate!
const SHARED_KEYS = [
  "shell-title-bg",
  "shell-ui",
  "lucy-actors",
  "shell-map-bg",
  "hud-cards",
  "post-grain",
  "sonny-a",
  "sonny-b",
  "fx-shared",
] as const;
const STAGE_MAP: Record<string, readonly string[]> = {
  bertie: ["bertie", "level1-actors", "level1-props", "level1-bg-room-wall", "level1-bg-room-floor", "level1-bg-boss"],
  charlie: ["charlie", "level2-actors", "level2-props", "level2-bg-room-wall", "level2-bg-room-floor", "level2-bg-boss"],
  desi: ["desi", "level3-actors", "level3-props", "level3-bg-room-wall", "level3-bg-room-floor", "level3-bg-brick", "level3-bg-boss"],
  tippi: ["tippi", "patron-actors", "level4-props", "level4-bg-room-wall", "level4-bg-room-floor", "level4-bg-boss"],
  bessie: ["bessie", "patron-actors", "level5-actors", "level5-props", "level5-bg-room-wall", "level5-bg-room-floor", "level5-bg-boss"],
  chase: ["chase-actors", "chase-bg-road"],
  harry: ["harry", "level7-actors", "level7-props", "level7-bg-room-wall", "level7-bg-room-floor", "level7-bg-boss"],
  ivy: ["ivy", "level8-actors", "level8-props", "level8-bg-room-wall", "level8-bg-room-floor", "level8-bg-boss"],
  kewpie: ["kewpie", "kewpie-f2", "level9-actors", "level9-props", "level9-bg-room-wall", "level9-bg-room-floor", "level9-bg-boss"],
  labyrinth: [
    "labyrinth-props",
    "labyrinth-bg-mirror",
    "labyrinth-bg-mask",
    "labyrinth-bg-red",
    "labyrinth-bg-collection",
    "labyrinth-bg-floor",
    "labyrinth-bg-dawn",
  ],
};

// Budget & Mobile RAM report (hard per-atlas cap <= 2048x2048, per-stage disk < 5.2 MB, every 2-stage LRU pair RGBA < 128 MB!)
let grandBytes = 0;
for (const [k, a] of Object.entries(atlases)) {
  grandBytes += a.bytes;
  if (a.width > 2048 || a.height > 2048) {
    throw new Error(`Texture cap exceeded on ${k}: ${a.width}x${a.height}`);
  }
}
const stageIds = Object.keys(STAGE_MAP);
console.log("\nPER-STAGE ACTIVE PAYLOADS (Shared + Stage):");
for (const sid of stageIds) {
  const keys = new Set<string>([...SHARED_KEYS, ...STAGE_MAP[sid]]);
  let bytes = 0;
  let rgba = 0;
  for (const k of keys) {
    bytes += atlases[k].bytes;
    rgba += atlases[k].width * atlases[k].height * 4;
  }
  console.log(`  ${sid.padEnd(8)} -> ${(bytes / 1024 / 1024).toFixed(2)} MB disk | ${(rgba / 1024 / 1024).toFixed(1)} MB RGBA`);
  if (bytes > 5_200_000) throw new Error(`Per-stage disk budget exceeded on ${sid}: ${bytes} > 5.2 MB`);
}
let worstPairRgba = 0;
let worstPairName = "";
for (let i = 0; i < stageIds.length; i++) {
  for (let j = i + 1; j < stageIds.length; j++) {
    const keys = new Set<string>([...SHARED_KEYS, ...STAGE_MAP[stageIds[i]], ...STAGE_MAP[stageIds[j]]]);
    let rgba = 0;
    for (const k of keys) rgba += atlases[k].width * atlases[k].height * 4;
    if (rgba > worstPairRgba) {
      worstPairRgba = rgba;
      worstPairName = `${stageIds[i]}+${stageIds[j]}`;
    }
    if (rgba > 128 * 1024 * 1024) {
      throw new Error(`2-stage LRU RGBA budget exceeded on ${stageIds[i]}+${stageIds[j]}: ${(rgba / 1024 / 1024).toFixed(1)} MB > 128 MB`);
    }
  }
}
console.log(
  `\nALL ${stageIds.length} STAGES CDN TOTAL: ${(grandBytes / 1024 / 1024).toFixed(2)} MB across ${Object.keys(atlases).length} WebPs | WORST 2-STAGE LRU PAIR (${worstPairName}): ${(worstPairRgba / 1024 / 1024).toFixed(1)} MB / 128 MB RGBA`,
);

// Emit strongly-typed web/game/render/atlasData.ts
const filesObj: Record<string, string> = {};
const dimsObj: Record<string, { w: number; h: number }> = {};
const framesObj: Record<string, PackedFrameMap> = {};
for (const [k, a] of Object.entries(atlases)) {
  filesObj[k] = a.file;
  dimsObj[k] = { w: a.width, h: a.height };
  framesObj[k] = a.frames;
}

const tsOut = `/**
 * AUTO-GENERATED by web/scripts/pack-overhaul.ts — DO NOT HAND-EDIT.
 * Content-hashed 1930s hand-inked overhaul atlases, sole-line pivots, and deterministic clips drawn on twos.
 */
import type { StageId } from "../data/types";
import type { ClipDef, FrameRect } from "./anim";

export const OVERHAUL_BASE = "/game/overhaul/";

export const OVERHAUL_FILES = ${JSON.stringify(filesObj, null, 2)} as const;

export type OverhaulAtlasKey = keyof typeof OVERHAUL_FILES;

export const OVERHAUL_DIMS: Record<OverhaulAtlasKey, { w: number; h: number }> = ${JSON.stringify(dimsObj, null, 2)};

export const SHARED_OVERHAUL_KEYS: readonly OverhaulAtlasKey[] = ${JSON.stringify(SHARED_KEYS, null, 2)};

export const STAGE_OVERHAUL_KEYS: Partial<Record<StageId, readonly OverhaulAtlasKey[]>> = ${JSON.stringify(STAGE_MAP, null, 2)};

export const OVERHAUL_FRAMES: Record<OverhaulAtlasKey, Record<string, FrameRect>> = ${JSON.stringify(framesObj, null, 2)};

/** Named animation clips drawn on twos (hold=2 @ 60 Hz) with Cuphead-grade anticipation/strike/follow-through timing. */
export const CLIPS: Record<string, ClipDef> = {
  // --- SONNY (all views) ---
  sonny_idle_front: {
    id: "sonny_idle_front",
    atlas: "sonny-a",
    // Upright relaxed breathe/blink cycle (omits jarring squat sonny_idle_front_1)
    frames: ["sonny_idle_front_0", "sonny_idle_front_3", "sonny_idle_front_2", "sonny_idle_front_3"],
    hold: [22, 18, 14, 18],
    loop: true,
    allowMirror: false,
  },
  sonny_idle_side: {
    id: "sonny_idle_side",
    atlas: "sonny-b",
    // Subtle 2-pose upright side breathe (single-atlas sonny-b, matched silhouette)
    frames: ["sonny_idle_side_0", "sonny_idle_side_1"],
    hold: [18, 14],
    loop: true,
    allowMirror: true,
  },
  sonny_idle_back: {
    id: "sonny_idle_back",
    atlas: "sonny-b",
    frames: ["sonny_idle_back_0"],
    hold: 4,
    loop: true,
    allowMirror: false,
  },
  sonny_walk_front: {
    id: "sonny_walk_front",
    atlas: "sonny-a",
    // True straight-on frontal 4-pose 16f walk cycle matching sonny_idle_front_0
    frames: ["sonny_walk_front_0", "sonny_walk_front_1", "sonny_walk_front_2", "sonny_walk_front_3"],
    hold: 4,
    loop: true,
    allowMirror: false,
    events: { 0: "footstep", 8: "footstep" },
  },
  sonny_walk_back: {
    id: "sonny_walk_back",
    atlas: "sonny-a",
    // 4-pose 16f canonical pure rear-view cycle (omits 3/4 turnaround sonny_walk_back_3)
    frames: ["sonny_walk_back_0", "sonny_walk_back_1", "sonny_walk_back_2", "sonny_walk_back_1"],
    hold: 4,
    loop: true,
    allowMirror: false,
    events: { 0: "footstep", 8: "footstep" },
  },
  sonny_run_side: {
    id: "sonny_run_side",
    atlas: "sonny-a",
    // 8 cels x hold 2 = 16 native 60 Hz frames; cohesive forward-leaning stride with footsteps at ticks 2 & 10
    frames: ["sonny_run_0", "sonny_run_1", "sonny_run_2", "sonny_run_3", "sonny_run_4", "sonny_run_5", "sonny_run_6", "sonny_run_7"],
    hold: 2,
    loop: true,
    allowMirror: true,
    events: { 2: "footstep", 10: "footstep" },
  },
  sonny_run_start: {
    id: "sonny_run_start",
    atlas: "sonny-a",
    frames: ["sonny_run_start"],
    hold: 4,
    loop: false,
    allowMirror: true,
  },
  sonny_run_stop: {
    id: "sonny_run_stop",
    atlas: "sonny-a",
    frames: ["sonny_run_stop"],
    hold: 4,
    loop: false,
    allowMirror: true,
  },
  sonny_turn_side: {
    id: "sonny_turn_side",
    atlas: "sonny-a",
    frames: ["sonny_turn_side"],
    hold: 4,
    loop: false,
    allowMirror: true,
  },
  sonny_dodge_side: {
    id: "sonny_dodge_side",
    atlas: "sonny-b",
    // 18f exact monotonic arc (zero 30 Hz oscillation): anticipation -> lunge in -> peak burst -> lunge out -> brake
    frames: ["sonny_dash_0", "sonny_dash_2", "sonny_dash_1", "sonny_dash_2", "sonny_dash_3"],
    hold: [2, 3, 6, 3, 4],
    loop: false,
    allowMirror: true,
    events: { 2: "dust" },
  },
  sonny_light_side: {
    id: "sonny_light_side",
    atlas: "sonny-b",
    // 16f exact match to PLAYER_ROOM.lightFrames (lightActive = [4, 9])
    frames: ["sonny_punch_wind", "sonny_light_0", "sonny_light_1", "sonny_light_0", "sonny_idle_side_0"],
    hold: [4, 2, 4, 3, 3],
    loop: false,
    allowMirror: true,
    events: { 4: "hit" },
  },
  sonny_light_front: {
    id: "sonny_light_front",
    atlas: "sonny-b",
    frames: ["sonny_punch_wind", "sonny_punch_front", "sonny_light_1", "sonny_punch_wind"],
    hold: [4, 4, 4, 4],
    loop: false,
    allowMirror: false,
    events: { 4: "hit" },
  },
  sonny_light_back: {
    id: "sonny_light_back",
    atlas: "sonny-b",
    frames: ["sonny_idle_back_0", "sonny_punch_back", "sonny_idle_back_1"],
    hold: [4, 6, 6],
    loop: false,
    allowMirror: false,
    events: { 4: "hit" },
  },
  sonny_heavy_side: {
    id: "sonny_heavy_side",
    atlas: "sonny-b",
    // 32f exact match to PLAYER_ROOM.heavyFrames (heavyActive = [13, 19]) using all 5 canonical bowling poses!
    frames: ["sonny_heavy_0", "sonny_heavy_1", "sonny_heavy_2", "sonny_heavy_3", "sonny_heavy_4"],
    hold: [6, 7, 4, 7, 8],
    loop: false,
    allowMirror: true,
    events: { 13: "hit" },
  },
  sonny_heavy_front: {
    id: "sonny_heavy_front",
    atlas: "sonny-b",
    frames: ["sonny_heavy_0", "sonny_heavy_1", "sonny_heavy_front", "sonny_heavy_3", "sonny_heavy_4"],
    hold: [6, 7, 6, 6, 7],
    loop: false,
    allowMirror: false,
    events: { 13: "hit" },
  },
  sonny_towel_open: {
    id: "sonny_towel_open",
    atlas: "sonny-b",
    frames: ["sonny_towel_open", "sonny_towel_hold"],
    hold: [4, 4],
    loop: true,
    allowMirror: false,
  },
  sonny_towel_open_side: {
    id: "sonny_towel_open_side",
    atlas: "sonny-b",
    frames: ["sonny_towel_side", "sonny_towel_open"],
    hold: [4, 4],
    loop: true,
    allowMirror: true,
  },
  sonny_towel_hold: {
    id: "sonny_towel_hold",
    atlas: "sonny-b",
    frames: ["sonny_towel_hold", "sonny_towel_open"],
    hold: [6, 4],
    loop: true,
    allowMirror: false,
  },
  sonny_shoot_side: {
    id: "sonny_shoot_side",
    atlas: "sonny-b",
    // 12f exact match to throw duration with 0f instant muzzle-flash release matching boss.ts:356-405!
    frames: ["sonny_shoot_side", "sonny_light_1", "sonny_dash_3", "sonny_idle_side_0"],
    hold: [3, 3, 3, 3],
    loop: false,
    allowMirror: true,
    events: { 0: "muzzle" },
  },
  sonny_crouch_side: {
    id: "sonny_crouch_side",
    atlas: "sonny-b",
    frames: ["sonny_crouch_side"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  sonny_jump_rise: {
    id: "sonny_jump_rise",
    atlas: "sonny-b",
    frames: ["sonny_jump_rise", "sonny_jump_apex"],
    hold: [6, 6],
    loop: false,
    allowMirror: true,
  },
  sonny_jump_apex: {
    id: "sonny_jump_apex",
    atlas: "sonny-b",
    frames: ["sonny_jump_apex"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  sonny_jump_fall: {
    id: "sonny_jump_fall",
    atlas: "sonny-b",
    frames: ["sonny_jump_apex", "sonny_jump_rise"],
    hold: [4, 8],
    loop: false,
    allowMirror: true,
  },
  sonny_land: {
    id: "sonny_land",
    atlas: "sonny-b",
    frames: ["sonny_land", "sonny_dash_0", "sonny_idle_side_0"],
    hold: [2, 2, 2],
    loop: false,
    allowMirror: true,
    events: { 0: "dust" },
  },
  sonny_hurt_side: {
    id: "sonny_hurt_side",
    atlas: "sonny-b",
    frames: ["sonny_hurt_side", "sonny_hurt_front"],
    hold: [4, 4],
    loop: true,
    allowMirror: true,
  },
  sonny_hurt_front: {
    id: "sonny_hurt_front",
    atlas: "sonny-b",
    frames: ["sonny_hurt_front", "sonny_hurt_side"],
    hold: [4, 4],
    loop: true,
    allowMirror: false,
  },
  sonny_ko: {
    id: "sonny_ko",
    atlas: "sonny-b",
    frames: ["sonny_hurt_side", "sonny_ko"],
    hold: [4, 16],
    loop: false,
    allowMirror: true,
  },

  // --- BOSS BERTIE (cutouts 100% removed from play) ---
  bertie_idle: {
    id: "bertie_idle",
    atlas: "bertie",
    frames: ["bertie_idle_0", "bertie_idle_1", "bertie_idle_2", "bertie_idle_3", "bertie_idle_2", "bertie_idle_1"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  bertie_juggle_windup: {
    id: "bertie_juggle_windup",
    atlas: "bertie",
    // Holds peak coil smoothly across 30..44f telegraphs
    frames: ["bertie_windup_0", "bertie_windup_1", "bertie_windup_2", "bertie_windup_3", "bertie_windup_2", "bertie_windup_3"],
    hold: [6, 6, 6, 8, 6, 12],
    loop: false,
    allowMirror: true,
  },
  bertie_juggle_throw: {
    id: "bertie_juggle_throw",
    atlas: "bertie",
    // Synced to (b.pf - 1) % beat (18f or 26f): instant strike @ 0, snappy follow-through, re-coil!
    frames: ["bertie_throw_0", "bertie_throw_1", "bertie_windup_1", "bertie_windup_2", "bertie_windup_3"],
    hold: [4, 4, 4, 3, 3],
    loop: true,
    allowMirror: true,
    events: { 0: "hit" },
  },
  bertie_slide_windup: {
    id: "bertie_slide_windup",
    atlas: "bertie",
    frames: ["bertie_windup_0", "bertie_slide_0"],
    hold: [8, 30],
    loop: false,
    allowMirror: true,
  },
  bertie_slide_throw: {
    id: "bertie_slide_throw",
    atlas: "bertie",
    frames: ["bertie_slide_1", "bertie_throw_1", "bertie_slide_0"],
    hold: [6, 6, 6],
    loop: false,
    allowMirror: true,
    events: { 0: "dust" },
  },
  bertie_hurt: {
    id: "bertie_hurt",
    atlas: "bertie",
    frames: ["bertie_hurt"],
    hold: 4,
    loop: false,
    allowMirror: true,
  },
  bertie_steamed: {
    id: "bertie_steamed",
    atlas: "bertie",
    frames: ["bertie_steamed", "bertie_windup_0", "bertie_steamed"],
    hold: [4, 2, 4],
    loop: false,
    allowMirror: true,
    events: { 0: "steam" },
  },
  bertie_ko: {
    id: "bertie_ko",
    atlas: "bertie",
    frames: ["bertie_ko", "bertie_hurt"],
    hold: [10, 6],
    loop: true,
    allowMirror: true,
  },

  // --- LEVEL 1 ENEMIES & CROWD ---
  waitress_idle: {
    id: "waitress_idle",
    atlas: "level1-actors",
    frames: ["waitress_idle", "waitress_walk_front"],
    hold: [14, 6],
    loop: true,
    allowMirror: true,
  },
  waitress_walk_side: {
    id: "waitress_walk_side",
    atlas: "level1-actors",
    frames: ["waitress_walk_0", "waitress_walk_1", "waitress_walk_front", "waitress_walk_1"],
    hold: 3,
    loop: true,
    allowMirror: true,
  },
  waitress_walk_front: {
    id: "waitress_walk_front",
    atlas: "level1-actors",
    frames: ["waitress_walk_front", "waitress_idle", "waitress_walk_0", "waitress_idle"],
    hold: 3,
    loop: true,
    allowMirror: true,
  },
  waitress_windup: {
    id: "waitress_windup",
    atlas: "level1-actors",
    frames: ["waitress_windup"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  waitress_swing: {
    id: "waitress_swing",
    atlas: "level1-actors",
    frames: ["waitress_swing", "waitress_walk_0"],
    hold: [6, 6],
    loop: false,
    allowMirror: true,
  },
  waitress_throw_wind: {
    id: "waitress_throw_wind",
    atlas: "level1-actors",
    frames: ["waitress_throw_wind"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  waitress_hurt: {
    id: "waitress_hurt",
    atlas: "level1-actors",
    frames: ["waitress_hurt"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  crowd_dancer: {
    id: "crowd_dancer",
    atlas: "level1-actors",
    frames: ["dancer_0", "dancer_1"],
    hold: 16,
    loop: true,
    allowMirror: false,
  },

  // --- SHARED FX FRAME SETS (drawn on twos) ---
  fx_muzzle_0: { id: "fx_muzzle_0", atlas: "fx-shared", frames: ["fx_muzzle_0", "fx_hit_1"], hold: [2, 2], loop: false, allowMirror: true },
  fx_muzzle_1: { id: "fx_muzzle_1", atlas: "fx-shared", frames: ["fx_muzzle_1", "fx_muzzle_2"], hold: [2, 2], loop: false, allowMirror: true },
  fx_muzzle_2: { id: "fx_muzzle_2", atlas: "fx-shared", frames: ["fx_muzzle_2", "fx_muzzle_0"], hold: [2, 2], loop: false, allowMirror: true },
  fx_muzzle_3: { id: "fx_muzzle_3", atlas: "fx-shared", frames: ["fx_muzzle_3", "fx_hit_0"], hold: [2, 2], loop: false, allowMirror: true },
  fx_hit_spark: {
    id: "fx_hit_spark",
    atlas: "fx-shared",
    frames: ["fx_hit_0", "fx_hit_1", "fx_muzzle_0", "fx_hit_1", "fx_dust_puff"],
    hold: 2,
    loop: false,
    allowMirror: true,
  },
  fx_dust_dash: {
    id: "fx_dust_dash",
    atlas: "fx-shared",
    frames: ["fx_dust_ring", "fx_dust_ring", "fx_dust_puff", "fx_dust_puff", "fx_death_2", "fx_death_2"],
    hold: 2,
    loop: false,
    allowMirror: true,
  },
  fx_dust_step: {
    id: "fx_dust_step",
    atlas: "fx-shared",
    frames: ["fx_dust_puff", "fx_dust_puff", "fx_death_2"],
    hold: 2,
    loop: false,
    allowMirror: true,
  },
  fx_death_burst: {
    id: "fx_death_burst",
    atlas: "fx-shared",
    frames: ["fx_death_0", "fx_death_0", "fx_death_1", "fx_death_1", "fx_death_2", "fx_death_2", "fx_dust_puff", "fx_death_2"],
    hold: 2,
    loop: false,
    allowMirror: true,
  },
  fx_parry_burst: {
    id: "fx_parry_burst",
    atlas: "fx-shared",
    frames: ["fx_parry_0", "fx_parry_1", "fx_parry_1", "fx_parry_2", "fx_parry_2", "fx_parry_3"],
    hold: 2,
    loop: false,
    allowMirror: true,
  },
  fx_steam_burst: {
    id: "fx_steam_burst",
    atlas: "fx-shared",
    frames: ["fx_steam", "fx_dust_puff", "fx_steam", "fx_death_2"],
    hold: 3,
    loop: false,
    allowMirror: true,
  },

  // --- BOSS CHARLIE & LEVEL 2 CAST ---
  charlie_idle: {
    id: "charlie_idle",
    atlas: "charlie",
    frames: ["charlie_idle_0", "charlie_idle_1", "charlie_idle_2", "charlie_idle_3", "charlie_idle_2", "charlie_idle_1"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  charlie_juggle_windup: {
    id: "charlie_juggle_windup",
    atlas: "charlie",
    frames: ["charlie_windup_0", "charlie_windup_1", "charlie_windup_0", "charlie_windup_1"],
    hold: [8, 10, 8, 18],
    loop: false,
    allowMirror: true,
  },
  charlie_juggle_throw: {
    id: "charlie_juggle_throw",
    atlas: "charlie",
    frames: ["charlie_throw", "charlie_windup_0", "charlie_windup_1"],
    hold: [6, 6, 7],
    loop: true,
    allowMirror: true,
    events: { 0: "hit" },
  },
  charlie_charge_windup: {
    id: "charlie_charge_windup",
    atlas: "charlie",
    frames: ["charlie_charge_wind_0", "charlie_charge_wind_1", "charlie_charge_wind_0", "charlie_charge_wind_1"],
    hold: [8, 8, 8, 20],
    loop: false,
    allowMirror: true,
  },
  charlie_charge_run: {
    id: "charlie_charge_run",
    atlas: "charlie",
    frames: ["charlie_charge_0", "charlie_charge_1"],
    hold: 3,
    loop: true,
    allowMirror: true,
  },
  charlie_wave_roar: {
    id: "charlie_wave_roar",
    atlas: "charlie",
    frames: ["charlie_foam_roar", "charlie_charge_wind_1", "charlie_foam_roar", "charlie_charge_wind_0"],
    hold: [6, 6, 6, 6],
    loop: true,
    allowMirror: true,
  },
  charlie_hurt: {
    id: "charlie_hurt",
    atlas: "charlie",
    frames: ["charlie_hurt"],
    hold: 4,
    loop: false,
    allowMirror: true,
  },
  charlie_enrage: {
    id: "charlie_enrage",
    atlas: "charlie",
    frames: ["charlie_enrage", "charlie_charge_wind_1", "charlie_enrage"],
    hold: [4, 2, 4],
    loop: false,
    allowMirror: true,
    events: { 0: "steam" },
  },
  charlie_ko: {
    id: "charlie_ko",
    atlas: "charlie",
    frames: ["charlie_ko", "charlie_hurt"],
    hold: [10, 6],
    loop: true,
    allowMirror: true,
  },
  rat_idle: { id: "rat_idle", atlas: "level2-actors", frames: ["rat_idle", "rat_walk_front"], hold: [14, 6], loop: true, allowMirror: true },
  rat_walk_side: { id: "rat_walk_side", atlas: "level2-actors", frames: ["rat_walk_0", "rat_walk_1", "rat_walk_front", "rat_walk_1"], hold: 3, loop: true, allowMirror: true },
  rat_walk_front: { id: "rat_walk_front", atlas: "level2-actors", frames: ["rat_walk_front", "rat_idle", "rat_walk_0", "rat_idle"], hold: 3, loop: true, allowMirror: true },
  rat_windup: { id: "rat_windup", atlas: "level2-actors", frames: ["rat_windup"], hold: 4, loop: true, allowMirror: true },
  rat_swing: { id: "rat_swing", atlas: "level2-actors", frames: ["rat_swing", "rat_walk_0"], hold: [6, 6], loop: false, allowMirror: true },
  rat_throw_wind: { id: "rat_throw_wind", atlas: "level2-actors", frames: ["rat_throw_wind"], hold: 4, loop: true, allowMirror: true },
  rat_hurt: { id: "rat_hurt", atlas: "level2-actors", frames: ["rat_hurt"], hold: 4, loop: true, allowMirror: true },

  // --- BOSS DESI & LEVEL 3 CAST (ALL Desi clips enforce allowMirror: false for forward "DDD." monogram!) ---
  desi_idle: {
    id: "desi_idle",
    atlas: "desi",
    frames: ["desi_idle_0", "desi_idle_1", "desi_idle_2", "desi_idle_1"],
    hold: 5,
    loop: true,
    allowMirror: false,
  },
  desi_card_right: {
    id: "desi_card_right",
    atlas: "desi",
    frames: ["desi_card_right"],
    hold: 8,
    loop: true,
    allowMirror: false,
  },
  desi_rain_windup: {
    id: "desi_rain_windup",
    atlas: "desi",
    frames: ["desi_rain_wind", "desi_cornice_wind", "desi_rain_wind"],
    hold: [10, 12, 24],
    loop: false,
    allowMirror: false,
  },
  desi_rain_throw: {
    id: "desi_rain_throw",
    atlas: "desi",
    frames: ["desi_vase_throw", "desi_cornice_throw", "desi_idle_2"],
    hold: [6, 8, 12],
    loop: false,
    allowMirror: false,
  },
  desi_wave_windup: {
    id: "desi_wave_windup",
    atlas: "desi",
    frames: ["desi_idle_1", "desi_crow_inhale"],
    hold: [8, 32],
    loop: false,
    allowMirror: false,
  },
  desi_wave_roar: {
    id: "desi_wave_roar",
    atlas: "desi",
    frames: ["desi_crow_roar", "desi_crow_inhale", "desi_crow_roar", "desi_idle_2"],
    hold: [6, 6, 6, 6],
    loop: true,
    allowMirror: false,
  },
  desi_swoop_windup: {
    id: "desi_swoop_windup",
    atlas: "desi",
    frames: ["desi_idle_1", "desi_swoop_wind"],
    hold: [8, 34],
    loop: false,
    allowMirror: false,
  },
  desi_swoop_fly: {
    id: "desi_swoop_fly",
    atlas: "desi",
    frames: ["desi_swoop_0", "desi_swoop_1"],
    hold: 4,
    loop: true,
    allowMirror: false,
  },
  desi_cornice_wind: {
    id: "desi_cornice_wind",
    atlas: "desi",
    frames: ["desi_cornice_wind"],
    hold: 6,
    loop: true,
    allowMirror: false,
  },
  desi_cornice_throw: {
    id: "desi_cornice_throw",
    atlas: "desi",
    frames: ["desi_cornice_throw", "desi_vase_throw"],
    hold: [6, 6],
    loop: false,
    allowMirror: false,
  },
  desi_hurt: { id: "desi_hurt", atlas: "desi", frames: ["desi_hurt"], hold: 4, loop: false, allowMirror: false },
  desi_enrage: {
    id: "desi_enrage",
    atlas: "desi",
    frames: ["desi_enrage", "desi_rain_wind", "desi_enrage"],
    hold: [4, 2, 4],
    loop: false,
    allowMirror: false,
    events: { 0: "steam" },
  },
  desi_ko: { id: "desi_ko", atlas: "desi", frames: ["desi_ko", "desi_hurt"], hold: [10, 6], loop: true, allowMirror: false },
  raccoon_idle: { id: "raccoon_idle", atlas: "level3-actors", frames: ["raccoon_idle", "raccoon_walk_front"], hold: [14, 6], loop: true, allowMirror: true },
  raccoon_walk_side: { id: "raccoon_walk_side", atlas: "level3-actors", frames: ["raccoon_walk_0", "raccoon_walk_1", "raccoon_walk_front", "raccoon_walk_1"], hold: 3, loop: true, allowMirror: true },
  raccoon_walk_front: { id: "raccoon_walk_front", atlas: "level3-actors", frames: ["raccoon_walk_front", "raccoon_idle", "raccoon_walk_0", "raccoon_idle"], hold: 3, loop: true, allowMirror: true },
  raccoon_windup: { id: "raccoon_windup", atlas: "level3-actors", frames: ["raccoon_windup"], hold: 4, loop: true, allowMirror: true },
  raccoon_swing: { id: "raccoon_swing", atlas: "level3-actors", frames: ["raccoon_swing", "raccoon_walk_0"], hold: [6, 6], loop: false, allowMirror: true },
  raccoon_throw_wind: { id: "raccoon_throw_wind", atlas: "level3-actors", frames: ["raccoon_throw_wind"], hold: 4, loop: true, allowMirror: true },
  raccoon_hurt: { id: "raccoon_hurt", atlas: "level3-actors", frames: ["raccoon_hurt"], hold: 4, loop: true, allowMirror: true },
  cat_idle: { id: "cat_idle", atlas: "level3-actors", frames: ["cat_idle"], hold: 8, loop: true, allowMirror: true },
  cat_walk: { id: "cat_walk", atlas: "level3-actors", frames: ["cat_walk", "cat_idle"], hold: 4, loop: true, allowMirror: true },
  cat_swing: { id: "cat_swing", atlas: "level3-actors", frames: ["cat_swing", "cat_walk"], hold: [6, 6], loop: false, allowMirror: true },
  cat_hurt: { id: "cat_hurt", atlas: "level3-actors", frames: ["cat_hurt"], hold: 4, loop: true, allowMirror: true },
  pigeon_idle: { id: "pigeon_idle", atlas: "level3-actors", frames: ["pigeon_idle"], hold: 8, loop: true, allowMirror: true },
  pigeon_walk: { id: "pigeon_walk", atlas: "level3-actors", frames: ["pigeon_walk", "pigeon_idle"], hold: 4, loop: true, allowMirror: true },
  pigeon_swing: { id: "pigeon_swing", atlas: "level3-actors", frames: ["pigeon_swing", "pigeon_walk"], hold: [6, 6], loop: false, allowMirror: true },
  pigeon_hurt: { id: "pigeon_hurt", atlas: "level3-actors", frames: ["pigeon_hurt"], hold: 4, loop: true, allowMirror: true },

  // --- BOSS TIPPI & SHARED CLUB PATRONS (LEVELS 4 & 5) ---
  tippi_idle: {
    id: "tippi_idle",
    atlas: "tippi",
    frames: ["tippi_idle_0", "tippi_idle_1", "tippi_idle_2", "tippi_idle_3", "tippi_idle_2", "tippi_idle_1"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  tippi_fan_windup: {
    id: "tippi_fan_windup",
    atlas: "tippi",
    frames: ["tippi_flourish_wind", "tippi_fan_wind"],
    hold: [10, 32],
    loop: false,
    allowMirror: true,
  },
  tippi_juggle_windup: {
    id: "tippi_juggle_windup",
    atlas: "tippi",
    frames: ["tippi_juggle_wind", "tippi_flourish_wind", "tippi_juggle_wind"],
    hold: [10, 10, 22],
    loop: false,
    allowMirror: true,
  },
  tippi_throw: {
    id: "tippi_throw",
    atlas: "tippi",
    frames: ["tippi_kick", "tippi_follow", "tippi_flourish_wind"],
    hold: [6, 6, 6],
    loop: true,
    allowMirror: true,
    events: { 0: "hit" },
  },
  tippi_swoop_windup: {
    id: "tippi_swoop_windup",
    atlas: "tippi",
    frames: ["tippi_flourish_wind", "tippi_swoop_wind"],
    hold: [10, 32],
    loop: false,
    allowMirror: true,
  },
  tippi_swoop_fly: {
    id: "tippi_swoop_fly",
    atlas: "tippi",
    frames: ["tippi_swoop_0", "tippi_swoop_1"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  tippi_hurt: { id: "tippi_hurt", atlas: "tippi", frames: ["tippi_hurt"], hold: 4, loop: false, allowMirror: true },
  tippi_enrage: {
    id: "tippi_enrage",
    atlas: "tippi",
    frames: ["tippi_enrage", "tippi_swoop_wind", "tippi_enrage"],
    hold: [4, 2, 4],
    loop: false,
    allowMirror: true,
    events: { 0: "steam" },
  },
  tippi_ko: { id: "tippi_ko", atlas: "tippi", frames: ["tippi_ko", "tippi_hurt"], hold: [10, 6], loop: true, allowMirror: true },
  patron_enemy_idle: { id: "patron_enemy_idle", atlas: "patron-actors", frames: ["patron_enemy_idle", "patron_enemy_walk_front"], hold: [16, 6], loop: true, allowMirror: true },
  patron_enemy_walk_side: { id: "patron_enemy_walk_side", atlas: "patron-actors", frames: ["patron_enemy_walk_0", "patron_enemy_walk_1", "patron_enemy_walk_front", "patron_enemy_walk_1"], hold: 3, loop: true, allowMirror: true },
  patron_enemy_walk_front: { id: "patron_enemy_walk_front", atlas: "patron-actors", frames: ["patron_enemy_walk_front", "patron_enemy_idle", "patron_enemy_walk_0", "patron_enemy_idle"], hold: 3, loop: true, allowMirror: true },
  patron_enemy_windup: { id: "patron_enemy_windup", atlas: "patron-actors", frames: ["patron_enemy_windup"], hold: 4, loop: true, allowMirror: true },
  patron_enemy_swing: { id: "patron_enemy_swing", atlas: "patron-actors", frames: ["patron_enemy_swing", "patron_enemy_walk_0"], hold: [6, 6], loop: false, allowMirror: true },
  patron_enemy_throw_wind: { id: "patron_enemy_throw_wind", atlas: "patron-actors", frames: ["patron_enemy_throw_wind"], hold: 4, loop: true, allowMirror: true },
  patron_enemy_hurt: { id: "patron_enemy_hurt", atlas: "patron-actors", frames: ["patron_enemy_hurt"], hold: 4, loop: true, allowMirror: true },

  // --- BOSS BESSIE & LEVEL 5 CAST (bessie_booth strictly allowMirror: false!) ---
  bessie_booth: {
    id: "bessie_booth",
    atlas: "bessie",
    frames: ["bessie_booth"],
    hold: 8,
    loop: true,
    allowMirror: false,
  },
  bessie_idle: {
    id: "bessie_idle",
    atlas: "bessie",
    frames: ["bessie_idle_0", "bessie_idle_1", "bessie_idle_2", "bessie_idle_3", "bessie_idle_2", "bessie_idle_1"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  bessie_wave_windup: {
    id: "bessie_wave_windup",
    atlas: "bessie",
    frames: ["bessie_scratch_wind", "bessie_record_wind", "bessie_scratch_wind", "bessie_record_wind"],
    hold: [8, 8, 8, 16],
    loop: false,
    allowMirror: true,
  },
  bessie_record_throw: {
    id: "bessie_record_throw",
    atlas: "bessie",
    frames: ["bessie_record_throw", "bessie_fan_follow", "bessie_scratch_wind", "bessie_record_wind"],
    hold: [6, 6, 6, 6],
    loop: true,
    allowMirror: true,
    events: { 0: "hit" },
  },
  bessie_slide_windup: {
    id: "bessie_slide_windup",
    atlas: "bessie",
    frames: ["bessie_scratch_wind", "bessie_bass_wind"],
    hold: [8, 30],
    loop: false,
    allowMirror: true,
  },
  bessie_slide_slam: {
    id: "bessie_slide_slam",
    atlas: "bessie",
    frames: ["bessie_bass_slam", "bessie_fan_follow", "bessie_scratch_wind"],
    hold: [6, 6, 6],
    loop: false,
    allowMirror: true,
    events: { 0: "dust" },
  },
  bessie_fan_windup: {
    id: "bessie_fan_windup",
    atlas: "bessie",
    frames: ["bessie_fan_wind", "bessie_record_wind"],
    hold: [10, 30],
    loop: false,
    allowMirror: true,
  },
  bessie_hurt: { id: "bessie_hurt", atlas: "bessie", frames: ["bessie_hurt"], hold: 4, loop: false, allowMirror: true },
  bessie_enrage: {
    id: "bessie_enrage",
    atlas: "bessie",
    frames: ["bessie_enrage", "bessie_scratch_wind", "bessie_enrage"],
    hold: [4, 2, 4],
    loop: false,
    allowMirror: true,
    events: { 0: "steam" },
  },
  bessie_ko: { id: "bessie_ko", atlas: "bessie", frames: ["bessie_ko", "bessie_hurt"], hold: [10, 6], loop: true, allowMirror: true },
  bouncer_idle: { id: "bouncer_idle", atlas: "level5-actors", frames: ["bouncer_idle", "bouncer_guard"], hold: [14, 10], loop: true, allowMirror: true },
  bouncer_walk_side: { id: "bouncer_walk_side", atlas: "level5-actors", frames: ["bouncer_walk_0", "bouncer_walk_1", "bouncer_walk_front", "bouncer_walk_1"], hold: 4, loop: true, allowMirror: true },
  bouncer_walk_front: { id: "bouncer_walk_front", atlas: "level5-actors", frames: ["bouncer_walk_front", "bouncer_idle", "bouncer_walk_0", "bouncer_idle"], hold: 4, loop: true, allowMirror: true },
  bouncer_windup: { id: "bouncer_windup", atlas: "level5-actors", frames: ["bouncer_windup"], hold: 4, loop: true, allowMirror: true },
  bouncer_swing: { id: "bouncer_swing", atlas: "level5-actors", frames: ["bouncer_swing", "bouncer_guard"], hold: [8, 6], loop: false, allowMirror: true },
  bouncer_hurt: { id: "bouncer_hurt", atlas: "level5-actors", frames: ["bouncer_hurt"], hold: 4, loop: true, allowMirror: true },
  bessie_crowd_dancer: { id: "bessie_crowd_dancer", atlas: "level5-actors", frames: ["bessie_dancer_0", "bessie_dancer_1"], hold: 14, loop: true, allowMirror: false },

  // --- STAGE 6: THE MIDNIGHT CHASE (text-bearing TAXI & HARRY'S strictly allowMirror: false!) ---
  chase_taxi_drive: { id: "chase_taxi_drive", atlas: "chase-actors", frames: ["chase_taxi_0"], hold: 4, loop: true, allowMirror: false },
  chase_taxi_ram: { id: "chase_taxi_ram", atlas: "chase-actors", frames: ["chase_taxi_ram", "chase_taxi_0"], hold: [4, 2], loop: true, allowMirror: false },
  chase_limo: { id: "chase_limo", atlas: "chase-actors", frames: ["chase_limo_0"], hold: 4, loop: true, allowMirror: false },
  chase_tow_truck: { id: "chase_tow_truck", atlas: "chase-actors", frames: ["chase_tow_truck"], hold: 4, loop: true, allowMirror: false },

  // --- BOSS HARRY & LEVEL 7 CAST (CRITICAL TEXT GUARD: ALL harry_* carry forward "HARRY" -> allowMirror: false!) ---
  harry_idle: {
    id: "harry_idle",
    atlas: "harry",
    frames: ["harry_idle_0", "harry_idle_1", "harry_idle_2", "harry_idle_3", "harry_idle_2", "harry_idle_1"],
    hold: 4,
    loop: true,
    allowMirror: false,
  },
  harry_card_right: {
    id: "harry_card_right",
    atlas: "harry",
    frames: ["harry_card_right"],
    hold: 10,
    loop: true,
    allowMirror: false,
  },
  harry_juggle_windup: {
    id: "harry_juggle_windup",
    atlas: "harry",
    frames: ["harry_juggle_wind_0", "harry_juggle_wind_1", "harry_juggle_wind_0", "harry_juggle_wind_1"],
    hold: [8, 10, 8, 18],
    loop: false,
    allowMirror: false,
  },
  harry_juggle_throw: {
    id: "harry_juggle_throw",
    atlas: "harry",
    // Duration = 12f exact match to post-volley idle guard (localTick >= 12) & hook wrench-release window!
    frames: ["harry_throw", "harry_juggle_wind_0", "harry_idle_2"],
    hold: [5, 4, 3],
    loop: false,
    allowMirror: false,
    events: { 0: "hit" },
  },
  harry_hook_windup: {
    id: "harry_hook_windup",
    atlas: "harry",
    frames: ["harry_hook_wind", "harry_hook_pull", "harry_hook_wind"],
    hold: [14, 10, 18],
    loop: false,
    allowMirror: false,
  },
  harry_hook_pull: {
    id: "harry_hook_pull",
    atlas: "harry",
    frames: ["harry_hook_pull", "harry_hook_wind"],
    hold: [8, 6],
    loop: true,
    allowMirror: false,
  },
  harry_charge_windup: {
    id: "harry_charge_windup",
    atlas: "harry",
    frames: ["harry_charge_wind", "harry_idle_1", "harry_charge_wind"],
    hold: [12, 8, 24],
    loop: false,
    allowMirror: false,
  },
  harry_charge_run: {
    id: "harry_charge_run",
    atlas: "harry",
    frames: ["harry_charge_0", "harry_charge_1"],
    hold: 3,
    loop: true,
    allowMirror: false,
  },
  harry_hurt: { id: "harry_hurt", atlas: "harry", frames: ["harry_hurt"], hold: 4, loop: false, allowMirror: false },
  harry_enrage: {
    id: "harry_enrage",
    atlas: "harry",
    frames: ["harry_enrage", "harry_idle_2", "harry_enrage"],
    hold: [4, 2, 4],
    loop: false,
    allowMirror: false,
    events: { 0: "steam" },
  },
  harry_ko: { id: "harry_ko", atlas: "harry", frames: ["harry_ko", "harry_hurt"], hold: [10, 6], loop: true, allowMirror: false },
  mechanic_idle: { id: "mechanic_idle", atlas: "level7-actors", frames: ["mechanic_idle", "mechanic_walk_front"], hold: [14, 6], loop: true, allowMirror: true },
  mechanic_walk_side: { id: "mechanic_walk_side", atlas: "level7-actors", frames: ["mechanic_walk_0", "mechanic_walk_1", "mechanic_walk_front", "mechanic_walk_1"], hold: 3, loop: true, allowMirror: true },
  mechanic_walk_front: { id: "mechanic_walk_front", atlas: "level7-actors", frames: ["mechanic_walk_front", "mechanic_idle", "mechanic_walk_0", "mechanic_idle"], hold: 3, loop: true, allowMirror: true },
  mechanic_windup: { id: "mechanic_windup", atlas: "level7-actors", frames: ["mechanic_windup"], hold: 4, loop: true, allowMirror: true },
  mechanic_swing: { id: "mechanic_swing", atlas: "level7-actors", frames: ["mechanic_swing", "mechanic_walk_0"], hold: [6, 6], loop: false, allowMirror: true },
  mechanic_throw_wind: { id: "mechanic_throw_wind", atlas: "level7-actors", frames: ["mechanic_throw_wind"], hold: 4, loop: true, allowMirror: true },
  mechanic_hurt: { id: "mechanic_hurt", atlas: "level7-actors", frames: ["mechanic_hurt"], hold: 4, loop: true, allowMirror: true },
  // 24f period = 2.5 Hz (< 3 Hz accessibility cap; forced to static frame 0 when reducedFlashing ON!)
  prop_wire_spark: { id: "prop_wire_spark", atlas: "level7-props", frames: ["prop_spark_wire_0", "prop_spark_wire_1"], hold: 12, loop: true, allowMirror: false },

  // --- BOSS IVY & LEVEL 8 CAST (zero text on Ivy; prop_container "IMPORTS" enforced un-mirrored in level8Layer.ts!) ---
  ivy_idle: {
    id: "ivy_idle",
    atlas: "ivy",
    frames: ["ivy_idle_0", "ivy_idle_1", "ivy_idle_2", "ivy_idle_1"],
    hold: [10, 6, 8, 6],
    loop: true,
    allowMirror: true,
  },
  ivy_rain_windup: {
    id: "ivy_rain_windup",
    atlas: "ivy",
    frames: ["ivy_idle_2", "ivy_rain_wind"],
    hold: [10, 36],
    loop: false,
    allowMirror: true,
  },
  ivy_fan_windup: {
    id: "ivy_fan_windup",
    atlas: "ivy",
    frames: ["ivy_fan_wind", "ivy_idle_2", "ivy_fan_wind"],
    hold: [12, 8, 22],
    loop: false,
    allowMirror: true,
  },
  ivy_swoop_windup: {
    id: "ivy_swoop_windup",
    atlas: "ivy",
    frames: ["ivy_swoop_wind", "ivy_rain_wind", "ivy_swoop_wind"],
    hold: [12, 8, 24],
    loop: false,
    allowMirror: true,
  },
  ivy_cast: {
    id: "ivy_cast",
    atlas: "ivy",
    frames: ["ivy_cast", "ivy_cast_follow", "ivy_idle_2"],
    hold: [6, 6, 6],
    loop: false,
    allowMirror: true,
    events: { 0: "hit" },
  },
  ivy_swoop_fly: {
    id: "ivy_swoop_fly",
    atlas: "ivy",
    frames: ["ivy_swoop_0", "ivy_swoop_1"],
    hold: 4,
    loop: true,
    allowMirror: true,
  },
  ivy_tower_wind: {
    id: "ivy_tower_wind",
    atlas: "ivy",
    frames: ["ivy_tower_lob"],
    hold: 6,
    loop: true,
    allowMirror: true,
  },
  ivy_hurt: { id: "ivy_hurt", atlas: "ivy", frames: ["ivy_hurt"], hold: 4, loop: false, allowMirror: true },
  ivy_enrage: {
    id: "ivy_enrage",
    atlas: "ivy",
    frames: ["ivy_enrage", "ivy_rain_wind", "ivy_enrage"],
    hold: [4, 2, 4],
    loop: false,
    allowMirror: true,
    events: { 0: "steam" },
  },
  ivy_ko: { id: "ivy_ko", atlas: "ivy", frames: ["ivy_ko", "ivy_hurt"], hold: [10, 6], loop: true, allowMirror: true },
  docker_idle: { id: "docker_idle", atlas: "level8-actors", frames: ["docker_idle", "docker_walk_front"], hold: [14, 6], loop: true, allowMirror: true },
  docker_walk_side: { id: "docker_walk_side", atlas: "level8-actors", frames: ["docker_walk_0", "docker_walk_1", "docker_walk_front", "docker_walk_1"], hold: 4, loop: true, allowMirror: true },
  docker_walk_front: { id: "docker_walk_front", atlas: "level8-actors", frames: ["docker_walk_front", "docker_idle", "docker_walk_0", "docker_idle"], hold: 4, loop: true, allowMirror: true },
  docker_windup: { id: "docker_windup", atlas: "level8-actors", frames: ["docker_windup"], hold: 4, loop: true, allowMirror: true },
  docker_swing: { id: "docker_swing", atlas: "level8-actors", frames: ["docker_swing", "docker_walk_0"], hold: [8, 6], loop: false, allowMirror: true },
  docker_throw_wind: { id: "docker_throw_wind", atlas: "level8-actors", frames: ["docker_throw_wind"], hold: 4, loop: true, allowMirror: true },
  docker_hurt: { id: "docker_hurt", atlas: "level8-actors", frames: ["docker_hurt"], hold: 4, loop: true, allowMirror: true },
  docker2_idle: { id: "docker2_idle", atlas: "level8-actors", frames: ["docker2_idle"], hold: 12, loop: true, allowMirror: true },
  docker2_walk: { id: "docker2_walk", atlas: "level8-actors", frames: ["docker2_walk", "docker2_idle"], hold: 5, loop: true, allowMirror: true },
  docker2_swing: { id: "docker2_swing", atlas: "level8-actors", frames: ["docker2_swing", "docker2_idle"], hold: [8, 6], loop: false, allowMirror: true },
  docker2_hurt: { id: "docker2_hurt", atlas: "level8-actors", frames: ["docker2_hurt"], hold: 4, loop: true, allowMirror: true },

  // --- BOSS KEWPIE (FORM 1 TUXEDO + 75f NON-LOOPING TRANSFORM + FORM 2 "KEWPIE" SHIRT) & LEVEL 9 CAST ---
  kewpie_f1_idle: {
    id: "kewpie_f1_idle",
    atlas: "kewpie",
    frames: ["kewpie_f1_idle_0", "kewpie_f1_idle_1"],
    hold: [10, 8],
    loop: true,
    allowMirror: true,
  },
  kewpie_f1_juggle_windup: {
    id: "kewpie_f1_juggle_windup",
    atlas: "kewpie",
    frames: ["kewpie_f1_idle_1", "kewpie_f1_juggle_wind"],
    hold: [10, 32],
    loop: false,
    allowMirror: true,
  },
  kewpie_f1_throw: {
    id: "kewpie_f1_throw",
    atlas: "kewpie",
    frames: ["kewpie_f1_throw", "kewpie_f1_juggle_wind", "kewpie_f1_idle_0"],
    hold: [6, 5, 5],
    loop: false,
    allowMirror: true,
    events: { 0: "hit" },
  },
  kewpie_f1_slide_windup: {
    id: "kewpie_f1_slide_windup",
    atlas: "kewpie",
    frames: ["kewpie_f1_slide_wind"],
    hold: 38,
    loop: false,
    allowMirror: true,
  },
  kewpie_f1_slide_release: {
    id: "kewpie_f1_slide_release",
    atlas: "kewpie",
    frames: ["kewpie_f1_slide_release", "kewpie_f1_slide_wind"],
    hold: [14, 16],
    loop: false,
    allowMirror: true,
    events: { 0: "dust" },
  },
  kewpie_f1_fan_windup: {
    id: "kewpie_f1_fan_windup",
    atlas: "kewpie",
    frames: ["kewpie_f1_fan_wind"],
    hold: 40,
    loop: false,
    allowMirror: true,
  },
  kewpie_f1_hurt: { id: "kewpie_f1_hurt", atlas: "kewpie", frames: ["kewpie_f1_hurt"], hold: 4, loop: false, allowMirror: true },
  // Exact 75f non-looping transformation (TRANSFORM_FRAMES = 75); frame 2 reveals "KEWPIE" -> allowMirror: false!
  kewpie_transform: {
    id: "kewpie_transform",
    atlas: "kewpie",
    frames: ["kewpie_transform_0", "kewpie_transform_1"],
    hold: [34, 41],
    loop: false,
    allowMirror: false,
    events: { 0: "steam" },
  },
  // CRITICAL TEXT GUARD: ALL kewpie_f2_* carry forward "KEWPIE" shirt lettering -> allowMirror: false!
  kewpie_f2_idle: {
    id: "kewpie_f2_idle",
    atlas: "kewpie-f2",
    frames: ["kewpie_f2_idle_0", "kewpie_f2_idle_1"],
    hold: [8, 8],
    loop: true,
    allowMirror: false,
  },
  kewpie_f2_juggle_windup: {
    id: "kewpie_f2_juggle_windup",
    atlas: "kewpie-f2",
    frames: ["kewpie_f2_idle_1", "kewpie_f2_juggle_wind"],
    hold: [8, 28],
    loop: false,
    allowMirror: false,
  },
  kewpie_f2_throw: {
    id: "kewpie_f2_throw",
    atlas: "kewpie-f2",
    frames: ["kewpie_f2_throw", "kewpie_f2_juggle_wind", "kewpie_f2_idle_0"],
    hold: [5, 4, 4],
    loop: false,
    allowMirror: false,
    events: { 0: "hit" },
  },
  kewpie_f2_slide_windup: {
    id: "kewpie_f2_slide_windup",
    atlas: "kewpie-f2",
    frames: ["kewpie_f2_slide_wind"],
    hold: 34,
    loop: false,
    allowMirror: false,
  },
  kewpie_f2_slide_release: {
    id: "kewpie_f2_slide_release",
    atlas: "kewpie-f2",
    frames: ["kewpie_f2_slide_throw", "kewpie_f2_slide_wind"],
    hold: [14, 16],
    loop: false,
    allowMirror: false,
    events: { 0: "dust" },
  },
  kewpie_f2_charge_windup: {
    id: "kewpie_f2_charge_windup",
    atlas: "kewpie-f2",
    frames: ["kewpie_f2_charge_wind", "kewpie_f2_idle_1", "kewpie_f2_charge_wind"],
    hold: [10, 6, 20],
    loop: false,
    allowMirror: false,
  },
  kewpie_f2_charge_run: {
    id: "kewpie_f2_charge_run",
    atlas: "kewpie-f2",
    frames: ["kewpie_f2_charge_0", "kewpie_f2_charge_1"],
    hold: 3,
    loop: true,
    allowMirror: false,
  },
  kewpie_f2_hurt: { id: "kewpie_f2_hurt", atlas: "kewpie-f2", frames: ["kewpie_f2_hurt"], hold: 4, loop: false, allowMirror: false },
  kewpie_f2_ko: { id: "kewpie_f2_ko", atlas: "kewpie-f2", frames: ["kewpie_f2_ko", "kewpie_f2_hurt"], hold: [10, 6], loop: true, allowMirror: false },
  sailor_idle: { id: "sailor_idle", atlas: "level9-actors", frames: ["sailor_idle", "sailor_walk_front"], hold: [14, 6], loop: true, allowMirror: true },
  sailor_walk_side: { id: "sailor_walk_side", atlas: "level9-actors", frames: ["sailor_walk_0", "sailor_walk_1", "sailor_walk_front", "sailor_walk_1"], hold: 3, loop: true, allowMirror: true },
  sailor_walk_front: { id: "sailor_walk_front", atlas: "level9-actors", frames: ["sailor_walk_front", "sailor_idle", "sailor_walk_0", "sailor_idle"], hold: 3, loop: true, allowMirror: true },
  sailor_windup: { id: "sailor_windup", atlas: "level9-actors", frames: ["sailor_windup"], hold: 4, loop: true, allowMirror: true },
  sailor_swing: { id: "sailor_swing", atlas: "level9-actors", frames: ["sailor_swing", "sailor_walk_0"], hold: [6, 6], loop: false, allowMirror: true },
  sailor_throw_wind: { id: "sailor_throw_wind", atlas: "level9-actors", frames: ["sailor_throw_wind"], hold: 4, loop: true, allowMirror: true },
  sailor_hurt: { id: "sailor_hurt", atlas: "level9-actors", frames: ["sailor_hurt"], hold: 4, loop: true, allowMirror: true },

  // --- LUCY (ALL asymmetric/directional Lucy clips enforce allowMirror: false to preserve left-cheek beauty mark & bow-right helm!) ---
  lucy_idle: {
    id: "lucy_idle",
    atlas: "lucy-actors",
    frames: ["lucy_idle_0", "lucy_idle_1", "lucy_idle_0", "lucy_wave"],
    hold: [14, 14, 14, 14],
    loop: true,
    allowMirror: false,
  },
  lucy_giggle: {
    id: "lucy_giggle",
    atlas: "lucy-actors",
    frames: ["lucy_giggle_0", "lucy_wave", "lucy_giggle_0"],
    hold: [18, 12, 16],
    loop: true,
    allowMirror: false,
  },
  lucy_wave: {
    id: "lucy_wave",
    atlas: "lucy-actors",
    frames: ["lucy_wave", "lucy_idle_1"],
    hold: [12, 12],
    loop: true,
    allowMirror: false,
  },
  lucy_flee: {
    id: "lucy_flee",
    atlas: "lucy-actors",
    frames: ["lucy_flee_0", "lucy_flee_1"],
    hold: 4,
    loop: true,
    allowMirror: false,
  },
  lucy_gasp: {
    id: "lucy_gasp",
    atlas: "lucy-actors",
    frames: ["lucy_gasp"],
    hold: 10,
    loop: true,
    allowMirror: false,
  },
  lucy_boat_helm: {
    id: "lucy_boat_helm",
    atlas: "lucy-actors",
    frames: ["lucy_boat_helm"],
    hold: 10,
    loop: true,
    allowMirror: false,
  },
};
`;

writeFileSync(ATLAS_TS, tsOut);
console.log("Generated", ATLAS_TS);
