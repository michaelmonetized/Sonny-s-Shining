/**
 * prep-bosses.ts — Create left-facing canonical cutouts for right-facing text-bearing bosses
 * (desi-a, desi-b, harry-a) by flipping horizontally and restoring upright unflipped text:
 *  - Desi's gold monogram: connected-component border filtering isolates ONLY interior gold
 *    letters inside the teal chest (NEVER touches Desi's diagonal gold lapel!). Erased pixels
 *    are filled from local neighboring teal robe pixels (seamless across shadow folds), and ONLY
 *    the isolated letter pixels are stamped upright.
 *  - Harry's white "HARRY" name tape: closes the off-white tape mask by 2px so dark letters
 *    touching the border stay unified, selects the single largest interior tape component, erases
 *    the mirrored tape with local neighboring navy coverall pixels, and stamps ONLY masked tape
 *    pixels upright onto opaque flipped coveralls (zero rectangular notch or stray ink cut).
 *
 * Run from web/ after cut-plates.ts:  bun scripts/prep-bosses.ts
 */
import sharp from "sharp";
import { join, resolve } from "node:path";

const OUT = resolve(import.meta.dir, "..", "public", "game", "canon");

/** Find 8-connected components of `mask` inside bw x bh that do NOT touch any outer border. */
function interiorMask(mask: Uint8Array, bw: number, bh: number, minPixels = 4): Uint8Array {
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
    if (!touchesEdge && comp.length >= minPixels) {
      for (const idx of comp) out[idx] = 1;
    }
  }
  return out;
}

