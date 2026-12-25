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

  // Burgundy bowling camp collar: open cream V-neck flanked by TWO turned-down burgundy lapel wings (ZERO V-bandana!)
  ctx.fillStyle = "#6e1c2b";
  ctx.fillRect(0, 0, 1024, 105);
  // Open cream collar V at front center
  ctx.fillStyle = "#f2e5c6";
  ctx.beginPath();
  ctx.moveTo(440, 0);
  ctx.lineTo(584, 0);
  ctx.lineTo(512, 185);
  ctx.closePath();
  ctx.fill();
  // Left & right turned-down burgundy camp-collar lapel points pointing OUTWARD
  ctx.fillStyle = "#6e1c2b";
  ctx.strokeStyle = "#140c09";
  ctx.lineWidth = 10;
  // Viewer-left lapel wing
  ctx.beginPath();
  ctx.moveTo(350, 95);
  ctx.lineTo(445, 78);
  ctx.lineTo(506, 185);
  ctx.lineTo(418, 222);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Viewer-right lapel wing
  ctx.beginPath();
  ctx.moveTo(674, 95);
  ctx.lineTo(579, 78);
  ctx.lineTo(518, 185);
  ctx.lineTo(606, 222);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Collar bottom ink seam
  ctx.beginPath();
  ctx.moveTo(0, 105);
  ctx.lineTo(350, 105);
  ctx.moveTo(674, 105);
  ctx.lineTo(1024, 105);
  ctx.stroke();

  // Cream buttons
  for (const by of [250, 395, 540, 685, 830]) {
    ctx.beginPath();
    ctx.arc(512, by, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#e6d4b2";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#140c09";
    ctx.stroke();
  }

  // Left chest pocket positioned cleanly on FRONT-RIGHT chest (x=538..654) so ALL 5 letters of "Sonny" NEVER wrap or clip!
  ctx.fillStyle = "#efe0be";
  ctx.strokeStyle = "#140c09";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(542, 412);
  ctx.lineTo(656, 412);
  ctx.lineTo(656, 526);
  ctx.quadraticCurveTo(599, 558, 542, 526);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Burgundy pocket piping
  ctx.fillStyle = "#6e1c2b";
  ctx.fillRect(544, 414, 110, 22);
  ctx.strokeRect(544, 414, 110, 22);

  // "Sonny" vintage script centered cleanly at x=599 (100% visible in f2 close-ups & f11 finales!)
  ctx.fillStyle = "#241014";
  ctx.font = "italic bold 44px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("Sonny", 599, 390);

  // Charcoal-burgundy suspenders front & back (pushed clearly outside pocket!)
  for (const sx of [388, 696, 125, 899]) {
    ctx.fillStyle = "#521926";
    ctx.fillRect(sx - 18, 95, 36, 929);
    ctx.strokeStyle = "#120a08";
    ctx.lineWidth = 7;
    ctx.strokeRect(sx - 18, 95, 36, 929);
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

  // "KEWPIE" pocket centered cleanly on front chest between lapels (all 6 letters always readable!)
  ctx.fillStyle = "#6c1d28";
  ctx.fillRect(542, 366, 134, 24);
  ctx.strokeRect(542, 366, 134, 110);
  ctx.fillStyle = "#481016";
  ctx.font = "bold 38px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("KEWPIE", 609, 348);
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

// 14. ROUND 4B: Authentic Art Nouveau leaded purple-wisteria & amber/bronze Tiffany stained-glass lamp shade (Ivy — NOVEL.md:1235, zero beach ball!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  // Deep leaded plum-violet stained glass base (100% Art Nouveau purple wisteria — ZERO rainbow beach-ball tiles!)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 1024);
  bgGrad.addColorStop(0, "#2f1448");
  bgGrad.addColorStop(0.45, "#5c258a");
  bgGrad.addColorStop(0.85, "#3a1b5c");
  bgGrad.addColorStop(1, "#26123c");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  const rng = mkRng(1414);
  // Top antique bronze filigree crown + leafy dark-sage wisteria canopy
  ctx.fillStyle = "#3a2818";
  ctx.fillRect(0, 0, 1024, 88);
  ctx.strokeStyle = "#120c08";
  ctx.lineWidth = 14;
  ctx.strokeRect(0, 0, 1024, 88);

  // Subtle dark olive-emerald leaded foliage vines strictly at top canopy
  const leafColors = ["#2c5a3e", "#3a6e4c", "#234a34"];
  for (let i = 0; i < 28; i++) {
    ctx.beginPath();
    ctx.ellipse(i * 38 + 18, 128 + (i % 3) * 26, 26, 16, (i % 2 ? 0.35 : -0.35), 0, Math.PI * 2);
    ctx.fillStyle = leafColors[i % leafColors.length];
    ctx.fill();
    ctx.strokeStyle = "#140e0a";
    ctx.lineWidth = 8;
    ctx.stroke();
  }

  // Full-height hanging Art Nouveau PURPLE WISTERIA blossom clusters (lilac, violet, royal purple, orchid, soft lavender!)
  const wisteriaColors = ["#a858e8", "#7a32ba", "#d092ff", "#5c2290", "#be72f4", "#e6c0ff", "#8c3ed0"];
  for (let cluster = 0; cluster < 14; cluster++) {
    const cx = cluster * 74 + 36;
    const clLen = 640 + (cluster % 3) * 90;
    for (let py = 145; py < Math.min(910, 145 + clLen); py += 42) {
      const spread = (1.0 - (py - 145) / (clLen + 100)) * 36 + 14;
      for (const dx of [-spread * 0.52, 0, spread * 0.52]) {
        ctx.beginPath();
        ctx.ellipse(cx + dx, py, 21, 27, dx * 0.015, 0, Math.PI * 2);
        ctx.fillStyle = wisteriaColors[Math.floor(rng() * wisteriaColors.length)];
        ctx.fill();
        ctx.strokeStyle = "#16100c";
        ctx.lineWidth = 9;
        ctx.stroke();
      }
    }
  }

  // Scalloped antique bronze bottom edging
  ctx.fillStyle = "#4c3620";
  ctx.fillRect(0, 920, 1024, 104);
  ctx.strokeStyle = "#100a06";
  ctx.lineWidth = 14;
  ctx.strokeRect(0, 920, 1024, 104);
  for (let sx = 32; sx < 1024; sx += 64) {
    ctx.beginPath();
    ctx.arc(sx, 972, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#b88a42";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.stroke();
  }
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

// 24. NEW (Round 4): Bessie's plain shimmering purple sequined skirt (ZERO duplicate heart on lower waist!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#622886";
  ctx.fillRect(0, 0, 1024, 1024);
  const rng = mkRng(2424);
  for (let y = 22; y < 1010; y += 44) {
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
  // Subtle jagged sequin fringe trim at very bottom hem
  ctx.fillStyle = "#2c0d42";
  ctx.fillRect(0, 965, 1024, 59);
  savePng("bessie_dress_plain.png", c);
}

// 25. NEW (Round 4): Warm amber-ivory 1930s speakeasy checkerboard floor (matches Bertie's backdrop!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const cells = 6;
  const sz = 1024 / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? "#c8b08a" : "#2b201c";
      ctx.fillRect(col * sz, r * sz, sz, sz);
      ctx.strokeStyle = "#16100e";
      ctx.lineWidth = 6;
      ctx.strokeRect(col * sz, r * sz, sz, sz);
    }
  }
  addGouacheTexture(ctx, 1024, 1024, 2525, 0.075);
  savePng("floor_checker_warm.png", c);
}

