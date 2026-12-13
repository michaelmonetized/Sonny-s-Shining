/**
 * Canonical rubber-hose code rigs for all 8 ensemble enemy classes traced from
 * art/reference/ensemble-characters.jpeg (4 px ink contour, 2 px interior lines, flat cel color).
 * Local coords: y up from soles, x centred, 400 units tall.
 */
import type { EnemyKind } from "../data/types";
import { blobPath, ellipsePath, flat, hose, inked, line, type Ctx } from "./ink";
import { INK } from "./palette";
import { drawWaitress, type WaitressPose } from "./waitress";

export interface EnemyDraw {
  kind: EnemyKind;
  id: number;
  view: "front" | "back" | "side";
  dir: 1 | -1;
  pose: WaitressPose;
  phase: number;
  t: number;
  time: number;
  height: number;
  hitFlash?: number;
  recoilDir?: 1 | -1;
}

const H = 400;

function eyeDot(ctx: Ctx, x: number, y: number, look: number, iw: number, glow?: string) {
  if (glow) {
    inked(ctx, (c) => ellipsePath(c, x, y, 10, 7), glow, iw);
    return;
  }
  inked(ctx, (c) => ellipsePath(c, x, y, 10, 14), "#fbf8f0", iw * 0.8);
  flat(ctx, (c) => ellipsePath(c, x + look * 3, y - 1, 5.5, 9), INK);
}

interface RigSpec {
  fur: string;
  furShade: string;
  muzzle: string;
  coat: string;
  coatShade: string;
  pants: string;
  glove: string;
  bulk: number;
  species: "rat" | "raccoon" | "cat" | "pigeon" | "patron" | "gorilla" | "hyena" | "walrus" | "penguin";
}

function specFor(kind: EnemyKind, id: number): RigSpec {
  switch (kind) {
    case "kitchen":
      return { fur: "#8d8a8e", furShade: "#68656a", muzzle: "#d8c9b8", coat: "#f6f2e7", coatShade: "#dbd4c4", pants: "#6b6e78", glove: "#f6f2e7", bulk: 0.92, species: "rat" };
    case "tenant": {
      const v = id % 3;
      if (v === 0) return { fur: "#82858c", furShade: "#585b62", muzzle: "#e8e3d8", coat: "#e8eef2", coatShade: "#c3d0db", pants: "#c3d0db", glove: "#82858c", bulk: 1.0, species: "raccoon" };
      if (v === 1) return { fur: "#b88a44", furShade: "#8c632b", muzzle: "#e8d2a6", coat: "#8fa8c2", coatShade: "#e8ecee", pants: "#8fa8c2", glove: "#b88a44", bulk: 0.96, species: "cat" };
      return { fur: "#7b8494", furShade: "#586070", muzzle: "#d0d4dc", coat: "#a67ca0", coatShade: "#7c5878", pants: "#6a7486", glove: "#7b8494", bulk: 0.92, species: "pigeon" };
    }
    case "patron":
      return { fur: "#151418", furShade: "#2c2a32", muzzle: "#151418", coat: "#1a1820", coatShade: "#2f2c38", pants: "#141318", glove: "#1f1d24", bulk: 0.95, species: "patron" };
    case "bouncer":
      return { fur: "#241d1c", furShade: "#463532", muzzle: "#c99474", coat: "#161518", coatShade: "#2c2b30", pants: "#161518", glove: "#fbf8f0", bulk: 1.48, species: "gorilla" };
    case "mechanic":
      return { fur: "#b28446", furShade: "#785124", muzzle: "#d8b47c", coat: "#475c78", coatShade: "#314258", pants: "#475c78", glove: "#7a6650", bulk: 1.04, species: "hyena" };
    case "docker":
      return {
        fur: id % 2 === 0 ? "#a8764c" : "#7e848c",
        furShade: id % 2 === 0 ? "#7a5130" : "#5a6068",
        muzzle: "#d4b494",
        coat: id % 2 === 0 ? "#3f423a" : "#c99636",
        coatShade: "#2b2d28",
        pants: "#475c78",
        glove: "#8c7448",
        bulk: 1.32,
        species: "walrus",
      };
    case "sailor":
      return { fur: "#1a1d24", furShade: "#323744", muzzle: "#fbf8f0", coat: id % 2 === 0 ? "#f7f3ea" : "#2f4364", coatShade: "#2f4364", pants: "#2f4364", glove: "#1a1d24", bulk: 0.94, species: "penguin" };
    default:
      return { fur: "#8d8a8e", furShade: "#68656a", muzzle: "#d8c9b8", coat: "#f6f2e7", coatShade: "#dbd4c4", pants: "#6b6e78", glove: "#f6f2e7", bulk: 1.0, species: "rat" };
  }
}

