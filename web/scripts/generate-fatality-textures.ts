/**
 * Generates crisp 1024x1024 hand-inked 1930s UV textures for the Blender fatality pipeline
 * (Sonny's bowling shirt, all 8 boss costumes/patterns, floors, and blood splatters).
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

// Deterministic PRNG for brushstroke/speckle texture
function mkRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addPaperBrushNoise(
  ctx: SKRSContext2D,
  w: number,
  h: number,
  seed: number,
  alpha = 0.055,
) {
  const rng = mkRng(seed);
  for (let i = 0; i < 900; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rw = 12 + rng() * 64;
    const rh = 2 + rng() * 6;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,248,230,${alpha})` : `rgba(20,12,8,${alpha})`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rng() - 0.5) * 0.6);
    ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
    ctx.restore();
  }
}

// 1. Sonny's cream bowling shirt with burgundy piping, placket, buttons, pocket & "Sonny" script
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f2e7ce";
  ctx.fillRect(0, 0, 1024, 1024);
  addPaperBrushNoise(ctx, 1024, 1024, 101, 0.045);

  // Subtle hand-inked vertical fold lines
  ctx.strokeStyle = "rgba(45, 28, 22, 0.28)";
  ctx.lineWidth = 4;
  for (const x of [180, 340, 680, 840]) {
    ctx.beginPath();
    ctx.moveTo(x, 120);
    ctx.quadraticCurveTo(x + 12, 520, x - 6, 940);
    ctx.stroke();
  }

  // Front center placket & buttons (front of cylinder maps around u=0.5, x=512)
  ctx.strokeStyle = "#140e0b";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(494, 180);
  ctx.lineTo(494, 980);
  ctx.moveTo(530, 180);
  ctx.lineTo(530, 980);
  ctx.stroke();

  // Burgundy collar V trim at top
  ctx.fillStyle = "#6c1f2c";
  ctx.fillRect(0, 0, 1024, 150);
  ctx.strokeStyle = "#140e0b";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.lineTo(430, 150);
  ctx.lineTo(512, 260);
  ctx.lineTo(594, 150);
  ctx.lineTo(1024, 150);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(430, 150);
  ctx.lineTo(512, 260);
  ctx.lineTo(594, 150);
  ctx.closePath();
  ctx.fillStyle = "#6c1f2c";
  ctx.fill();
  ctx.stroke();

  // Buttons along placket
  for (const by of [320, 450, 580, 710, 840]) {
    ctx.beginPath();
    ctx.arc(512, by, 13, 0, Math.PI * 2);
    ctx.fillStyle = "#e4d2b4";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#140e0b";
    ctx.stroke();
  }

  // Left chest pocket + "Sonny" vintage script (viewer's right side of Sonny's chest -> x=585..720)
  ctx.fillStyle = "#efe2c4";
  ctx.strokeStyle = "#140e0b";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(575, 360);
  ctx.lineTo(710, 360);
  ctx.lineTo(710, 470);
  ctx.quadraticCurveTo(642, 500, 575, 470);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Burgundy pocket piping
  ctx.fillStyle = "#6c1f2c";
  ctx.fillRect(577, 362, 131, 22);
  ctx.strokeRect(577, 362, 131, 22);

  // "Sonny" script above pocket
  ctx.fillStyle = "#2b161a";
  ctx.font = "italic bold 52px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("Sonny", 642, 342);

  // Burgundy suspenders running down front & back
  for (const sx of [380, 644, 120, 904]) {
    ctx.fillStyle = "#6e1c2a";
    ctx.fillRect(sx - 18, 120, 36, 904);
    ctx.strokeStyle = "#140e0b";
    ctx.lineWidth = 6;
    ctx.strokeRect(sx - 18, 120, 36, 904);
    // Brass buckle
    ctx.fillStyle = "#d9a944";
    ctx.fillRect(sx - 22, 680, 44, 28);
    ctx.strokeRect(sx - 22, 680, 44, 28);
  }

  savePng("sonny_shirt.png", c);
}

// 2. Bertie's pinstripe bartender vest + white shirt V + bowtie + cream apron bottom
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1b1a22";
  ctx.fillRect(0, 0, 1024, 1024);
  addPaperBrushNoise(ctx, 1024, 1024, 202, 0.04);

  // Crisp ivory vertical pinstripes
  ctx.strokeStyle = "#dcd3be";
  ctx.lineWidth = 5;
  for (let x = 24; x < 1024; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 780);
    ctx.stroke();
  }

  // White dress shirt V at front collar (u=0.5 -> x=512)
  ctx.fillStyle = "#f4ebd7";
  ctx.beginPath();
  ctx.moveTo(410, 0);
  ctx.lineTo(614, 0);
  ctx.lineTo(512, 310);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#0e0a08";
  ctx.stroke();

  // Vest center seam + brass buttons
  ctx.beginPath();
  ctx.moveTo(512, 310);
  ctx.lineTo(512, 760);
  ctx.stroke();
  for (const by of [380, 480, 580, 680]) {
    ctx.beginPath();
    ctx.arc(512, by, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#d9a944";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#0e0a08";
    ctx.stroke();
  }

  // Cream bartender apron lower section (y=740..1024)
  ctx.fillStyle = "#f0e6d0";
  ctx.fillRect(0, 740, 1024, 284);
  ctx.fillStyle = "#dfd2b7";
  ctx.fillRect(0, 740, 1024, 34);
  ctx.strokeStyle = "#0e0a08";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 740);
  ctx.lineTo(1024, 740);
  ctx.moveTo(0, 774);
  ctx.lineTo(1024, 774);
  ctx.stroke();
  addPaperBrushNoise(ctx, 1024, 284, 203, 0.04);
  savePng("bertie_vest.png", c);
}

// 3. Charlie's crimson crab shell texture
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, "#d82e1e");
  grad.addColorStop(0.68, "#b82014");
  grad.addColorStop(0.74, "#f4e1b8");
  grad.addColorStop(1, "#e8cfa0");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);
  const rng = mkRng(303);
  for (let i = 0; i < 220; i++) {
    ctx.beginPath();
    ctx.arc(rng() * 1024, rng() * 700, 4 + rng() * 14, 0, Math.PI * 2);
    ctx.fillStyle = rng() > 0.5 ? "rgba(255,140,60,0.22)" : "rgba(70,8,6,0.2)";
    ctx.fill();
  }
  addPaperBrushNoise(ctx, 1024, 1024, 304, 0.04);
  savePng("charlie_shell.png", c);
}

// 4. Desi's teal silk smoking robe with gold trim & "DDD." monogram
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#166d7a";
  ctx.fillRect(0, 0, 1024, 1024);
  addPaperBrushNoise(ctx, 1024, 1024, 404, 0.05);

  // Gold robe lapel & wrap diagonal
  ctx.strokeStyle = "#e8b434";
  ctx.lineWidth = 42;
  ctx.beginPath();
  ctx.moveTo(410, 0);
  ctx.lineTo(540, 560);
  ctx.lineTo(490, 1024);
  ctx.stroke();
  ctx.strokeStyle = "#0e0a08";
  ctx.lineWidth = 8;
  ctx.stroke();

  // Gold sash belt around waist (y=580..650)
  ctx.fillStyle = "#e8b434";
  ctx.fillRect(0, 580, 1024, 68);
  ctx.strokeStyle = "#0e0a08";
  ctx.lineWidth = 9;
  ctx.strokeRect(0, 580, 1024, 68);

  // "DDD." gold monogram on chest
  ctx.fillStyle = "#f2c64b";
  ctx.strokeStyle = "#0e0a08";
  ctx.lineWidth = 6;
  ctx.font = "bold 76px Georgia, serif";
  ctx.textAlign = "center";
  ctx.strokeText("DDD.", 665, 420);
  ctx.fillText("DDD.", 665, 420);
  savePng("desi_robe.png", c);
}

// 5. Tippi's buckled cabaret leather corset
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#16121e";
  ctx.fillRect(0, 0, 1024, 1024);
  // Subtle midnight-violet glossy boning ribs
  ctx.strokeStyle = "#3a2d54";
  ctx.lineWidth = 8;
  for (let x = 80; x < 1024; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 80);
    ctx.lineTo(x, 940);
    ctx.stroke();
  }
  // 4 silver leather straps & buckles across front (x=512)
  for (const by of [280, 440, 600, 760]) {
    ctx.fillStyle = "#0b090e";
    ctx.fillRect(360, by - 24, 304, 48);
    ctx.strokeStyle = "#524666";
    ctx.lineWidth = 5;
    ctx.strokeRect(360, by - 24, 304, 48);
    // Chrome buckle
    ctx.strokeStyle = "#d8e0e8";
    ctx.lineWidth = 10;
    ctx.strokeRect(482, by - 26, 60, 52);
    ctx.beginPath();
    ctx.moveTo(512, by - 26);
    ctx.lineTo(512, by + 26);
    ctx.stroke();
  }
  savePng("tippi_corset.png", c);
}

// 6. Bessie's shimmering purple sequined cocktail dress + white heart chest tuft
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#5b2478";
  ctx.fillRect(0, 0, 1024, 1024);
  const rng = mkRng(606);
  for (let y = 160; y < 1010; y += 26) {
    for (let x = (y % 52 === 0 ? 12 : 24); x < 1024; x += 26) {
      const bright = rng();
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fillStyle =
        bright > 0.82 ? "#e4b6ff" : bright > 0.45 ? "#8b3fb4" : "#3f1458";
      ctx.fill();
      ctx.strokeStyle = "#1b0826";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // Black cat upper chest + iconic white heart tuft at top front
  ctx.fillStyle = "#14121a";
  ctx.fillRect(0, 0, 1024, 210);
  ctx.fillStyle = "#f7f3eb";
  ctx.strokeStyle = "#0d090a";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(512, 235);
  ctx.bezierCurveTo(445, 185, 445, 115, 512, 152);
  ctx.bezierCurveTo(579, 115, 579, 185, 512, 235);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  savePng("bessie_dress.png", c);
}

// 7. Harry's stained navy mechanic coveralls with "HARRY" name patch + grease splatters
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#263858";
  ctx.fillRect(0, 0, 1024, 1024);
  addPaperBrushNoise(ctx, 1024, 1024, 707, 0.05);

  // Center zipper & stitched seams
  ctx.strokeStyle = "#101622";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(512, 120);
  ctx.lineTo(512, 1024);
  ctx.stroke();

  // "HARRY" white rectangular mechanic name tape on chest
  ctx.fillStyle = "#f4ebd7";
  ctx.strokeStyle = "#110d0b";
  ctx.lineWidth = 8;
  ctx.fillRect(566, 300, 178, 72);
  ctx.strokeRect(566, 300, 178, 72);
  ctx.fillStyle = "#141010";
  ctx.font = "bold 44px monospace";
  ctx.textAlign = "center";
  ctx.fillText("HARRY", 655, 352);

  // Leather tool belt across waist (y=680..750)
  ctx.fillStyle = "#5a3d28";
  ctx.fillRect(0, 680, 1024, 74);
  ctx.strokeStyle = "#0e0a08";
  ctx.lineWidth = 9;
  ctx.strokeRect(0, 680, 1024, 74);
  // Steel buckle
  ctx.fillStyle = "#b8c0c8";
  ctx.fillRect(474, 672, 76, 90);
  ctx.strokeRect(474, 672, 76, 90);

  // Dark grease oil stains
  const rng = mkRng(708);
  for (let i = 0; i < 45; i++) {
    ctx.beginPath();
    ctx.ellipse(rng() * 1024, 180 + rng() * 800, 12 + rng() * 34, 8 + rng() * 22, rng() * 3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(18, 16, 14, 0.42)";
    ctx.fill();
  }
  savePng("harry_coveralls.png", c);
}

// 8. Harry's spotted tan bulldog fur
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#c89458";
  ctx.fillRect(0, 0, 1024, 1024);
  const rng = mkRng(709);
  for (let i = 0; i < 55; i++) {
    ctx.beginPath();
    ctx.ellipse(rng() * 1024, rng() * 1024, 18 + rng() * 48, 14 + rng() * 36, rng() * 3, 0, Math.PI * 2);
    ctx.fillStyle = "#5e3c22";
    ctx.fill();
  }
  addPaperBrushNoise(ctx, 1024, 1024, 710, 0.04);
  savePng("harry_fur.png", c);
}

// 9. Ivy's spotted great-horned owl feathers + silver evening gown
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#8d6b46";
  ctx.fillRect(0, 0, 1024, 1024);
  for (let row = 0; row < 20; row++) {
    const y = row * 54;
    for (let col = 0; col < 16; col++) {
      const x = col * 68 + (row % 2 ? 34 : 0);
      ctx.beginPath();
      ctx.arc(x, y, 30, 0, Math.PI);
      ctx.fillStyle = (row + col) % 3 === 0 ? "#4a321d" : "#cfb992";
      ctx.fill();
      ctx.strokeStyle = "#1c120a";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
  savePng("ivy_feathers.png", c);
}

// 10. Kewpie's mustard bowling shirt with "KEWPIE" lettering, vertical stripes & ripped tuxedo lapel
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#d9a426";
  ctx.fillRect(0, 0, 1024, 1024);
  addPaperBrushNoise(ctx, 1024, 1024, 909, 0.045);

  // Subtle darker gold bowling stripes
  ctx.fillStyle = "rgba(150, 96, 14, 0.28)";
  for (let x = 40; x < 1024; x += 72) {
    ctx.fillRect(x, 0, 18, 1024);
  }

  // Ripped cream tuxedo jacket flanking sides (left & right of center)
  ctx.fillStyle = "#f2ebda";
  ctx.fillRect(0, 0, 290, 1024);
  ctx.fillRect(734, 0, 290, 1024);
  ctx.strokeStyle = "#120c0a";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(290, 0);
  ctx.lineTo(310, 280);
  ctx.lineTo(270, 560);
  ctx.lineTo(320, 820);
  ctx.lineTo(285, 1024);
  ctx.moveTo(734, 0);
  ctx.lineTo(714, 280);
  ctx.lineTo(754, 560);
  ctx.lineTo(704, 820);
  ctx.lineTo(738, 1024);
  ctx.stroke();

  // Burgundy collar & buttons
  ctx.fillStyle = "#6c1e28";
  ctx.fillRect(290, 0, 444, 130);
  ctx.strokeRect(290, 0, 444, 130);
  for (const by of [280, 430, 580, 730, 880]) {
    ctx.beginPath();
    ctx.arc(512, by, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#f6efd8";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#120c0a";
    ctx.stroke();
  }

  // "KEWPIE" pocket lettering
  ctx.fillStyle = "#6c1e28";
  ctx.fillRect(560, 310, 135, 22);
  ctx.strokeRect(560, 310, 135, 105);
  ctx.fillStyle = "#5c141c";
  ctx.font = "bold 36px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("KEWPIE", 627, 296);
  savePng("kewpie_shirt.png", c);
}

// 11. Vintage 1930s speakeasy checkerboard floor (glossy tile + worn ink grout)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const cells = 8;
  const sz = 1024 / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? "#e6d8bc" : "#181416";
      ctx.fillRect(col * sz, r * sz, sz, sz);
      ctx.strokeStyle = "#0b0807";
      ctx.lineWidth = 4;
      ctx.strokeRect(col * sz, r * sz, sz, sz);
    }
  }
  addPaperBrushNoise(ctx, 1024, 1024, 1111, 0.06);
  savePng("floor_checker.png", c);
}

// 12. Dark weathered timber floor planks
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  const rng = mkRng(1212);
  const planks = 10;
  const ph = 1024 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = 44 + Math.floor(rng() * 24);
    ctx.fillStyle = `rgb(${shade + 20}, ${shade + 8}, ${shade - 4})`;
    ctx.fillRect(0, i * ph, 1024, ph);
    ctx.strokeStyle = "#140c08";
    ctx.lineWidth = 5;
    ctx.strokeRect(0, i * ph, 1024, ph);
    for (let g = 0; g < 12; g++) {
      ctx.strokeStyle = `rgba(18, 10, 6, ${0.14 + rng() * 0.14})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, i * ph + rng() * ph);
      ctx.bezierCurveTo(320, i * ph + rng() * ph, 700, i * ph + rng() * ph, 1024, i * ph + rng() * ph);
      ctx.stroke();
    }
  }
  savePng("floor_wood.png", c);
}

// 13. Industrial riveted steel deck floor (chop-shop / yacht engine room)
{
  const c = createCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2b3038";
  ctx.fillRect(0, 0, 1024, 1024);
  const step = 256;
  for (let y = 0; y < 1024; y += step) {
    for (let x = 0; x < 1024; x += step) {
      ctx.strokeStyle = "#12151a";
      ctx.lineWidth = 8;
      ctx.strokeRect(x + 4, y + 4, step - 8, step - 8);
      for (const [rx, ry] of [
        [24, 24],
        [step - 24, 24],
        [24, step - 24],
        [step - 24, step - 24],
      ]) {
        ctx.beginPath();
        ctx.arc(x + rx, y + ry, 9, 0, Math.PI * 2);
        ctx.fillStyle = "#56606e";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#0e1014";
        ctx.stroke();
      }
    }
  }
  addPaperBrushNoise(ctx, 1024, 1024, 1313, 0.06);
  savePng("floor_metal.png", c);
}

console.log(`ok generated 13 hand-inked 1024x1024 UV textures in ${outDir}`);