// 26. NEW (Round 4): Plum & warm-cream Art Deco ballroom checkerboard floor (matches Bessie's backdrop!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const cells = 6;
  const sz = 1024 / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? "#b89c8e" : "#3a223e";
      ctx.fillRect(col * sz, r * sz, sz, sz);
      ctx.strokeStyle = "#1a0e20";
      ctx.lineWidth = 6;
      ctx.strokeRect(col * sz, r * sz, sz, sz);
    }
  }
  addGouacheTexture(ctx, 1024, 1024, 2626, 0.07);
  savePng("floor_checker_plum.png", c);
}

// 27. ROUND 4B: Sonny's frayed faded-burgundy ball-shining towel (GDD.md:27, NOVEL.md:177 — rich oxblood cloth with subtle blood wipe!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#7c1e2e";
  ctx.fillRect(0, 0, 1024, 1024);
  // Subtle woven cream hem stripes along edges (NOT white snowball!)
  ctx.fillStyle = "#d8c49e";
  for (const y of [120, 168, 840, 888]) {
    ctx.fillRect(0, y, 1024, 24);
    ctx.strokeStyle = "#1a080c";
    ctx.lineWidth = 6;
    ctx.strokeRect(0, y, 1024, 24);
  }
  // Crosshatch 1930s hand-inked cloth folds (matching sonny-color-turnaround.jpeg!)
  ctx.strokeStyle = "#24080e";
  ctx.lineWidth = 7;
  for (const x of [220, 480, 740]) {
    ctx.beginPath();
    ctx.moveTo(x, 60);
    ctx.quadraticCurveTo(x + 22, 512, x - 14, 960);
    ctx.stroke();
  }
  // Dark crimson cheek-wipe smudge
  ctx.fillStyle = "#48060c";
  ctx.beginPath();
  ctx.ellipse(520, 500, 150, 95, 0.2, 0, Math.PI * 2);
  ctx.fill();
  addGouacheTexture(ctx, 1024, 1024, 2727, 0.055);
  savePng("sonny_wipe_rag.png", c);
}