function drawWeapon(ctx: Ctx, kind: EnemyKind, a: [number, number], b: [number, number], lw: number, iw: number) {
  if (kind === "bouncer") return; // Gorilla punches with huge white gloved fists
  ctx.save();
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  ctx.translate(a[0], a[1]);
  ctx.rotate(ang);
  if (kind === "kitchen") {
    // Frying pan
    hose(ctx, [0, 0], [32, 0], [64, 0], 8, "#3e4246", lw * 0.8);
    inked(ctx, (c) => ellipsePath(c, 84, 0, 28, 22), "#4c5056", lw);
    flat(ctx, (c) => ellipsePath(c, 84, 0, 18, 14), "#2c2f34");
  } else if (kind === "tenant") {
    // Rolling pin
    inked(ctx, (c) => c.roundRect(14, -10, 68, 20, 6), "#c99a54", lw);
    inked(ctx, (c) => c.rect(0, -5, 16, 10), "#9a6c32", iw);
    inked(ctx, (c) => c.rect(80, -5, 16, 10), "#9a6c32", iw);
  } else if (kind === "mechanic") {
    // Red pipe wrench
    inked(ctx, (c) => c.rect(0, -7, 74, 14), "#b83a32", lw);
    inked(ctx, (c) => blobPath(c, [[68, -18], [94, -18], [94, 18], [68, 18], [68, 6], [82, 6], [82, -6], [68, -6]], 0.1), "#9da2a8", lw * 0.8);
  } else if (kind === "docker") {
    // Iron cargo hook
    line(ctx, (c) => {
      c.moveTo(0, 0);
      c.lineTo(54, 0);
      c.arc(64, -14, 18, Math.PI * 0.5, -Math.PI * 0.4, true);
    }, 8, "#565a62");
  } else if (kind === "sailor") {
    // Bowling pin club
    inked(ctx, (c) => blobPath(c, [[0, -6], [28, -9], [72, -16], [88, 0], [72, 16], [28, 9], [0, 6]], 0.35), "#fbf8f0", lw);
    flat(ctx, (c) => c.rect(24, -8, 10, 16), "#b8323a");
  } else {
    // Club patron baton/stiletto
    inked(ctx, (c) => c.roundRect(0, -6, 76, 12, 4), "#2b2832", lw * 0.8);
  }
  ctx.restore();
}

