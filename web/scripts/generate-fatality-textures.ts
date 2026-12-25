/**
 * Generates crisp 1024x1024 hand-inked 1930s Cuphead-Noir UV textures for the Blender AAA fatality pipeline
 * (Sonny's bowling shirt, all 8 boss costumes/patterns, hero venue props, floors, and stained glass).
 * Outputs into art/blender/fatalities/_build/textures/ (gitignored build cache).
 *
 * Run from web/: bun scripts/generate-fatality-textures.ts
 */
import { createCanvas, type Canvas, type SKRSContext2D } from "@napi-rs/canvas";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const repoRoot = resolve(import.meta.dir, "..", "..");
const outDir = resolve(repoRoot, "art", "blender", "fatalities", "_build", "textures");
mkdirSync(outDir, { recursive: true });

function savePng(name: string, canvas: Canvas) {
  const buf = canvas.toBuffer("image/png");
  writeFileSync(join(outDir, name), buf);
}

function mkRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addGouacheTexture(
  ctx: SKRSContext2D,
  w: number,
  h: number,
  seed: number,
  alpha = 0.045,
) {
  const rng = mkRng(seed);
  for (let i = 0; i < 800; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rw = 16 + rng() * 72;
    const rh = 3 + rng() * 7;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,248,228,${alpha})` : `rgba(24,14,12,${alpha})`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rng() - 0.5) * 0.5);
    ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
    ctx.restore();
  }
}

// Note on create_loft_mesh UVs (fixed left-to-right front mapping):
// Front (-Y) maps to u=0.5 (x=512). Viewer-left (character's right) is u<0.5 (x<512),
// Viewer-right (character's left chest pocket) is u>0.5 (x>512).
// v=0 (bottom of ring stack) maps to y=1024 in Canvas, v=1 (top/collar) maps to y=0 in Canvas!

// 1. Sonny's cream bowling shirt with burgundy collar, placket, pocket, suspenders & "Sonny" script
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f2e5c6";
  ctx.fillRect(0, 0, 1024, 1024);
  addGouacheTexture(ctx, 1024, 1024, 101, 0.04);

  // Subtle hand-inked fabric drapery lines
  ctx.strokeStyle = "rgba(38, 22, 18, 0.34)";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (const x of [170, 310, 710, 850]) {
    ctx.beginPath();
    ctx.moveTo(x, 160);
    ctx.quadraticCurveTo(x + 14, 540, x - 8, 940);
    ctx.stroke();
  }

  // Front center placket & buttons (x=512)
  ctx.strokeStyle = "#160e0b";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(492, 175);
  ctx.lineTo(492, 990);
  ctx.moveTo(532, 175);
  ctx.lineTo(532, 990);
  ctx.stroke();

  // Burgundy bowling collar & V lapel
  ctx.fillStyle = "#6e1c2b";
  ctx.fillRect(0, 0, 1024, 145);
  ctx.beginPath();
  ctx.moveTo(395, 145);
  ctx.lineTo(512, 285);
  ctx.lineTo(629, 145);
  ctx.closePath();
  ctx.fillStyle = "#6e1c2b";
  ctx.fill();
  ctx.strokeStyle = "#140c09";
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 145);
  ctx.lineTo(395, 145);
  ctx.moveTo(629, 145);
  ctx.lineTo(1024, 145);
  ctx.stroke();

  // Cream buttons
  for (const by of [330, 465, 600, 735, 870]) {
    ctx.beginPath();
    ctx.arc(512, by, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#e6d4b2";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#140c09";
    ctx.stroke();
  }

  // Left chest pocket (character's left = viewer's right = x=560..720, clear of suspender!)
  ctx.fillStyle = "#efe0be";
  ctx.strokeStyle = "#140c09";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(566, 412);
  ctx.lineTo(724, 412);
  ctx.lineTo(724, 535);
  ctx.quadraticCurveTo(645, 570, 566, 535);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Burgundy pocket piping
  ctx.fillStyle = "#6e1c2b";
  ctx.fillRect(568, 414, 154, 24);
  ctx.strokeRect(568, 414, 154, 24);

  // "Sonny" vintage script prominently above pocket (reads left-to-right cleanly, clear of suspender!)
  ctx.fillStyle = "#241014";
  ctx.font = "italic bold 66px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("Sonny", 648, 386);

  // Charcoal-burgundy suspenders front & back (offset clear of pocket script!)
  for (const sx of [384, 742, 125, 899]) {
    ctx.fillStyle = "#521926";
    ctx.fillRect(sx - 18, 110, 36, 914);
    ctx.strokeStyle = "#120a08";
    ctx.lineWidth = 7;
    ctx.strokeRect(sx - 18, 110, 36, 914);
    ctx.fillStyle = "#dfa942";
    ctx.fillRect(sx - 23, 700, 46, 30);
    ctx.strokeRect(sx - 23, 700, 46, 30);
  }
  savePng("sonny_shirt.png", c);
}

// 2. Bertie's pinstripe bartender vest + white shirt V + brass buttons
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1c1a24";
  ctx.fillRect(0, 0, 1024, 1024);
  addGouacheTexture(ctx, 1024, 1024, 202, 0.035);

  // Crisp ivory vertical pinstripes
  ctx.strokeStyle = "#e0d5be";
  ctx.lineWidth = 6;
  for (let x = 22; x < 1024; x += 38) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1024);
    ctx.stroke();
  }

  // White dress shirt V at front collar
  ctx.fillStyle = "#f4ebd6";
  ctx.beginPath();
  ctx.moveTo(395, 0);
  ctx.lineTo(629, 0);
  ctx.lineTo(512, 340);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 11;
  ctx.strokeStyle = "#0e0a09";
  ctx.stroke();

  // Vest lapels & center seam
  ctx.beginPath();
  ctx.moveTo(512, 340);
  ctx.lineTo(512, 1024);
  ctx.stroke();

  // Brass vest buttons + pocket watch chain
  for (const by of [420, 540, 660, 780, 900]) {
    ctx.beginPath();
    ctx.arc(512, by, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#e2b042";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#0e0a09";
    ctx.stroke();
  }
  ctx.strokeStyle = "#e2b042";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(512, 660);
  ctx.quadraticCurveTo(600, 740, 680, 650);
  ctx.stroke();
  savePng("bertie_vest.png", c);
}

// 3. Charlie's crimson crab carapace (rich red shell top + warm cream underbelly)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, "#df3622");
  grad.addColorStop(0.58, "#c22416");
  grad.addColorStop(0.65, "#f5e4bc");
  grad.addColorStop(1, "#e7cd9c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Hand-inked carapace division line
  ctx.strokeStyle = "#160a08";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 650);
  ctx.lineTo(1024, 650);
  ctx.stroke();

  const rng = mkRng(303);
  for (let i = 0; i < 160; i++) {
    ctx.beginPath();
    ctx.arc(rng() * 1024, rng() * 610, 6 + rng() * 16, 0, Math.PI * 2);
    ctx.fillStyle = rng() > 0.5 ? "rgba(255,152,72,0.22)" : "rgba(85,10,8,0.18)";
    ctx.fill();
  }
  addGouacheTexture(ctx, 1024, 1024, 304, 0.035);
  savePng("charlie_shell.png", c);
}

// 4. Desi's teal silk smoking robe with gold shawl lapels, sash & "DDD." monogram
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#187684";
  ctx.fillRect(0, 0, 1024, 1024);
  addGouacheTexture(ctx, 1024, 1024, 404, 0.045);

  // Dark feathered V-neck chest opening at top front
  ctx.fillStyle = "#162d26";
  ctx.beginPath();
  ctx.moveTo(410, 0);
  ctx.lineTo(614, 0);
  ctx.lineTo(512, 340);
  ctx.closePath();
  ctx.fill();

  // Bold gold shawl lapel border wrapping around V-neck & down front
  ctx.strokeStyle = "#eab636";
  ctx.lineWidth = 46;
  ctx.beginPath();
  ctx.moveTo(405, 0);
  ctx.lineTo(518, 340);
  ctx.lineTo(492, 1024);
  ctx.moveTo(619, 0);
  ctx.lineTo(512, 340);
  ctx.stroke();
  ctx.strokeStyle = "#100a08";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(382, 0);
  ctx.lineTo(495, 340);
  ctx.lineTo(468, 1024);
  ctx.moveTo(428, 0);
  ctx.lineTo(518, 300);
  ctx.lineTo(596, 0);
  ctx.moveTo(642, 0);
  ctx.lineTo(538, 340);
  ctx.lineTo(516, 1024);
  ctx.stroke();

  // Gold tied waist sash
  ctx.fillStyle = "#eab636";
  ctx.fillRect(0, 610, 1024, 72);
  ctx.strokeStyle = "#100a08";
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 610, 1024, 72);

  // Crisp gold "DDD." monogram on viewer-right chest (character's left)
  ctx.fillStyle = "#f4cb54";
  ctx.strokeStyle = "#100a08";
  ctx.lineWidth = 8;
  ctx.font = "bold 82px Georgia, serif";
  ctx.textAlign = "center";
  ctx.strokeText("DDD.", 668, 468);
  ctx.fillText("DDD.", 668, 468);
  savePng("desi_robe.png", c);
}

// 5. Tippi's buckled cabaret corset (lifted plum-black so it NEVER crushes to void!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#261c38";
  ctx.fillRect(0, 0, 1024, 1024);

  // Upper plum-violet chest plumage above sweetheart neckline
  ctx.fillStyle = "#483a68";
  ctx.fillRect(0, 0, 1024, 210);
  ctx.fillStyle = "#1c1528";
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.lineTo(360, 210);
  ctx.quadraticCurveTo(440, 145, 512, 235);
  ctx.quadraticCurveTo(584, 145, 664, 210);
  ctx.lineTo(1024, 210);
  ctx.lineTo(1024, 1024);
  ctx.lineTo(0, 1024);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#0b0810";
  ctx.lineWidth = 10;
  ctx.stroke();

  // Highlighted violet corset boning
  ctx.strokeStyle = "#5a4682";
  ctx.lineWidth = 9;
  for (let x = 96; x < 1024; x += 104) {
    ctx.beginPath();
    ctx.moveTo(x, 220);
    ctx.lineTo(x, 960);
    ctx.stroke();
  }

  // 4 gleaming chrome straps & buckles down center front
  for (const by of [320, 480, 640, 800]) {
    ctx.fillStyle = "#130f1a";
    ctx.fillRect(350, by - 26, 324, 52);
    ctx.strokeStyle = "#6e5c94";
    ctx.lineWidth = 6;
    ctx.strokeRect(350, by - 26, 324, 52);
    ctx.strokeStyle = "#e6eef6";
    ctx.lineWidth = 12;
    ctx.strokeRect(476, by - 30, 72, 60);
    ctx.beginPath();
    ctx.moveTo(512, by - 30);
    ctx.lineTo(512, by + 30);
    ctx.stroke();
  }
  savePng("tippi_corset.png", c);
}

// 6. Bessie's shimmering purple sequined mini-dress (large graphic sequins, zero moiré + white heart tuft!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#622886";
  ctx.fillRect(0, 0, 1024, 1024);
  const rng = mkRng(606);
  // Larger bold 1930s graphic sequins (step=44 instead of 26 -> crisp, zero aliasing!)
  for (let y = 210; y < 1005; y += 44) {
    for (let x = (Math.floor(y / 44) % 2 === 0 ? 22 : 44); x < 1024; x += 44) {
      const bright = rng();
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fillStyle =
        bright > 0.80 ? "#e8bcff" : bright > 0.42 ? "#8f42bd" : "#431660";
      ctx.fill();
      ctx.strokeStyle = "#1c0929";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
  // Sleek charcoal-plum cat upper chest + iconic bold white heart tuft
  ctx.fillStyle = "#221e2e";
  ctx.fillRect(0, 0, 1024, 215);
  // Purple spaghetti straps
  ctx.fillStyle = "#7a34a6";
  ctx.fillRect(390, 0, 28, 225);
  ctx.fillRect(606, 0, 28, 225);
  // White heart tuft
  ctx.fillStyle = "#faf6ee";
  ctx.strokeStyle = "#100c12";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(512, 275);
  ctx.bezierCurveTo(428, 205, 428, 118, 512, 168);
  ctx.bezierCurveTo(596, 118, 596, 205, 512, 275);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  savePng("bessie_dress.png", c);
}

// 7. Harry's stained navy mechanic coveralls ("HARRY" reads cleanly left-to-right!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2b4166";
  ctx.fillRect(0, 0, 1024, 1024);
  addGouacheTexture(ctx, 1024, 1024, 707, 0.045);

  // Cream undershirt V at collar
  ctx.fillStyle = "#efe3c8";
  ctx.beginPath();
  ctx.moveTo(435, 0);
  ctx.lineTo(589, 0);
  ctx.lineTo(512, 175);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#101622";
  ctx.lineWidth = 10;
  ctx.stroke();

  // Center button placket
  ctx.beginPath();
  ctx.moveTo(512, 175);
  ctx.lineTo(512, 1024);
  ctx.stroke();
  for (const by of [280, 410, 540]) {
    ctx.beginPath();
    ctx.arc(512, by, 12, 0, Math.PI * 2);
    ctx.fillStyle = "#c0c8d2";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // "HARRY" white mechanic name patch (centered cleanly on viewer-right front chest — never clips to HARR!)
  ctx.fillStyle = "#f5ecd8";
  ctx.strokeStyle = "#110d0b";
  ctx.lineWidth = 9;
  ctx.fillRect(552, 276, 186, 82);
  ctx.strokeRect(552, 276, 186, 82);
  ctx.fillStyle = "#141010";
  ctx.font = "bold 48px monospace";
  ctx.textAlign = "center";
  ctx.fillText("HARRY", 645, 333);

  // Leather tool belt waist
  ctx.fillStyle = "#624028";
  ctx.fillRect(0, 675, 1024, 78);
  ctx.strokeStyle = "#0e0a08";
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 675, 1024, 78);
  ctx.fillStyle = "#c4ccd4";
  ctx.fillRect(470, 665, 84, 98);
  ctx.strokeRect(470, 665, 84, 98);

  // Authentic motor-oil grease smudges
  const rng = mkRng(708);
  for (let i = 0; i < 32; i++) {
    ctx.beginPath();
    ctx.ellipse(rng() * 1024, 210 + rng() * 760, 18 + rng() * 38, 12 + rng() * 24, rng() * 3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(18, 15, 14, 0.45)";
    ctx.fill();
  }
  savePng("harry_coveralls.png", c);
}

// 8. Harry's authentic bulldog fur (large bold patches, NOT tiny leopard dots!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#cf9a5a";
  ctx.fillRect(0, 0, 1024, 1024);
  const patches = [
    [220, 260, 110, 82, 0.3],
    [760, 320, 125, 88, -0.4],
    [480, 620, 105, 76, 0.2],
    [180, 740, 115, 92, -0.2],
    [820, 780, 95, 72, 0.5],
    [540, 200, 88, 66, -0.3],
  ];
  ctx.fillStyle = "#5c391e";
  ctx.strokeStyle = "#221208";
  ctx.lineWidth = 6;
  for (const [x, y, rx, ry, rot] of patches) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  addGouacheTexture(ctx, 1024, 1024, 710, 0.035);
  savePng("harry_fur.png", c);
}

// 9. Ivy's spotted great-horned owl feathers
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#98744c";
  ctx.fillRect(0, 0, 1024, 1024);
  for (let row = 0; row < 14; row++) {
    const y = row * 78;
    for (let col = 0; col < 12; col++) {
      const x = col * 92 + (row % 2 ? 46 : 0);
      ctx.beginPath();
      ctx.arc(x, y, 42, 0, Math.PI);
      ctx.fillStyle = (row + col) % 3 === 0 ? "#4d331d" : "#d8c29a";
      ctx.fill();
      ctx.strokeStyle = "#1b1109";
      ctx.lineWidth = 6;
      ctx.stroke();
    }
  }
  savePng("ivy_feathers.png", c);
}

// 10. Kewpie's mustard bowling shirt ("KEWPIE" reads cleanly left-to-right!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#dfa82a";
  ctx.fillRect(0, 0, 1024, 1024);
  addGouacheTexture(ctx, 1024, 1024, 909, 0.04);

  // Subtle vertical bowling stripes
  ctx.fillStyle = "rgba(154, 96, 14, 0.28)";
  for (let x = 44; x < 1024; x += 82) {
    ctx.fillRect(x, 0, 22, 1024);
  }

  // Burgundy collar V
  ctx.fillStyle = "#6c1d28";
  ctx.beginPath();
  ctx.moveTo(350, 0);
  ctx.lineTo(674, 0);
  ctx.lineTo(512, 220);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#120c0a";
  ctx.lineWidth = 10;
  ctx.stroke();

  // Center placket & buttons
  ctx.beginPath();
  ctx.moveTo(512, 220);
  ctx.lineTo(512, 1024);
  ctx.stroke();
  for (const by of [310, 460, 610, 760, 910]) {
    ctx.beginPath();
    ctx.arc(512, by, 15, 0, Math.PI * 2);
    ctx.fillStyle = "#f7f0da";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  // "KEWPIE" pocket (viewer-right chest)
  ctx.fillStyle = "#6c1d28";
  ctx.fillRect(576, 360, 168, 28);
  ctx.strokeRect(576, 360, 168, 128);
  ctx.fillStyle = "#5c141c";
  ctx.font = "bold 46px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("KEWPIE", 660, 342);
  savePng("kewpie_shirt.png", c);
}

// 11. Reduced-contrast vintage 1930s speakeasy checkerboard floor (zero moiré under H.264!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const cells = 6;
  const sz = 1024 / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? "#b8a68a" : "#282226";
      ctx.fillRect(col * sz, r * sz, sz, sz);
      ctx.strokeStyle = "#151010";
      ctx.lineWidth = 6;
      ctx.strokeRect(col * sz, r * sz, sz, sz);
    }
  }
  addGouacheTexture(ctx, 1024, 1024, 1111, 0.075);
  savePng("floor_checker.png", c);
}

// 12. Dark weathered timber floor planks
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const rng = mkRng(1212);
  const planks = 8;
  const ph = 1024 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = 60 + Math.floor(rng() * 28);
    ctx.fillStyle = `rgb(${shade + 26}, ${shade + 12}, ${shade - 4})`;
    ctx.fillRect(0, i * ph, 1024, ph);
    ctx.strokeStyle = "#180f0a";
    ctx.lineWidth = 7;
    ctx.strokeRect(0, i * ph, 1024, ph);
    for (let g = 0; g < 10; g++) {
      ctx.strokeStyle = `rgba(22, 12, 8, ${0.18 + rng() * 0.14})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, i * ph + rng() * ph);
      ctx.bezierCurveTo(320, i * ph + rng() * ph, 700, i * ph + rng() * ph, 1024, i * ph + rng() * ph);
      ctx.stroke();
    }
  }
  savePng("floor_wood.png", c);
}