/** Return only the largest 8-connected component in `mask`. */
function largestComponent(mask: Uint8Array, bw: number, bh: number): Uint8Array {
  const seen = new Uint8Array(bw * bh);
  const queue = new Int32Array(bw * bh);
  let best: number[] = [];
  for (let s = 0; s < bw * bh; s++) {
    if (!mask[s] || seen[s]) continue;
    let qh = 0;
    let qt = 0;
    const comp: number[] = [];
    queue[qt++] = s;
    seen[s] = 1;
    while (qh < qt) {
      const i = queue[qh++];
      comp.push(i);
      const x = i % bw;
      const y = (i - x) / bw;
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
    if (comp.length > best.length) best = comp;
  }
  const out = new Uint8Array(bw * bh);
  for (const idx of best) out[idx] = 1;
  return out;
}

function dilateR(mask: Uint8Array, bw: number, bh: number, r: number): Uint8Array {
  const out = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      let on = 0;
      for (let dy = -r; dy <= r && !on; dy++) {
        for (let dx = -r; dx <= r && !on; dx++) {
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

function erodeR(mask: Uint8Array, bw: number, bh: number, r: number): Uint8Array {
  const out = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      let ok = 1;
      for (let dy = -r; dy <= r && ok; dy++) {
        for (let dx = -r; dx <= r && ok; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= bw || yy >= bh || !mask[yy * bw + xx]) ok = 0;
        }
      }
      out[y * bw + x] = ok;
    }
  }
  return out;
}

/** Fill enclosed holes inside a binary mask (e.g., dark letters completely surrounded by white name tape). */
function fillHoles(mask: Uint8Array, bw: number, bh: number): Uint8Array {
  const ext = new Uint8Array(bw * bh);
  const queue = new Int32Array(bw * bh);
  let qh = 0;
  let qt = 0;
  const push = (idx: number) => {
    if (!mask[idx] && !ext[idx]) {
      ext[idx] = 1;
      queue[qt++] = idx;
    }
  };
  for (let x = 0; x < bw; x++) {
    push(x);
    push((bh - 1) * bw + x);
  }
  for (let y = 0; y < bh; y++) {
    push(y * bw);
    push(y * bw + bw - 1);
  }
  while (qh < qt) {
    const i = queue[qh++];
    const x = i % bw;
    const y = (i - x) / bw;
    if (x > 0) push(i - 1);
    if (x < bw - 1) push(i + 1);
    if (y > 0) push(i - bw);
    if (y < bh - 1) push(i + bw);
  }
  const out = new Uint8Array(bw * bh);
  for (let i = 0; i < bw * bh; i++) out[i] = ext[i] ? 0 : 1;
  return out;
}

/**
 * Sample local neighboring pixels matching `isBg` outside `excludeMask` around (cx, cy)
 * in `flipped` (at box origin dstX, dstY) so shadow folds stay seamless.
 */
function sampleLocalColor(
  buf: Buffer,
  w: number,
  h: number,
  dstX: number,
  dstY: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  excludeMask: Uint8Array,
  isBg: (r: number, g: number, b: number) => boolean,
  fallback: [number, number, number],
): [number, number, number] {
  for (const rad of [4, 8, 14, 22]) {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let sn = 0;
    for (let dy = -rad; dy <= rad; dy++) {
      const ly = cy + dy;
      const gy = dstY + ly;
      if (gy < 0 || gy >= h) continue;
      for (let dx = -rad; dx <= rad; dx++) {
        const lx = cx + dx;
        const gx = dstX + lx;
        if (gx < 0 || gx >= w) continue;
        if (lx >= 0 && lx < bw && ly >= 0 && ly < bh && excludeMask[ly * bw + lx]) continue;
        const di = (gy * w + gx) * 4;
        if (buf[di + 3] <= 200) continue;
        const r = buf[di];
        const g = buf[di + 1];
        const b = buf[di + 2];
        if (isBg(r, g, b)) {
          sr += r;
          sg += g;
          sb += b;
          sn++;
        }
      }
    }
    if (sn >= 3) return [Math.round(sr / sn), Math.round(sg / sn), Math.round(sb / sn)];
  }
  return fallback;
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
    // Identify cream/off-white name-tape pixels including soft AA edges (high B, low R-B — never tan skin or navy!)
    const isCream = (r: number, g: number, b: number) => r > 150 && g > 145 && b > 120 && r - b < 48;
    // Navy coverall pixels (cool dark blue-grey)
    const isNavy = (r: number, g: number, b: number) => b >= r + 6 && r < 115 && g < 120 && b > 52 && b < 155;

    const rawCream = new Uint8Array(bw * bh);
    let nr = 0;
    let ng = 0;
    let nb = 0;
    let nn = 0;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const si = ((by0 + y) * w + (bx0 + x)) * 4;
        const r = origBuf.data[si];
        const g = origBuf.data[si + 1];
        const b = origBuf.data[si + 2];
        const a = origBuf.data[si + 3];
        if (a > 200 && isCream(r, g, b)) rawCream[y * bw + x] = 1;
        if (a > 200 && isNavy(r, g, b)) {
          nr += r;
          ng += g;
          nb += b;
          nn++;
        }
      }
    }
    const fallbackNavy: [number, number, number] = nn > 0 ? [Math.round(nr / nn), Math.round(ng / nn), Math.round(nb / nn)] : [63, 74, 98];

    // Close dark letters inside white name tape (dilate 3 -> largest -> fillHoles -> erode 2 = +1px rim around all of HARRY)
    const dilated = dilateR(rawCream, bw, bh, 3);
    const unified = erodeR(fillHoles(largestComponent(dilated, bw, bh), bw, bh), bw, bh, 2);
    const stampMask = unified;
    const eraseMaskOrig = dilateR(unified, bw, bh, 3);

    // Build mirrored erase mask in destination box coords
    const eraseMaskFlipped = new Uint8Array(bw * bh);
    let lx0 = bw;
    let lx1 = 0;
    let count = 0;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const idx = y * bw + x;
        if (eraseMaskOrig[idx]) eraseMaskFlipped[y * bw + (bw - 1 - x)] = 1;
        if (stampMask[idx]) {
          count++;
          if (x < lx0) lx0 = x;
          if (x > lx1) lx1 = x;
        }
      }
    }

    if (count > 20) {
      // 1. Erase mirrored tape region cleanly back to local coverall navy (strictly opaque non-outline coverall interior)
      const beforeErase = Buffer.from(flipped);
      let erased = 0;
      for (let y = 0; y < bh; y++) {
        for (let x = 0; x < bw; x++) {
          if (!eraseMaskFlipped[y * bw + x]) continue;
          const di = ((dstY + y) * w + (dstX + x)) * 4;
          if (flipped[di + 3] <= 200) continue;
          // Only overwrite pixels that are part of the mirrored tape (cream/grey/ink inside erase halo), never tan skin
          const fr = beforeErase[di];
          const fb = beforeErase[di + 2];
          const isSkin = fr > 130 && fr - fb > 38;
          if (isSkin) continue;
          const [mr, mg, mb] = sampleLocalColor(beforeErase, w, h, dstX, dstY, bw, bh, x, y, eraseMaskFlipped, isNavy, fallbackNavy);
          flipped[di] = mr;
          flipped[di + 1] = mg;
          flipped[di + 2] = mb;
          erased++;
        }
      }

      // 2. Stamp ONLY the masked upright name tape (cream patch + dark HARRY letters + 1px ink rim) onto mirrored centroid
      const shiftX = bw - 1 - lx1 - lx0;
      let stamped = 0;
      for (let y = 0; y < bh; y++) {
        for (let x = lx0; x <= lx1; x++) {
          if (!stampMask[y * bw + x]) continue;
          const tx = x + shiftX;
          if (tx < 0 || tx >= bw) continue;
          const si = ((by0 + y) * w + (bx0 + x)) * 4;
          const di = ((dstY + y) * w + (dstX + tx)) * 4;
          if (origBuf.data[si + 3] > 200 && flipped[di + 3] > 200) {
            const fr = flipped[di];
            const fb = flipped[di + 2];
            // Never paint onto tan chest skin
            if (fr > 130 && fr - fb > 38) continue;
            flipped[di] = origBuf.data[si];
            flipped[di + 1] = origBuf.data[si + 1];
            flipped[di + 2] = origBuf.data[si + 2];
            stamped++;
          }
        }
      }
      console.log(`ok   prep ${file} (${w}x${h}, HARRY tape masked: ${erased}px erased, ${stamped}px stamped upright)`);
    } else {
      console.log(`WARN prep ${file}: HARRY tape not found in box`);
    }
  } else {
    // Desi's isolated gold monogram inside teal robe (lapels touch box border and are excluded by interiorMask!)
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
    const fallbackTeal: [number, number, number] = tn ? [Math.round(tr / tn), Math.round(tg / tn), Math.round(tb / tn)] : [20, 102, 114];

    // Strictly interior gold components (isolated letters ONLY — never touches the diagonal lapel!)
    const letters = interiorMask(origGold, bw, bh);
    const eraseHaloOrig = dilateR(letters, bw, bh, 1);
    const eraseHaloFlipped = new Uint8Array(bw * bh);
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        if (eraseHaloOrig[y * bw + x]) eraseHaloFlipped[y * bw + (bw - 1 - x)] = 1;
      }
    }

    // 1. Erase mirrored interior letters using local neighboring teal robe pixels (seamless across shadow folds!)
    const beforeErase = Buffer.from(flipped);
    let erased = 0;
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        if (!eraseHaloFlipped[y * bw + x]) continue;
        const di = ((dstY + y) * w + (dstX + x)) * 4;
        if (flipped[di + 3] > 200) {
          const [mr, mg, mb] = sampleLocalColor(beforeErase, w, h, dstX, dstY, bw, bh, x, y, eraseHaloFlipped, isTeal, fallbackTeal);
          flipped[di] = mr;
          flipped[di + 1] = mg;
          flipped[di + 2] = mb;
          erased++;
        }
      }
    }

    // 2. Compute tight bounding box of interior letters and stamp ONLY `letters` (never opposite-side halo!) upright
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
      const shiftX = bw - 1 - lx1 - lx0;
      for (let y = 0; y < bh; y++) {
        for (let x = lx0; x <= lx1; x++) {
          if (!letters[y * bw + x]) continue;
          const tx = x + shiftX;
          if (tx < 0 || tx >= bw) continue;
          const si = ((by0 + y) * w + (bx0 + x)) * 4;
          const di = ((dstY + y) * w + (dstX + tx)) * 4;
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
    console.log(`ok   prep ${file} (${w}x${h}, monogram restored upright, ${erased}px locally filled, lapels untouched)`);
  }

  await sharp(flipped, { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9, palette: true, quality: 92, dither: 0 })
    .toFile(path);
}

// Fractional bounding boxes generously enclosing the text (connected-component filter excludes lapels!)
await flipKeepText("desi-a.png", [0.40, 0.40, 0.60, 0.57], "desi-monogram");
await flipKeepText("desi-b.png", [0.28, 0.37, 0.53, 0.51], "desi-monogram");
await flipKeepText("harry-a.png", [0.52, 0.42, 0.74, 0.55], "harry-tape");