export function drawEnemy(ctx: Ctx, x: number, y: number, d: EnemyDraw) {
  if (d.kind === "waitress") {
    drawWaitress(ctx, x, y, {
      view: d.view,
      dir: d.dir,
      pose: d.pose,
      phase: d.phase,
      t: d.t,
      time: d.time,
      height: d.height,
      hitFlash: d.hitFlash,
      recoilDir: d.recoilDir,
    });
    return;
  }

  const sp = specFor(d.kind, d.id);
  const s = d.height / H;
  const lw = 3.6 / s;
  const iw = 1.8 / s;
  const B = sp.bulk;
  const hf = Math.max(0, Math.min(1, (d.hitFlash ?? 0) / 6));
  const jitter = hf > 0 ? Math.sin((d.hitFlash ?? 0) * 2.7) * hf * 7 : 0;
  const sx = 1 + hf * 0.16;
  const sy = 1 - hf * 0.14;
  ctx.save();
  ctx.translate(x + jitter, y);
  ctx.scale(s * (d.view === "side" ? d.dir : 1) * sx, -s * sy);
  if (d.pose === "ko") {
    ctx.translate(0, 40);
    ctx.rotate(-1.25 * Math.min(1, d.t * 2));
    ctx.translate(0, -40);
  } else if (hf > 0 || d.pose === "hurt") {
    const leanDir = d.recoilDir ?? 1;
    const tilt = hf * 0.18 * leanDir + (d.pose === "hurt" ? 0.08 * leanDir : 0);
    ctx.translate(0, 120);
    ctx.rotate(tilt);
    ctx.translate(0, -120);
  }

  const walking = d.pose === "walk";
  const ph = d.phase;
  const bob = walking ? Math.abs(Math.sin(ph)) * 9 : Math.sin(d.time * 0.08) * 2.5;
  const back = d.view === "back";
  const side = d.view === "side";
  const fx = side ? 14 : 0;

  // Tail for rat / cat / hyena
  if ((sp.species === "rat" || sp.species === "cat" || sp.species === "hyena") && !back) {
    const tw = Math.sin(d.time * 0.14) * 14;
    hose(ctx, [16, 160 + bob], [66 + tw, 175], [84 + tw, 224], sp.species === "rat" ? 6 : 10, sp.species === "rat" ? "#d99ea2" : sp.fur, lw * 0.8);
  }

  // Legs + feet
  const lLift = walking ? Math.max(0, Math.sin(ph)) * 18 : 0;
  const rLift = walking ? Math.max(0, -Math.sin(ph)) * 18 : 0;
  const legW = 16 * B;
  hose(ctx, [-20 * B, 136 + bob], [-22 * B, 80], [-24 * B, 22 + lLift], legW, sp.pants, lw);
  hose(ctx, [20 * B, 136 + bob], [22 * B, 80], [24 * B, 22 + rLift], legW, sp.pants, lw);
  const footCol = sp.species === "penguin" ? "#e0842c" : sp.species === "gorilla" ? "#c99474" : "#262326";
  inked(ctx, (c) => ellipsePath(c, -26 * B, 12 + lLift, 20 * B, 10), footCol, lw);
  inked(ctx, (c) => ellipsePath(c, 26 * B, 12 + rLift, 20 * B, 10), footCol, lw);

  ctx.save();
  ctx.translate(0, bob);

  // Torso
  inked(
    ctx,
    (c) => blobPath(c, [[-42 * B, 126], [42 * B, 126], [48 * B, 262], [0, 282], [-48 * B, 262]], 0.35),
    sp.coat,
    lw,
  );
  if (!back) {
    if (sp.species === "gorilla") {
      // White shirt V + black tie
      inked(ctx, (c) => blobPath(c, [[-18, 272], [18, 272], [0, 210]], 0.15), "#fbf8f0", iw);
      inked(ctx, (c) => blobPath(c, [[-6, 266], [6, 266], [9, 216], [0, 204], [-9, 216]], 0.1), INK, iw);
    } else if (sp.species === "penguin") {
      // Red sailor neckerchief & bib
      inked(ctx, (c) => blobPath(c, [[-24, 268], [24, 268], [0, 232]], 0.2), "#b8323a", iw);
    } else if (sp.species === "rat") {
      // Chef coat buttons
      for (const by of [238, 212, 186]) flat(ctx, (c) => ellipsePath(c, -8, by, 4, 4), INK);
    } else if (sp.species === "hyena" || sp.species === "walrus") {
      // Denim overall straps & brass buttons
      flat(ctx, (c) => c.rect(-28 * B, 195, 12, 72), sp.pants);
      flat(ctx, (c) => c.rect(16 * B, 195, 12, 72), sp.pants);
      for (const sx of [-22 * B, 22 * B]) flat(ctx, (c) => ellipsePath(c, sx, 204, 4.5, 4.5), "#d6a13f");
    } else if (sp.species === "cat") {
      // Striped pajama verticals
      for (const sx of [-24, -8, 8, 24]) {
        line(ctx, (c) => {
          c.moveTo(sx, 138);
          c.lineTo(sx, 264);
        }, iw * 1.4, sp.coatShade);
      }
    }
  }

  // Arms + weapon
  const shL: [number, number] = [-46 * B, 252];
  const shR: [number, number] = [46 * B, 252];
  let hdL: [number, number] = [-54 * B, 180 - (walking ? Math.sin(ph) * 16 : 0)];
  let hdR: [number, number] = [54 * B, 186 + (walking ? Math.sin(ph) * 16 : 0)];
  let wepA: [number, number] | null = [hdR[0], hdR[1]];
  let wepB: [number, number] | null = [hdR[0] + 45, hdR[1] - 40];
  const t = Math.min(1, d.t);

  if (d.pose === "windup") {
    hdR = [20 * B, 344];
    hdL = [-24 * B, 326];
    wepA = hdR;
    wepB = [hdR[0] - 58 - t * 18, hdR[1] + 55];
  } else if (d.pose === "swing") {
    hdR = [70 * B, 212];
    hdL = [20 * B, 220];
    wepA = hdR;
    wepB = [hdR[0] + 84, hdR[1] - 32 - t * 24];
  } else if (d.pose === "throwWind") {
    hdR = [44 * B, 354];
    wepA = null;
  } else if (d.pose === "hurt" || d.pose === "ko") {
    hdL = [-76 * B, 294];
    hdR = [76 * B, 294];
    wepA = null;
  }

  const fistR = sp.species === "gorilla" ? 28 : 14 * B;
  for (const [sh, hd] of [[shL, hdL], [shR, hdR]] as const) {
    hose(ctx, sh, [(sh[0] + hd[0]) / 2 + (sh[0] < 0 ? -14 : 14), (sh[1] + hd[1]) / 2], hd, 15 * B, sp.species === "hyena" ? sp.fur : sp.coat, lw);
    inked(ctx, (c) => ellipsePath(c, hd[0], hd[1], fistR, fistR * 0.9), sp.glove, lw * 0.85);
  }
  if (wepA && wepB) drawWeapon(ctx, d.kind, wepA, wepB, lw, iw);

  // Head
  const headY = sp.species === "gorilla" ? 316 : 330;
  const headR = sp.species === "gorilla" ? 42 : 48;

  // Species ears behind head
  if (sp.species === "rat") {
    for (const sx of [-1, 1]) {
      inked(ctx, (c) => ellipsePath(c, sx * 42, headY + 34, 24, 24), sp.fur, lw);
      if (!back) flat(ctx, (c) => ellipsePath(c, sx * 42, headY + 34, 14, 14), "#d9a2a6");
    }
  } else if (sp.species === "hyena" || sp.species === "raccoon" || sp.species === "cat") {
    for (const sx of [-1, 1]) {
      inked(ctx, (c) => blobPath(c, [[sx * 16, headY + 32], [sx * 48, headY + 72], [sx * 44, headY + 20]], 0.2), sp.fur, lw);
    }
  }

  inked(ctx, (c) => ellipsePath(c, 0, headY, headR * (sp.species === "walrus" ? 1.12 : 1), headR * 0.94), sp.fur, lw);

  if (!back) {
    const look = side ? 1 : 0;
    const hurt = d.pose === "hurt" || d.pose === "ko";
    if (sp.species === "patron") {
      if (hurt) {
        // Hurt X-eyes in bright gold so club patrons show unmistakable hit recoil!
        for (const ex of [-14, 14]) {
          line(ctx, (c) => {
            c.moveTo(ex + fx - 8, headY + 13);
            c.lineTo(ex + fx + 8, headY - 1);
            c.moveTo(ex + fx - 8, headY - 1);
            c.lineTo(ex + fx + 8, headY + 13);
          }, iw * 1.8, "#f2c14e");
        }
      } else {
        // Glowing yellow pie-cut eyes in dark noir silhouette
        eyeDot(ctx, -14 + fx, headY + 6, look, iw, "#f2c14e");
        eyeDot(ctx, 14 + fx, headY + 6, look, iw, "#f2c14e");
      }
    } else {
      // Muzzle/mask
      if (sp.species === "raccoon") {
        inked(ctx, (c) => ellipsePath(c, fx, headY + 6, 36, 15), "#26282e", iw);
      } else if (sp.species !== "penguin") {
        inked(ctx, (c) => ellipsePath(c, fx, headY - 12, 30, 22), sp.muzzle, iw);
      }
      if (hurt) {
        for (const ex of [-15, 15]) {
          line(ctx, (c) => {
            c.moveTo(ex + fx - 7, headY + 14);
            c.lineTo(ex + fx + 7, headY + 2);
            c.moveTo(ex + fx - 7, headY + 2);
            c.lineTo(ex + fx + 7, headY + 14);
          }, iw * 1.5);
        }
      } else {
        eyeDot(ctx, -15 + fx, headY + 10, look, iw);
        eyeDot(ctx, 15 + fx, headY + 10, look, iw);
      }
      if (sp.species === "penguin" || sp.species === "pigeon") {
        // Beak
        inked(ctx, (c) => blobPath(c, [[-12 + fx, headY - 6], [12 + fx, headY - 6], [fx + (side ? 16 : 0), headY - 22]], 0.2), "#e0842c", iw);
      } else if (sp.species === "walrus") {
        // Iconic ivory tusks!
        for (const sx of [-1, 1]) {
          inked(ctx, (c) => blobPath(c, [[sx * 12 + fx, headY - 16], [sx * 22 + fx, headY - 16], [sx * 18 + fx, headY - 48]], 0.15), "#fbf8f0", iw * 1.2);
        }
      } else {
        // Nose
        inked(ctx, (c) => ellipsePath(c, fx, headY - 6, 7, 5), INK, iw * 0.6);
      }
    }
  }

  // Headgear (canonical from ensemble-characters.jpeg)
  if (sp.species === "rat") {
    // Tall white chef toque
    inked(ctx, (c) => blobPath(c, [[-26, headY + 34], [26, headY + 34], [36, headY + 86], [0, headY + 98], [-36, headY + 86]], 0.35), "#fbf8f0", lw * 0.85);
  } else if (sp.species === "raccoon" || sp.species === "cat" || sp.species === "pigeon") {
    // Sleeping nightcap
    inked(ctx, (c) => blobPath(c, [[-34, headY + 32], [32, headY + 32], [56, headY + 72], [4, headY + 76]], 0.35), sp.coat, lw * 0.85);
  } else if (sp.species === "patron") {
    // Fedora / top hat
    inked(ctx, (c) => ellipsePath(c, 0, headY + 36, 56, 10), "#1c1a24", lw * 0.85);
    inked(ctx, (c) => c.rect(-28, headY + 38, 56, d.id % 2 === 0 ? 52 : 34), "#1c1a24", lw * 0.85);
  } else if (sp.species === "hyena") {
    // Mechanic cap
    inked(ctx, (c) => blobPath(c, [[-34, headY + 34], [44, headY + 34], [30, headY + 60], [-30, headY + 58]], 0.25), "#475c78", lw * 0.85);
  } else if (sp.species === "walrus") {
    // Knit dock beanie + pom
    inked(ctx, (c) => blobPath(c, [[-36, headY + 30], [36, headY + 30], [28, headY + 68], [-28, headY + 68]], 0.3), d.id % 2 === 0 ? "#c99636" : "#3a3f46", lw * 0.85);
    inked(ctx, (c) => ellipsePath(c, 0, headY + 74, 11, 11), "#d9b060", iw);
  } else if (sp.species === "penguin") {
    // White sailor middy cap
    inked(ctx, (c) => blobPath(c, [[-26, headY + 34], [26, headY + 34], [34, headY + 56], [-34, headY + 56]], 0.25), "#fbf8f0", lw * 0.85);
  }

  // Cartoon hurt-stun orbiting stars + sweat drops placed above tall headgear (toque / top hat)
  if (d.pose === "hurt") {
    const starY = 438;
    for (let k = 0; k < 2; k++) {
      const ang = d.time * 0.25 + k * Math.PI;
      const sx2 = Math.cos(ang) * 44;
      const sy2 = starY + Math.sin(ang) * 10;
      inked(ctx, (c) => blobPath(c, [[sx2 - 10, sy2], [sx2, sy2 + 10], [sx2 + 10, sy2], [sx2, sy2 - 10]], 0.1), "#f2c14e", iw * 1.1);
    }
    inked(ctx, (c) => blobPath(c, [[52, headY + 36], [64, headY + 54], [60, headY + 26]], 0.35), "#86e4e0", iw);
  }

  ctx.restore();
  ctx.restore();
}