// 13. Industrial riveted steel deck floor
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#363c46";
  ctx.fillRect(0, 0, 1024, 1024);
  const step = 256;
  for (let y = 0; y < 1024; y += step) {
    for (let x = 0; x < 1024; x += step) {
      ctx.strokeStyle = "#161a20";
      ctx.lineWidth = 10;
      ctx.strokeRect(x + 5, y + 5, step - 10, step - 10);
      for (const [rx, ry] of [
        [28, 28],
        [step - 28, 28],
        [28, step - 28],
        [step - 28, step - 28],
      ]) {
        ctx.beginPath();
        ctx.arc(x + rx, y + ry, 10, 0, Math.PI * 2);
        ctx.fillStyle = "#626e7e";
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#101318";
        ctx.stroke();
      }
    }
  }
  addGouacheTexture(ctx, 1024, 1024, 1313, 0.06);
  savePng("floor_metal.png", c);
}

// 14. NEW: Leaded 1930s Tiffany stained-glass lamp shade texture (Ivy)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const cols = 12;
  const rows = 6;
  const cw = 1024 / cols;
  const rh = 1024 / rows;
  const palette = ["#f2b838", "#3ec8b8", "#e86830", "#d83848", "#f6d868", "#2e9ca8"];
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = palette[(r * 3 + col) % palette.length];
      ctx.fillRect(col * cw, r * rh, cw, rh);
      // Inner stained glass glow
      ctx.fillStyle = "rgba(255,250,220,0.22)";
      ctx.fillRect(col * cw + 14, r * rh + 14, cw - 28, rh - 28);
      // Heavy black lead cames
      ctx.strokeStyle = "#120e0b";
      ctx.lineWidth = 14;
      ctx.strokeRect(col * cw, r * rh, cw, rh);
    }
  }
  // Scalloped emerald bottom border
  ctx.fillStyle = "#2eb89e";
  ctx.fillRect(0, 860, 1024, 164);
  ctx.strokeStyle = "#120e0b";
  ctx.lineWidth = 16;
  ctx.strokeRect(0, 860, 1024, 164);
  savePng("tiffany_lamp.png", c);
}

