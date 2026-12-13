/**
 * prep-bosses.ts — Create left-facing canonical cutouts for right-facing text-bearing bosses
 * (desi-a, desi-b, harry-a) by flipping horizontally and restoring upright unflipped text:
 *  - Desi's gold "DDD." monogram: uses connected-component border filtering so ONLY isolated interior
 *    gold letters inside the teal chest are erased/stamped (NEVER touches Desi's diagonal gold lapel!).
 *  - Harry's white "HARRY" name tape: uses strict cream/off-white saturation check strictly below his
 *    collar so ONLY the small name-tape rectangle is re-flopped (NEVER touches tan chest skin!).
 *
 * Run from web/ after cut-plates.ts:  bun scripts/prep-bosses.ts
 */
import sharp from "sharp";
import { join, resolve } from "node:path";

const OUT = resolve(import.meta.dir, "..", "public", "game", "canon");

/** Find 8-connected components of `mask` inside bw x bh that do NOT touch any outer border. */
function interiorMask(mask: Uint8Array, bw: number, bh: number): Uint8Array {
  const seen = new Uint8Array(bw * bh);
  const out = new Uint8Array(bw * bh);
  const queue = new Int32Array(bw * bh);
  const comp: number[] = [];

  for (let s = 0; s < bw * bh; s++) {
    if (!mask[s] || seen[s]) continue;
    let qh = 0;
    let qt = 0;
    let touchesEdge = false;
    comp.length = 0;
    queue[qt++] = s;
    seen[s] = 1;
    while (qh < qt) {
      const i = queue[qh++];
      comp.push(i);
      const x = i % bw;
      const y = (i - x) / bw;
      if (x === 0 || y === 0 || x === bw - 1 || y === bh - 1) touchesEdge = true;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= bw || yy >= bh) continue;
          const j = yy * bw + xx;
          if (mask[j] && !seen[j]) {
            seen[j] = 1;
            queue[qt++] = j;
          }
        }
      }
    }
    if (!touchesEdge && comp.length >= 4) {
      for (const idx of comp) out[idx] = 1;
    }
  }
  return out;
}

function dilate1(mask: Uint8Array, bw: number, bh: number): Uint8Array {
  const out = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      let on = 0;
      for (let dy = -1; dy <= 1 && !on; dy++) {
        for (let dx = -1; dx <= 1 && !on; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < bw && yy < bh && mask[yy * bw + xx]) on = 1;
        }
      }
      out[y * bw + x] = on;
    }
  }
  return out;
}

