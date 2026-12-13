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
type PivotMode = "sole" | "center" | "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

interface ExtractSpec {
  id: string;
  src: string;
  /** Fractional crop [x0, y0, x1, y1] in 0..1 */
  box: [number, number, number, number];
  chroma: ChromaMode;
  targetH: number;
  pivot: PivotMode;
  flipX?: boolean;
  /** Keep small disconnected pieces like sparks/stars/speed-lines (default true for fx/smear) */
  keepSmall?: boolean;
  /** Preserve target refH separately from trimmed height (for crouch/squash frames so scale stays uniform!) */
  refH?: number;
  /** Strip translucent outer pink/magenta glow halos up to dark ink outlines (e.g. lamp glow, dash ghosting) */
  stripHalo?: boolean;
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
  chromaMasks: Map<ChromaMode, { bg: Uint8Array; labels: Int32Array; comps: Array<{ id: number; x0: number; y0: number; x1: number; y1: number; size: number; cx: number; cy: number }> }>;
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
function getSheetComponents(src: SheetCacheEntry, chroma: ChromaMode) {
  let hit = src.chromaMasks.get(chroma);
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
  src.chromaMasks.set(chroma, hit);
  return hit;
}

async function extractSprite(spec: ExtractSpec): Promise<CutSprite> {
  const src = await loadRawSrc(spec.src);
  const seg = getSheetComponents(src, spec.chroma);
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

  let pipe = sharp(rgba, { raw: { width: cw, height: ch, channels: 4 } }).extract({
    left: x0,
    top: y0,
    width: x1 - x0 + 1,
    height: y1 - y0 + 1,
  });
  if (spec.flipX) pipe = pipe.flop();
  const resized = await pipe
    .resize({ height: spec.targetH, kernel: "lanczos3" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rw = resized.info.width;
  const rh = resized.info.height;
  // Sanity check: verify no empty sprite and calculate exact sole-line anchor!
  let opaqueCount = 0;
  let bottomSumX = 0;
  let bottomCount = 0;
  let maxOpaqueY = 0;
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      if (resized.data[(y * rw + x) * 4 + 3] > 128) {
        opaqueCount++;
        if (y > maxOpaqueY) maxOpaqueY = y;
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
  if (spec.pivot === "sole") {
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
    refH: spec.refH ?? spec.targetH,
    pivotX,
    pivotY,
  };
}

/** Shelf bin-packer enforcing hard <= 2048x2048 texture cap! */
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
  // Sort tallest first for tight shelf packing
  const sorted = [...sprites].sort((a, b) => b.h - a.h || b.w - a.w);
  const pad = 4;
  let curX = pad;
  let curY = pad;
  let rowH = 0;
  let usedW = 0;
  const placed: Array<{ s: CutSprite; x: number; y: number }> = [];

  for (const s of sorted) {
    if (curX + s.w + pad > maxW) {
      curX = pad;
      curY += rowH + pad;
      rowH = 0;
    }
    if (curY + s.h + pad > maxH) {
      throw new Error(`Atlas ${atlasKey} exceeded ${maxW}x${maxH} at sprite ${s.id} (${s.w}x${s.h})`);
    }
    placed.push({ s, x: curX, y: curY });
    curX += s.w + pad;
    if (curX > usedW) usedW = curX;
    if (s.h > rowH) rowH = s.h;
  }

  const atlasW = Math.min(maxW, Math.ceil(usedW / 8) * 8);
  const atlasH = Math.min(maxH, Math.ceil((curY + rowH + pad) / 8) * 8);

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

// 1. Sonny A (Idles, Front Walk, Back Walk from animation sheet, 8-frame Side Run)
const sonnyASpecs: ExtractSpec[] = [
  // Front idles (non-mirrorable due to "Sonny" pocket script)
  { id: "sonny_idle_front_0", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_idle_front_1", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 0.9), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_idle_front_2", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_idle_front_3", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  // Front walk
  { id: "sonny_walk_front_0", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_walk_front_1", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: Math.round(SONNY_H * 0.9), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_walk_front_2", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_walk_front_3", src: "sonny_idles_walk_front.png", box: gridBox(4, 2, 3, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  // Back walk (true frames extracted & colored directly from sonny-animation-sheet.jpeg!)
  { id: "sonny_walk_back_0", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 0, 0), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_walk_back_1", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 1, 0), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_walk_back_2", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 2, 0), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_walk_back_3", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 3, 0), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  // Full 8-frame Side Run cycle (drawn on twos = 16 native frames!)
  { id: "sonny_run_0", src: "sonny_run_side_8.png", box: gridBox(4, 2, 0, 0), chroma: "white", targetH: Math.round(SONNY_H * 0.96), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_run_1", src: "sonny_run_side_8.png", box: gridBox(4, 2, 1, 0), chroma: "white", targetH: Math.round(SONNY_H * 0.84), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_run_2", src: "sonny_run_side_8.png", box: gridBox(4, 2, 2, 0), chroma: "white", targetH: Math.round(SONNY_H * 0.98), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_run_3", src: "sonny_run_side_8.png", box: gridBox(4, 2, 3, 0), chroma: "white", targetH: Math.round(SONNY_H * 0.96), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_run_4", src: "sonny_run_side_8.png", box: gridBox(4, 2, 0, 1), chroma: "white", targetH: Math.round(SONNY_H * 0.96), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_run_5", src: "sonny_run_side_8.png", box: gridBox(4, 2, 1, 1), chroma: "white", targetH: Math.round(SONNY_H * 0.84), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_run_6", src: "sonny_run_side_8.png", box: gridBox(4, 2, 2, 1), chroma: "white", targetH: Math.round(SONNY_H * 0.98), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_run_7", src: "sonny_run_side_8.png", box: gridBox(4, 2, 3, 1), chroma: "white", targetH: Math.round(SONNY_H * 0.96), refH: SONNY_H, pivot: "sole" },
  // Also include the 3 canonical plate side-run poses from sonny-animation-sheet.jpeg (for gallery & fast sprint accent!)
  { id: "sonny_sheet_run_0", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 0, 1), chroma: "magenta", targetH: Math.round(SONNY_H * 0.92), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_sheet_run_1", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 1, 1), chroma: "magenta", targetH: Math.round(SONNY_H * 0.90), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_sheet_run_2", src: "sonny_rows23_colored.png", box: gridBox(4, 3, 2, 1), chroma: "magenta", targetH: Math.round(SONNY_H * 0.88), refH: SONNY_H, pivot: "sole" },
];

// 2. Sonny B (Dash smears, Punches, Heavy Bowling 5f from animation sheet, Towel, Boss Crouch/Jump/Land, Side/Back Idle, Hurt, KO)
const sonnyBSpecs: ExtractSpec[] = [
  // Dash 4 poses (true 2x-wide Cuphead horizontal rubber-hose smears on dash_1 & dash_2!)
  { id: "sonny_dash_0", src: "sonny_dash_combat_side.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 0.88), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_dash_1", src: "sonny_dash_smear_and_muzzle.png", box: gridBox(2, 2, 0, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 0.80), refH: SONNY_H, pivot: "sole", keepSmall: true },
  { id: "sonny_dash_2", src: "sonny_dash_smear_and_muzzle.png", box: gridBox(2, 2, 1, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 0.80), refH: SONNY_H, pivot: "sole", keepSmall: true, stripHalo: true },
  { id: "sonny_dash_3", src: "sonny_dash_combat_side.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 0.90), refH: SONNY_H, pivot: "sole" },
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
  { id: "sonny_jump_rise", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 1.08), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_jump_apex", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 0.76), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_land", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: Math.round(SONNY_H * 0.78), refH: SONNY_H, pivot: "sole" },
  { id: "sonny_idle_side_0", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 0, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_idle_back_0", src: "sonny_boss_reactions.png", box: gridBox(4, 2, 1, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
  { id: "sonny_idle_back_1", src: "sonny_front_actions.png", box: gridBox(4, 2, 2, 1), chroma: "magenta", targetH: SONNY_H, pivot: "sole" },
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

// 5. Level 1 Painted Props, Pickups, Barfront & Layer 2 Cropped Edge Foreground Silhouettes
const level1PropSpecs: ExtractSpec[] = [
  { id: "prop_table", src: "level1_props_sheet.png", box: gridBox(4, 2, 0, 0), chroma: "magenta", targetH: 185, pivot: "sole", stripHalo: true },
  { id: "prop_chairs", src: "level1_props_sheet.png", box: gridBox(4, 2, 1, 0), chroma: "magenta", targetH: 180, pivot: "sole" },
  { id: "prop_booth", src: "level1_props_sheet.png", box: gridBox(4, 2, 2, 0), chroma: "magenta", targetH: 200, pivot: "sole" },
  { id: "prop_stool", src: "level1_props_sheet.png", box: gridBox(4, 2, 3, 0), chroma: "magenta", targetH: 120, pivot: "sole" },
  { id: "prop_plant", src: "level1_props_sheet.png", box: [0.005, 0.505, 0.245, 0.995], chroma: "magenta", targetH: 220, pivot: "sole" },
  { id: "prop_stage", src: "level1_props_sheet.png", box: [0.245, 0.505, 0.50, 0.995], chroma: "magenta", targetH: 300, pivot: "sole" },
  { id: "prop_puddle", src: "level1_props_sheet.png", box: [0.502, 0.52, 0.642, 0.98], chroma: "magenta", targetH: 80, pivot: "center", keepSmall: true },
  { id: "prop_glass", src: "level1_props_sheet.png", box: [0.644, 0.52, 0.748, 0.98], chroma: "magenta", targetH: 90, pivot: "center", keepSmall: true },
  { id: "prop_hotdog", src: "level1_props_sheet.png", box: [0.752, 0.52, 0.872, 0.98], chroma: "magenta", targetH: 96, pivot: "center" },
  { id: "prop_pie", src: "level1_props_sheet.png", box: [0.874, 0.52, 0.995, 0.98], chroma: "magenta", targetH: 108, pivot: "center", keepSmall: true },
  // Bar counter front & Layer 2 dark silhouetted foreground corners (cropped edge sprites!)
  { id: "prop_barfront", src: "level1_fg_and_barfront.png", box: [0.005, 0.02, 0.495, 0.49], chroma: "magenta", targetH: 280, pivot: "sole" },
  { id: "fg_left", src: "level1_fg_and_barfront.png", box: [0.505, 0.005, 0.995, 0.495], chroma: "magenta", targetH: 480, pivot: "bottomLeft" },
  { id: "fg_right", src: "level1_fg_and_barfront.png", box: [0.005, 0.505, 0.495, 0.995], chroma: "magenta", targetH: 480, pivot: "bottomRight" },
];

// 6. Shared FX & Projectiles & Smoke Wisps
const fxSharedSpecs: ExtractSpec[] = [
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

// Budget & Mobile RAM report
let totalBytes = 0;
let totalRgbaBytes = 0;
for (const [k, a] of Object.entries(atlases)) {
  totalBytes += a.bytes;
  totalRgbaBytes += a.width * a.height * 4;
  if (a.width > 2048 || a.height > 2048) {
    throw new Error(`Texture cap exceeded on ${k}: ${a.width}x${a.height}`);
  }
}
console.log(
  `\nTOTAL OVERHAUL WEIGHT: ${(totalBytes / 1024 / 1024).toFixed(2)} MB disk | ${(totalRgbaBytes / 1024 / 1024).toFixed(1)} MB decoded RGBA`,
);
if (totalBytes > 5_200_000) throw new Error(`Disk budget exceeded: ${totalBytes} > 5.2 MB`);
if (totalRgbaBytes > 128 * 1024 * 1024) throw new Error(`RGBA RAM budget exceeded: ${totalRgbaBytes}`);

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

export const SHARED_OVERHAUL_KEYS: readonly OverhaulAtlasKey[] = [
  "sonny-a",
  "sonny-b",
  "fx-shared",
  "hud-cards",
  "post-grain",
];

export const STAGE_OVERHAUL_KEYS: Partial<Record<StageId, readonly OverhaulAtlasKey[]>> = {
  bertie: [
    "bertie",
    "level1-actors",
    "level1-props",
    "level1-bg-room-wall",
    "level1-bg-room-floor",
    "level1-bg-boss",
  ],
};

export const OVERHAUL_FRAMES: Record<OverhaulAtlasKey, Record<string, FrameRect>> = ${JSON.stringify(framesObj, null, 2)};

/** Named animation clips drawn on twos (hold=2 @ 60 Hz) with Cuphead-grade anticipation/strike/follow-through timing. */
export const CLIPS: Record<string, ClipDef> = {
  // --- SONNY (all views) ---
  sonny_idle_front: {
    id: "sonny_idle_front",
    atlas: "sonny-a",
    frames: ["sonny_idle_front_0", "sonny_idle_front_1", "sonny_idle_front_0", "sonny_idle_front_3", "sonny_idle_front_2", "sonny_idle_front_3"],
    hold: [10, 8, 10, 10, 4, 10],
    loop: true,
    allowMirror: false,
  },
  sonny_idle_side: {
    id: "sonny_idle_side",
    atlas: "sonny-b",
    frames: ["sonny_idle_side_0", "sonny_dash_0", "sonny_idle_side_0", "sonny_punch_wind"],
    hold: [12, 8, 12, 8],
    loop: true,
    allowMirror: true,
  },
  sonny_idle_back: {
    id: "sonny_idle_back",
    atlas: "sonny-b",
    frames: ["sonny_idle_back_0", "sonny_idle_back_1"],
    hold: [18, 14],
    loop: true,
    allowMirror: false,
  },
  sonny_walk_front: {
    id: "sonny_walk_front",
    atlas: "sonny-a",
    frames: ["sonny_walk_front_0", "sonny_walk_front_1", "sonny_walk_front_2", "sonny_walk_front_3", "sonny_walk_front_0", "sonny_walk_front_2"],
    hold: 2,
    loop: true,
    allowMirror: false,
    events: { 0: "footstep", 6: "footstep" },
  },
  sonny_walk_back: {
    id: "sonny_walk_back",
    atlas: "sonny-a",
    frames: ["sonny_walk_back_0", "sonny_walk_back_1", "sonny_walk_back_2", "sonny_walk_back_3", "sonny_walk_back_2", "sonny_walk_back_1"],
    hold: 2,
    loop: true,
    allowMirror: false,
    events: { 0: "footstep", 6: "footstep" },
  },
  sonny_run_side: {
    id: "sonny_run_side",
    atlas: "sonny-a",
    // 8 unique drawings x hold 2 = 16 native 60 Hz frames (0.267s stride, foot-plant squash on frames 1 & 5)
    frames: ["sonny_run_0", "sonny_run_1", "sonny_run_2", "sonny_run_3", "sonny_run_4", "sonny_run_5", "sonny_run_6", "sonny_run_7"],
    hold: 2,
    loop: true,
    allowMirror: true,
    events: { 2: "footstep", 10: "footstep" },
  },
  sonny_dodge_side: {
    id: "sonny_dodge_side",
    atlas: "sonny-b",
    // 18f exact match to PLAYER_ROOM.dodgeFrames: 2f anticipation -> 8f smear (4x2) -> 4f tuck -> 4f snap
    frames: ["sonny_dash_0", "sonny_dash_1", "sonny_dash_2", "sonny_dash_1", "sonny_dash_2", "sonny_dash_3", "sonny_land"],
    hold: [2, 2, 2, 2, 2, 4, 4],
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
};
`;

writeFileSync(ATLAS_TS, tsOut);
console.log("Generated", ATLAS_TS);