// 15. NEW: Hand-inked wooden "IMPORTS" wharf crate texture (Ivy)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#8a6238";
  ctx.fillRect(0, 0, 1024, 1024);
  addGouacheTexture(ctx, 1024, 1024, 1515, 0.06);
  // Horizontal planks
  ctx.strokeStyle = "#180f08";
  ctx.lineWidth = 10;
  for (let y = 0; y <= 1024; y += 170) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }
  // Outer crate frame & diagonal brace
  ctx.fillStyle = "#76502a";
  ctx.fillRect(0, 0, 1024, 105);
  ctx.fillRect(0, 919, 1024, 105);
  ctx.fillRect(0, 0, 105, 1024);
  ctx.fillRect(919, 0, 105, 1024);
  ctx.strokeRect(8, 8, 1008, 1008);
  ctx.strokeRect(105, 105, 814, 814);
  // Bold stenciled "IMPORTS"
  ctx.fillStyle = "#1b120a";
  ctx.font = "bold 138px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("IMPORTS", 512, 558);
  savePng("crate_imports.png", c);
}

// 16. NEW: "Bessie's BOUNCING BALLROOM" curved DJ booth panel (Bessie)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#3a1e2e";
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.strokeStyle = "#140910";
  ctx.lineWidth = 16;
  ctx.strokeRect(24, 24, 976, 976);
  ctx.strokeStyle = "#c9923a";
  ctx.lineWidth = 10;
  ctx.strokeRect(64, 64, 896, 896);
  ctx.fillStyle = "#f2c652";
  ctx.strokeStyle = "#12080e";
  ctx.lineWidth = 12;
  ctx.textAlign = "center";
  ctx.font = "italic bold 132px Georgia, serif";
  ctx.strokeText("Bessie's", 512, 340);
  ctx.fillText("Bessie's", 512, 340);
  ctx.font = "bold 110px Georgia, serif";
  ctx.strokeText("BOUNCING", 512, 540);
  ctx.fillText("BOUNCING", 512, 540);
  ctx.strokeText("BALLROOM", 512, 710);
  ctx.fillText("BALLROOM", 512, 710);
  savePng("bessie_dj_sign.png", c);
}