// 28. NEW (Round 4B): Galvanized corrugated industrial metal TRASH CAN texture (Bertie — NOVEL.md:245-267!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#7a8490";
  ctx.fillRect(0, 0, 1024, 1024);
  // Vertical corrugated steel flutes
  const flutes = 20;
  const fw = 1024 / flutes;
  for (let i = 0; i < flutes; i++) {
    const x = i * fw;
    const g = ctx.createLinearGradient(x, 0, x + fw, 0);
    g.addColorStop(0.0, "#4c545e");
    g.addColorStop(0.35, "#9ea8b4");
    g.addColorStop(0.70, "#68727e");
    g.addColorStop(1.0, "#3d444e");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, fw, 1024);
    ctx.strokeStyle = "#161a20";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1024);
    ctx.stroke();
  }
  // Horizontal reinforcement bands & heavy rolled top rim
  for (const [ry, rh] of [[0, 78], [460, 48], [946, 78]]) {
    ctx.fillStyle = "#5d6672";
    ctx.fillRect(0, ry, 1024, rh);
    ctx.strokeStyle = "#12161c";
    ctx.lineWidth = 9;
    ctx.strokeRect(0, ry, 1024, rh);
  }
  // Alley grime & dent scuff marks
  const rng = mkRng(2828);
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = rng() > 0.4 ? "rgba(28, 32, 36, 0.32)" : "rgba(180, 192, 204, 0.25)";
    ctx.beginPath();
    ctx.ellipse(rng() * 1024, 100 + rng() * 820, 18 + rng() * 54, 10 + rng() * 26, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  addGouacheTexture(ctx, 1024, 1024, 2829, 0.05);
  savePng("trash_can_metal.png", c);
}

// 29. NEW (Round 4B): Harry's deli-meat / poker-chip cross-section cap (NOVEL.md:1155, GDD.md:299!)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#981622";
  ctx.fillRect(0, 0, 1024, 1024);
  // Outer coverall navy fabric rim
  ctx.strokeStyle = "#263a5c";
  ctx.lineWidth = 84;
  ctx.beginPath();
  ctx.arc(512, 512, 470, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#12080a";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(512, 512, 428, 0, Math.PI * 2);
  ctx.stroke();
  // Marbled red meat & darker arterial rings
  ctx.fillStyle = "#b8202c";
  ctx.beginPath();
  ctx.arc(512, 512, 418, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7c101a";
  ctx.beginPath();
  ctx.arc(440, 460, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(610, 560, 150, 0, Math.PI * 2);
  ctx.fill();
  // Iconic cartoon central white spine vertebra bone!
  ctx.fillStyle = "#f2e6cc";
  ctx.strokeStyle = "#160a0a";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(512, 512, 112, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#6e1018";
  ctx.beginPath();
  ctx.arc(512, 512, 34, 0, Math.PI * 2);
  ctx.fill();
  savePng("harry_slice_meat.png", c);
}

console.log(`ok generated 29 hand-inked 1024x1024 UV textures in ${outDir}`);