async function flipKeepText(
  file: string,
  textBoxFrac: [number, number, number, number],
  mode: "harry-tape" | "desi-monogram",
) {
  const path = join(OUT, file);
  const origBuf = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = origBuf.info.width;
  const h = origBuf.info.height;
  const bx0 = Math.round(textBoxFrac[0] * w);
  const by0 = Math.round(textBoxFrac[1] * h);
  const bx1 = Math.round(textBoxFrac[2] * w);
  const by1 = Math.round(textBoxFrac[3] * h);
  const bw = bx1 - bx0;
  const bh = by1 - by0;

  // Flip the whole cutout horizontally
  const flipped = await sharp(origBuf.data, { raw: { width: w, height: h, channels: 4 } })
    .flop()
    .raw()
    .toBuffer();

  const dstX = w - bx1;
  const dstY = by0;

  if (mode === "harry-tape") {
    // Strictly off-white/cream name-tape pixels (high B + low R-B saturation, never matches tan chest skin!)
    let lx0 = bw;
    let ly0 = bh;
    let lx1 = 0;
    let ly1 = 0;
    let found = 0;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const si = ((by0 + y) * w + (bx0 + x)) * 4;
        const r = origBuf.data[si];
        const g = origBuf.data[si + 1];
        const b = origBuf.data[si + 2];
        const a = origBuf.data[si + 3];
        if (a > 200 && r > 180 && g > 175 && b > 150 && r - b < 42) {
          found++;
          if (x < lx0) lx0 = x;
          if (x > lx1) lx1 = x;
          if (y < ly0) ly0 = y;
          if (y > ly1) ly1 = y;
        }
      }
    }
    if (found > 12) {
      const px0 = Math.max(0, lx0 - 1);
      const py0 = Math.max(0, ly0 - 1);
      const px1 = Math.min(bw - 1, lx1 + 1);
      const py1 = Math.min(bh - 1, ly1 + 1);
      const pw = px1 - px0 + 1;
      const ph = py1 - py0 + 1;
      const flipX0 = w - (bx0 + px1 + 1);
      for (let y = 0; y < ph; y++) {
        for (let x = 0; x < pw; x++) {
          const si = ((by0 + py0 + y) * w + (bx0 + px0 + x)) * 4;
          const di = ((by0 + py0 + y) * w + (flipX0 + x)) * 4;
          if (origBuf.data[si + 3] > 200) {
            flipped[di] = origBuf.data[si];
            flipped[di + 1] = origBuf.data[si + 1];
            flipped[di + 2] = origBuf.data[si + 2];
            flipped[di + 3] = 255;
          }
        }
      }
      console.log(`ok   prep ${file} (${w}x${h}, HARRY tape ${pw}x${ph} restored upright)`);
    } else {
      console.log(`WARN prep ${file}: HARRY tape not found in box`);
    }
  } else {
    // Desi's isolated gold "DDD." inside flat teal robe (lapels touch box border and are completely excluded!)
    const isGold = (r: number, g: number, b: number) => r > 140 && g > 105 && b < 110 && r - b > 35;
    const isTeal = (r: number, g: number, b: number) => g > r + 12 && b > r + 12;

    let tr = 0;
    let tg = 0;
    let tb = 0;
    let tn = 0;
    const origGold = new Uint8Array(bw * bh);
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const si = ((by0 + y) * w + (bx0 + x)) * 4;
        const r = origBuf.data[si];
        const g = origBuf.data[si + 1];
        const b = origBuf.data[si + 2];
        const a = origBuf.data[si + 3];
        if (a > 200 && isTeal(r, g, b)) {
          tr += r;
          tg += g;
          tb += b;
          tn++;
        }
        if (a > 200 && isGold(r, g, b)) origGold[y * bw + x] = 1;
      }
    }
    const tealR = tn ? Math.round(tr / tn) : 20;
    const tealG = tn ? Math.round(tg / tn) : 102;
    const tealB = tn ? Math.round(tb / tn) : 114;

    // Strictly interior gold components (the isolated D, D, D, . letters ONLY — never the lapel!)
    const letters = interiorMask(origGold, bw, bh);
    const eraseHalo = dilate1(letters, bw, bh);

    // 1. Erase mirrored interior letters (at x -> bw - 1 - x inside destination box) back to flat teal
    let erased = 0;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        if (!eraseHalo[y * bw + x]) continue;
        const fx = bw - 1 - x;
        const di = ((dstY + y) * w + (dstX + fx)) * 4;
        if (flipped[di + 3] > 200) {
          flipped[di] = tealR;
          flipped[di + 1] = tealG;
          flipped[di + 2] = tealB;
          erased++;
        }
      }
    }

    // 2. Compute tight bounding box of the interior letters and stamp upright centered on the mirrored centroid
    let lx0 = bw;
    let lx1 = 0;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        if (letters[y * bw + x]) {
          if (x < lx0) lx0 = x;
          if (x > lx1) lx1 = x;
        }
      }
    }
    if (lx1 >= lx0) {
      // Mirrored horizontal span is [bw - 1 - lx1 .. bw - 1 - lx0] -> shift upright letters onto that exact span
      const shiftX = bw - 1 - lx1 - lx0;
      for (let y = 0; y < bh; y++) {
        for (let x = lx0; x <= lx1; x++) {
          if (!eraseHalo[y * bw + x]) continue;
          const tx = x + shiftX;
          if (tx < 0 || tx >= bw) continue;
          const si = ((by0 + y) * w + (bx0 + x)) * 4;
          const di = ((dstY + y) * w + (dstX + tx)) * 4;
          // Stamp only onto teal robe interior so we never paint over lapels or collars
          const dr = flipped[di];
          const dg = flipped[di + 1];
          const db = flipped[di + 2];
          if (flipped[di + 3] > 200 && isTeal(dr, dg, db)) {
            flipped[di] = origBuf.data[si];
            flipped[di + 1] = origBuf.data[si + 1];
            flipped[di + 2] = origBuf.data[si + 2];
          }
        }
      }
    }
    console.log(`ok   prep ${file} (${w}x${h}, DDD. letters restored upright, ${erased}px cleaned, lapels untouched)`);
  }

  await sharp(flipped, { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9, palette: true, quality: 92, dither: 0 })
    .toFile(path);
}

// Fractional bounding boxes generously enclosing the text (connected-component filter excludes lapels!)
await flipKeepText("desi-a.png", [0.40, 0.40, 0.60, 0.57], "desi-monogram");
await flipKeepText("desi-b.png", [0.28, 0.37, 0.53, 0.51], "desi-monogram");
await flipKeepText("harry-a.png", [0.54, 0.44, 0.72, 0.53], "harry-tape");