// 17. NEW: Classic cream bowling pin with twin crimson neck rings (Kewpie)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f2ead4";
  ctx.fillRect(0, 0, 1024, 1024);
  addGouacheTexture(ctx, 1024, 1024, 1717, 0.04);
  // Twin crimson stripes around pin neck (near top: v=0.68..0.82 -> y=180..330)
  ctx.fillStyle = "#c91c28";
  ctx.fillRect(0, 210, 1024, 46);
  ctx.fillRect(0, 286, 1024, 46);
  ctx.strokeStyle = "#160d0b";
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 210, 1024, 46);
  ctx.strokeRect(0, 286, 1024, 46);
  savePng("bowling_pin.png", c);
}

// 18. NEW (Round 3): Plain stained navy mechanic coveralls (NO text — prevents YRRAH sleeve/leg bleed!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2b4166";
  ctx.fillRect(0, 0, 1024, 1024);
  addGouacheTexture(ctx, 1024, 1024, 1818, 0.05);
  ctx.strokeStyle = "#162238";
  ctx.lineWidth = 8;
  for (const x of [256, 768]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1024);
    ctx.stroke();
  }
  const rng = mkRng(1819);
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.ellipse(rng() * 1024, rng() * 1024, 18 + rng() * 34, 12 + rng() * 22, rng() * 3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(18, 15, 14, 0.38)";
    ctx.fill();
  }
  savePng("harry_coveralls_plain.png", c);
}

// 19. NEW (Round 3): Plain teal silk smoking robe fabric (NO DDD. — prevents sleeve/skirt duplication!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#187684";
  ctx.fillRect(0, 0, 1024, 1024);
  addGouacheTexture(ctx, 1024, 1024, 1919, 0.05);
  // Gold front lapel hem strip only down skirt center
  ctx.fillStyle = "#eab636";
  ctx.fillRect(486, 0, 52, 1024);
  ctx.strokeStyle = "#100a08";
  ctx.lineWidth = 9;
  ctx.strokeRect(486, 0, 52, 1024);
  // Subtle silk drapery lines
  ctx.strokeStyle = "rgba(12, 46, 54, 0.35)";
  ctx.lineWidth = 6;
  for (const x of [160, 320, 700, 860]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 18, 512, x - 12, 1024);
    ctx.stroke();
  }
  savePng("desi_robe_plain.png", c);
}

// 20. NEW (Round 3): Wet 1930s moonlit alley cobblestones (Charlie!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1c222e";
  ctx.fillRect(0, 0, 1024, 1024);
  const rng = mkRng(2020);
  const rows = 10;
  const cols = 7;
  const rh = 1024 / rows;
  const cw = 1024 / cols;
  for (let r = 0; r < rows; r++) {
    const xOff = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 48 + Math.floor(rng() * 32);
      ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 22})`;
      ctx.strokeStyle = "#0e1218";
      ctx.lineWidth = 8;
      const x = col * cw + xOff + 4;
      const y = r * rh + 4;
      const w = cw - 8;
      const h = rh - 8;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 14);
      ctx.fill();
      ctx.stroke();
    }
  }
  addGouacheTexture(ctx, 1024, 1024, 2021, 0.06);
  savePng("floor_cobble.png", c);
}

// 21. NEW (Round 3): Tar-and-gravel 1930s urban rooftop surface (Desi!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2d323e";
  ctx.fillRect(0, 0, 1024, 1024);
  // Tar paper seams
  ctx.strokeStyle = "#161a24";
  ctx.lineWidth = 9;
  for (let y = 0; y < 1024; y += 256) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }
  const rng = mkRng(2121);
  for (let i = 0; i < 1400; i++) {
    const shade = 34 + Math.floor(rng() * 44);
    ctx.fillStyle = `rgba(${shade}, ${shade + 6}, ${shade + 14}, 0.45)`;
    ctx.fillRect(rng() * 1024, rng() * 1024, 4 + rng() * 8, 4 + rng() * 8);
  }
  addGouacheTexture(ctx, 1024, 1024, 2122, 0.05);
  savePng("floor_roof.png", c);
}

// 22. NEW (Round 3): Weathered dark brick rooftop parapet & trim (Desi!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#221a1c";
  ctx.fillRect(0, 0, 1024, 1024);
  const rng = mkRng(2222);
  const rows = 12;
  const cols = 6;
  const rh = 1024 / rows;
  const cw = 1024 / cols;
  for (let r = 0; r < rows; r++) {
    const xOff = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 52 + Math.floor(rng() * 26);
      ctx.fillStyle = `rgb(${shade + 22}, ${shade - 4}, ${shade - 8})`;
      ctx.fillRect(col * cw + xOff + 4, r * rh + 4, cw - 8, rh - 8);
      ctx.strokeStyle = "#120c0e";
      ctx.lineWidth = 6;
      ctx.strokeRect(col * cw + xOff + 4, r * rh + 4, cw - 8, rh - 8);
    }
  }
  // Stone coping cap along top edge
  ctx.fillStyle = "#565a68";
  ctx.fillRect(0, 0, 1024, 92);
  ctx.strokeStyle = "#120f14";
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 0, 1024, 92);
  savePng("roof_brick.png", c);
}

// 23. NEW (Round 3): Hand-inked dark oak stave barrel texture (Bertie & Charlie chop block!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const rng = mkRng(2323);
  const staves = 10;
  const sw = 1024 / staves;
  for (let i = 0; i < staves; i++) {
    const shade = 68 + Math.floor(rng() * 26);
    ctx.fillStyle = `rgb(${shade + 32}, ${shade + 4}, ${shade - 26})`;
    ctx.fillRect(i * sw, 0, sw, 1024);
    ctx.strokeStyle = "#1a0e08";
    ctx.lineWidth = 8;
    ctx.strokeRect(i * sw, 0, sw, 1024);
    for (let g = 0; g < 6; g++) {
      ctx.strokeStyle = `rgba(26, 12, 6, ${0.22 + rng() * 0.14})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const gx = i * sw + 10 + rng() * (sw - 20);
      ctx.moveTo(gx, 0);
      ctx.quadraticCurveTo(gx + (rng() - 0.5) * 16, 512, gx, 1024);
      ctx.stroke();
    }
  }
  savePng("barrel_oak.png", c);
}

console.log(`ok generated 23 hand-inked 1024x1024 UV textures in ${outDir}`);
