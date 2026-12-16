/**
 * Pure, DOM-free 6-shot cinematic fatality director for all 8 bosses.
 * Evaluates strictly from fixed 60 Hz sim frame `sf` (0..FATAL_FRAMES), guaranteeing bit-for-bit
 * identical camera cuts, slow-mo curves, gore ballistics, and accessibility behavior across
 * 60 Hz, 120 Hz ProMotion, WebGL 3D, and 2D Canvas fallback.
 */
import type { BossId } from "../data/types";
import type { OverhaulAtlasKey } from "./atlasData";

export const FATAL_DIRECTOR_FRAMES = 390;

export type FatalityKillKind =
  | "bottle_barrel"
  | "cleaver_pot"
  | "cable_roof"
  | "pole_impale"
  | "vinyl_doors"
  | "hook_winch"
  | "lamp_voltage"
  | "launcher_rupture";

export interface BossFatalityTheme {
  id: BossId;
  backdropKey: OverhaulAtlasKey;
  killKind: FatalityKillKind;
  /** Canon character body/fur/skin color */
  bodyHex: number;
  /** Canon secondary / outfit color */
  outfitHex: number;
  /** Canon accent / signature color */
  accentHex: number;
  /** Boss-specific debris color (glass, chitin, feathers, vinyl, steel, pearls, pins) */
  debrisHex: number;
  /** Stage-keyed dramatic rim light tint */
  rimHex: number;
  /** Dark noir fog tint */
  fogHex: number;
  /** Secondary weapon / implement metal or prop color */
  weaponHex: number;
  /** Short visceral tagline on climax cut */
  cutLine: string;
}

export const BOSS_FATALITY_THEMES: Record<BossId, BossFatalityTheme> = {
  bertie: {
    id: "bertie",
    backdropKey: "level1-bg-boss",
    killKind: "bottle_barrel",
    bodyHex: 0x5c3c28, // grizzly bear brown
    outfitHex: 0x1b1a20, // pinstripe bartender vest
    accentHex: 0xefe7d6, // crisp bartender apron (gets blood-drenched)
    debrisHex: 0x3b8f48, // shattered green champagne glass
    rimHex: 0xe6202c,
    fogHex: 0x120608,
    weaponHex: 0x2c7838, // jagged green champagne bottle
    cutLine: "LAST CALL",
  },
  charlie: {
    id: "charlie",
    backdropKey: "level2-bg-boss",
    killKind: "cleaver_pot",
    bodyHex: 0xc92c1c, // giant crimson crab Claude
    outfitHex: 0xf0d072, // flowing blonde wig + orange claws
    accentHex: 0x8e8c88, // tuxedo mouse chef Charlie
    debrisHex: 0xe86c24, // cracked orange crab shell
    rimHex: 0xf03824,
    fogHex: 0x130806,
    weaponHex: 0xc8cfd6, // heavy steel butcher cleaver
    cutLine: "SPECIAL OF THE DAY",
  },
  desi: {
    id: "desi",
    backdropKey: "level3-bg-boss",
    killKind: "cable_roof",
    bodyHex: 0x172924, // dark rooster plumage
    outfitHex: 0x166d7a, // teal silk robe ("DDD.")
    accentHex: 0xd62424, // tall scalloped red comb & wattle
    debrisHex: 0xd88824, // golden rooster tail plumes & silk shreds
    rimHex: 0xd62034,
    fogHex: 0x090b16,
    weaponHex: 0xb8c2cc, // razor steel clothesline cable
    cutLine: "LINE DRY",
  },
  tippi: {
    id: "tippi",
    backdropKey: "level4-bg-boss",
    killKind: "pole_impale",
    bodyHex: 0x1a1728, // midnight-purple cabaret raven
    outfitHex: 0x121016, // black buckled corset & boots
    accentHex: 0xe8b638, // sharp yellow raven beak
    debrisHex: 0x2b2140, // black-violet raven plumes
    rimHex: 0xe61c42,
    fogHex: 0x14060e,
    weaponHex: 0xd4dce2, // gleaming chrome cabaret pole
    cutLine: "LAST DANCE",
  },
  bessie: {
    id: "bessie",
    backdropKey: "level5-bg-boss",
    killKind: "vinyl_doors",
    bodyHex: 0x16141c, // sleek black cat DJ
    outfitHex: 0x6c328c, // shimmering purple sequined dress
    accentHex: 0xf0be36, // golden cat eyes + headphones
    debrisHex: 0xb8e4ea, // shattered ballroom glass & vinyl shards
    rimHex: 0xd62868,
    fogHex: 0x100816,
    weaponHex: 0x1a1a20, // jagged shattered vinyl saw disc
    cutLine: "FINAL SPIN",
  },
  harry: {
    id: "harry",
    backdropKey: "level7-bg-boss",
    killKind: "hook_winch",
    bodyHex: 0xc28e54, // spotted tan bulldog mechanic
    outfitHex: 0x243452, // greased navy overalls ("HARRY")
    accentHex: 0x7c2428, // backwards burgundy trucker cap
    debrisHex: 0xa4acb4, // flying steel wrenches & bolts
    rimHex: 0xe83820,
    fogHex: 0x120a07,
    weaponHex: 0x9aa4ae, // serrated ceiling steel tow-hook & chain
    cutLine: "CHOP SHOP CHOP",
  },
  ivy: {
    id: "ivy",
    backdropKey: "level8-bg-boss",
    killKind: "lamp_voltage",
    bodyHex: 0x7a5c3c, // spotted great-horned owl
    outfitHex: 0x94949a, // sleek silver evening gown & pillbox veil
    accentHex: 0xf0c238, // glowing yellow owl eyes + Tiffany amber
    debrisHex: 0x42b4a8, // shattered stained Tiffany glass & pearls
    rimHex: 0xdc422c,
    fogHex: 0x090d14,
    weaponHex: 0xd6a03a, // live jagged brass Tiffany lamp
    cutLine: "LIGHTS OUT",
  },
  kewpie: {
    id: "kewpie",
    backdropKey: "level9-bg-boss",
    killKind: "launcher_rupture",
    bodyHex: 0xf0b2b8, // pink pig kingpin
    outfitHex: 0xd8a62c, // mustard "KEWPIE" bowling shirt
    accentHex: 0xf4eee0, // ripped cream tuxedo jacket
    debrisHex: 0xe8e0d0, // splintered bowling pins & tux rags
    rimHex: 0xff1c28,
    fogHex: 0x160507,
    weaponHex: 0x2d323a, // smoking steel Bowling Ball Launcher
    cutLine: "PERFECT 300",
  },
};

export interface LensBloodSplat {
  /** Normalized screen coordinates (-1..1 in NDC) */
  ndcX: number;
  ndcY: number;
  /** Base radius in NDC height units */
  radius: number;
  /** Current gravity drip length in NDC height units */
  dripLen: number;
  /** Opacity 0..1 */
  alpha: number;
  /** Fixed seed for organic splatter tendrils */
  seed: number;
}

export interface FatalityShotState {
  sf: number;
  shot: 1 | 2 | 3 | 4 | 5 | 6;
  /** Sub-cut index within Shot 5 (0, 1, 2) or Shot 2 (0 = face, 1 = weapon) */
  subCut: number;
  /** Normalized progress within the current shot (0..1) */
  shotT: number;
  /** Analytic warped simulation seconds since first impact (sf=106); strictly monotonic & stateless */
  warpedImpactSec: number;
  /** True on impact freeze hitstop frames */
  isHitstop: boolean;
  /** Camera position in 3D world space */
  camPos: [number, number, number];
  /** Camera lookAt target in 3D world space */
  camLook: [number, number, number];
  /** Vertical FOV in degrees */
  fov: number;
  /** Camera roll in radians (Dutch angle + impact kick) */
  roll: number;
  /** Deterministic 3D shake offset (strictly [0,0,0] when shakeScale === 0) */
  shakeOffset: [number, number, number];
  /** Overhead key spotlight intensity */
  spotIntensity: number;
  /** Crimson rim light intensity */
  rimIntensity: number;
  /** Cold fill light intensity */
  fillIntensity: number;
  /** High-contrast impact flash alpha (STRICTLY 0 when reducedFlashing === true) */
  flashAlpha: number;
  /** Subtle dynamic light flicker (STRICTLY 0 when reducedFlashing === true) */
  lightFlicker: number;
  /** Localized weapon/launcher muzzle glow (STRICTLY 0 when reducedFlashing === true) */
  muzzleFlash: number;
  /** Sonny animation parameters */
  sonnyZ: number;
  sonnyX: number;
  sonnyAttack: number; // 0..1 strike extension
  sonnyJaw: number; // 0..1 snarl mouth open
  sonnyTowelWipe: number; // 0..1 Shot 6 cool wipe
  /** Boss animation & structural trauma parameters */
  bossX: number;
  bossZ: number;
  bossRecoil: number; // 0..1 knockback lean
  bossJaw: number; // 0..1 scream jaw open
  bossTrauma: number; // 0..1 structural fracture / impale / split / rupture
  bossCollapse: number; // 0..1 collapse onto floor in Shot 6
  bossSwell: number; // 0..1 Kewpie belly inflation before rupture
  /** Expanding glossy arterial blood pool radius on floor */
  bloodPoolRadius: number;
  /** Continuous curved arterial spray ribbon extension (0..1) */
  ribbonStrength: number;
  /** Active instanced gore counts (0 before sf=106) */
  activeDroplets: number;
  activeChunks: number;
  activeDebris: number;
  /** Camera-lens blood splatters & gravity drips */
  lensSplats: LensBloodSplat[];
  /** Embossed FATALITY title stamp visibility & slam scale (sf >= 312) */
  stampAlpha: number;
  stampScale: number;
  /** Crimson vignette bleed intensity (steady/clamped under reducedFlashing) */
  crimsonVignette: number;
}

/** Deterministic fast hash in [0, 1) from integer inputs (zero Math.random()!). */
export function detHash(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 17, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

export function bossSeedOffset(bossId: BossId): number {
  switch (bossId) {
    case "bertie":
      return 101;
    case "charlie":
      return 211;
    case "desi":
      return 307;
    case "tippi":
      return 409;
    case "bessie":
      return 503;
    case "harry":
      return 607;
    case "ivy":
      return 701;
    case "kewpie":
      return 809;
  }
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInOutQuad(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

/** Instantaneous time-dilation rate for a single 60 Hz tick index `k`. */
export function tickTimeRate(k: number): number {
  if (k < 106) return 1.0;
  // Shot 4 primary hitstop freeze (4 ticks: 106..109)
  if (k < 110) return 0.0;
  // Shot 4 ultra slow-mo gore eruption (110..195)
  if (k < 196) return 0.16;
  // Shot 5 three quick-cuts with 3-tick crunch micro-hitstops at 203..205, 235..237, 265..267
  if ((k >= 203 && k < 206) || (k >= 235 && k < 238) || (k >= 265 && k < 268)) return 0.0;
  if (k < 292) return 0.62;
  // Shot 6 eerie slow crane pull-back (292..390)
  return 0.35;
}

/**
 * Pure analytic warped simulation seconds elapsed since first impact (`sf = 106`).
 * Strictly monotonic, stateless, and O(1) — zero integration drift between 60 Hz & 120 Hz.
 */
export function evalWarpedTime(sf: number): number {
  const f = Math.max(0, Math.min(FATAL_DIRECTOR_FRAMES, sf));
  if (f <= 106) return 0;
  let ticks = 0;

  // Segment 1: 110..196 at 0.16x
  if (f > 110) {
    ticks += Math.min(f - 110, 86) * 0.16;
  }
  // Segment 2: 196..292 at 0.62x excluding 3 micro-hitstops (203..206, 235..238, 265..268)
  if (f > 196) {
    const end = Math.min(f, 292);
    let active = end - 196;
    const subtractStop = (a: number, b: number) => {
      if (end > a) active -= Math.min(end, b) - a;
    };
    subtractStop(203, 206);
    subtractStop(235, 238);
    subtractStop(265, 268);
    ticks += Math.max(0, active) * 0.62;
  }
  // Segment 3: 292..390 at 0.35x
  if (f > 292) {
    ticks += (f - 292) * 0.35;
  }
  return ticks / 60;
}

const LENS_SPLAT_PRESETS: ReadonlyArray<{
  bornSf: number;
  ndcX: number;
  ndcY: number;
  radius: number;
  dripRate: number;
  seed: number;
}> = [
  // Shot 4 peak impact lens hits (framed around lens periphery so Sonny, ribs & FATALITY stamp stay crisp!)
  { bornSf: 124, ndcX: 0.68, ndcY: 0.42, radius: 0.088, dripRate: 0.0022, seed: 11 },
  { bornSf: 128, ndcX: -0.74, ndcY: 0.34, radius: 0.074, dripRate: 0.0018, seed: 23 },
  { bornSf: 136, ndcX: 0.56, ndcY: -0.24, radius: 0.056, dripRate: 0.0014, seed: 37 },
  // Shot 5A low Dutch cut hits
  { bornSf: 206, ndcX: -0.58, ndcY: 0.52, radius: 0.082, dripRate: 0.0025, seed: 53 },
  { bornSf: 208, ndcX: 0.78, ndcY: -0.06, radius: 0.068, dripRate: 0.0019, seed: 71 },
  // Shot 5B overhead crane splatter
  { bornSf: 238, ndcX: -0.82, ndcY: -0.22, radius: 0.076, dripRate: 0.0021, seed: 89 },
  { bornSf: 240, ndcX: 0.38, ndcY: 0.56, radius: 0.064, dripRate: 0.0023, seed: 103 },
  // Shot 5C extreme close-up climax spray
  { bornSf: 268, ndcX: -0.36, ndcY: 0.52, radius: 0.078, dripRate: 0.0026, seed: 127 },
  { bornSf: 270, ndcX: 0.82, ndcY: 0.24, radius: 0.072, dripRate: 0.0024, seed: 149 },
];

/** Exact 60 Hz frame indices where synchronized gore/camera sound cues fire (host.ts fixed-step loop). */
export const FATALITY_AUDIO_CUE_FRAMES = [1, 42, 56, 72, 106, 124, 196, 203, 228, 235, 258, 265, 296, 312] as const;

/** Evaluate deterministic 6-shot cinematic state for any boss at fixed 60 Hz tick `sf`. */
export function evalFatalityTimeline(
  rawSf: number,
  bossId: BossId,
  reducedFlashing: boolean,
  shakeScale: number,
): FatalityShotState {
  const sf = Math.max(0, Math.min(FATAL_DIRECTOR_FRAMES, rawSf));
  const seed = bossSeedOffset(bossId);
  const warpedImpactSec = evalWarpedTime(sf);
  const isHitstop = tickTimeRate(Math.floor(sf)) === 0;
  const clampedShake = Math.max(0, Math.min(1, shakeScale));

  let shot: 1 | 2 | 3 | 4 | 5 | 6 = 1;
  let subCut = 0;
  let shotT = 0;
  let camPos: [number, number, number] = [0, 1.4, 6.0];
  let camLook: [number, number, number] = [0, 1.5, 0];
  let fov = 56;
  let roll = 0;
  let shakeTrauma = 0;

  let spotIntensity = 3.8;
  let rimIntensity = 3.1;
  let fillIntensity = 1.22;
  let flashAlpha = 0;
  let lightFlicker = 0;
  let muzzleFlash = 0;

  let sonnyX = -1.65;
  let sonnyZ = 0.45;
  let sonnyAttack = 0;
  let sonnyJaw = 0.15;
  let sonnyTowelWipe = 0;

  let bossX = 0.95;
  const bossZ = -0.15;
  let bossRecoil = 0;
  let bossJaw = 0.1;
  let bossTrauma = 0;
  let bossCollapse = 0;
  let bossSwell = 0;

  if (sf < 42) {
    // SHOT 1 (0..42): Aggressive low Dutch-angle push-in across wet floor
    shot = 1;
    shotT = sf / 42;
    const e = easeOutCubic(shotT);
    camPos = [lerp(-2.5, -1.6, e), lerp(0.82, 1.18, e), lerp(6.1, 4.35, e)];
    camLook = [lerp(0.15, 0.45, e), lerp(1.55, 1.65, e), 0];
    fov = lerp(62, 54, e);
    roll = lerp(-0.14, -0.08, e);
    sonnyX = lerp(-2.35, -1.45, e);
    sonnyZ = 0.55;
    sonnyAttack = lerp(0.05, 0.28, e);
    sonnyJaw = 0.35;
    bossJaw = 0.25;
    shakeTrauma = sf < 12 ? (1 - sf / 12) * 0.28 : 0;
  } else if (sf < 72) {
    // SHOT 2 (42..72): Snappy telephoto close-up on Sonny's snarl (42..56) -> Sonny + weapon lock-in (56..72)
    shot = 2;
    if (sf < 56) {
      subCut = 0;
      shotT = (sf - 42) / 14;
      const e = easeOutCubic(shotT);
      sonnyX = -1.45;
      sonnyZ = 0.45;
      sonnyAttack = 0.32;
      sonnyJaw = lerp(0.45, 0.95, e);
      camPos = [lerp(0.08, -0.14, e), lerp(2.14, 2.18, e), lerp(2.45, 1.98, e)];
      camLook = [-1.42, 2.04, 0.45];
      fov = lerp(38, 32, e);
      roll = 0.07;
    } else {
      subCut = 1;
      shotT = (sf - 56) / 16;
      const e = easeOutCubic(shotT);
      sonnyX = -1.45;
      sonnyZ = 0.45;
      sonnyAttack = lerp(0.32, 0.62, e);
      sonnyJaw = 0.95;
      camPos = [lerp(0.18, -0.08, e), lerp(1.94, 2.04, e), lerp(2.58, 2.12, e)];
      camLook = [-1.08, 1.88, 0.44];
      fov = lerp(40, 34, e);
      roll = -0.09;
      shakeTrauma = shotT < 0.25 ? (1 - shotT * 4) * 0.2 : 0;
    }
    rimIntensity = 3.8;
    fillIntensity = 1.38;
  } else if (sf < 106) {
    // SHOT 3 (72..106): Hard 180° reverse close-up on terrified boss + dolly-zoom FOV compression (54° -> 32°)
    shot = 3;
    shotT = (sf - 72) / 34;
    const e = easeInOutQuad(shotT);
    sonnyX = lerp(-1.3, -0.25, easeInOutQuad(Math.max(0, (shotT - 0.55) / 0.45)));
    sonnyAttack = lerp(0.55, 0.92, Math.max(0, (shotT - 0.5) / 0.5));
    bossX = 0.95;
    bossJaw = lerp(0.35, 1.0, e);
    bossRecoil = lerp(0, 0.14, e);
    if (bossId === "kewpie") {
      bossSwell = lerp(0, 0.22, Math.max(0, (shotT - 0.65) / 0.35));
    }
    camPos = [lerp(-0.55, -0.22, e), lerp(1.75, 1.98, e), lerp(2.65, 1.88, e)];
    camLook = [0.92, 1.95, -0.12];
    fov = lerp(54, 32, e);
    roll = lerp(0.06, 0.13, e);
    spotIntensity = 3.6;
    rimIntensity = 3.2;
  } else if (sf < 196) {
    // SHOT 4 (106..196): 4f hitstop -> 0.16x ultra slow-mo with 35° orbital arc & massive gore eruption!
    shot = 4;
    shotT = (sf - 106) / 90;
    const orbit = easeOutCubic(Math.max(0, (sf - 109) / 87));
    const angle = lerp(-0.34, 0.28, orbit); // ~35.5° orbital arc around impact center
    const radius = lerp(3.15, 3.65, orbit);
    camPos = [0.45 + Math.sin(angle) * radius, lerp(1.52, 1.82, orbit), Math.cos(angle) * radius];
    camLook = [0.68, 1.68, -0.05];
    fov = lerp(38, 44, orbit);
    roll = lerp(-0.16, 0.09, orbit);

    sonnyX = lerp(-0.12, 0.04, orbit);
    sonnyAttack = 1.0;
    sonnyJaw = 0.85;
    bossX = lerp(0.95, 1.24, orbit);
    bossJaw = 1.0;
    bossRecoil = lerp(0.45, 0.86, orbit);
    bossTrauma = lerp(0.32, 0.68, orbit);
    if (bossId === "kewpie") {
      bossSwell = lerp(0.28, 0.62, orbit);
      if (!reducedFlashing && sf >= 106 && sf <= 114) muzzleFlash = 0.85 * (1 - (sf - 106) / 8);
    }

    const sinceHit = sf - 106;
    shakeTrauma = Math.exp(-sinceHit * 0.085) * 1.0;
    // Peak impact flash ONLY on 4f hitstop when reducedFlashing is OFF (strictly 0 when ON!)
    if (!reducedFlashing && sf <= 111) {
      flashAlpha = sf <= 109 ? 0.62 : 0.28 * (1 - (sf - 109) / 2);
    }
    spotIntensity = 4.2;
    rimIntensity = 4.5;
  } else if (sf < 292) {
    // SHOT 5 (196..292): 3 rapid carnage quick-cuts (Low Dutch -> Overhead Crane -> Extreme Close-Up Climax)
    // Uniform average luminance across all 3 cuts for accessibility safety!
    shot = 5;
    spotIntensity = 3.8;
    rimIntensity = 4.2;
    fillIntensity = 0.9;
    sonnyAttack = 1.0;
    sonnyJaw = 0.9;
    bossJaw = 1.0;

    if (sf < 228) {
      subCut = 0; // Low Dutch Hero (196..228, micro-hitstop 203..205)
      const lf = sf - 196;
      shotT = lf / 32;
      const push = easeOutCubic(Math.max(0, (lf - 7) / 25));
      camPos = [lerp(-1.25, -0.78, push), lerp(0.68, 0.96, push), lerp(3.45, 2.85, push)];
      camLook = [0.95, 1.55, -0.08];
      fov = 46;
      roll = -0.18;
      sonnyX = lerp(0.0, 0.22, push);
      bossX = lerp(1.22, 1.42, push);
      bossRecoil = lerp(0.7, 0.94, push);
      bossTrauma = lerp(0.68, 0.82, push);
      if (bossId === "kewpie") {
        bossSwell = lerp(0.62, 0.86, push);
        if (!reducedFlashing && lf >= 7 && lf <= 12) muzzleFlash = 0.72 * (1 - (lf - 7) / 5);
      }
      if (lf >= 7) shakeTrauma = Math.exp(-(lf - 7) * 0.14) * 0.82;
      if (!reducedFlashing && lf >= 7 && lf <= 9) flashAlpha = 0.24;
    } else if (sf < 258) {
      subCut = 1; // Overhead Crane showing radial floor splatter (228..258, micro-hitstop 235..237)
      const lf = sf - 228;
      shotT = lf / 30;
      const drop = easeOutCubic(Math.max(0, (lf - 7) / 23));
      camPos = [lerp(0.6, 0.9, drop), lerp(5.4, 4.35, drop), lerp(2.1, 1.7, drop)];
      camLook = [1.05, 0.65, -0.15];
      fov = 64;
      roll = 0.08;
      sonnyX = 0.18;
      bossX = lerp(1.38, 1.52, drop);
      bossRecoil = 0.96;
      bossTrauma = lerp(0.82, 0.92, drop);
      if (bossId === "kewpie") {
        bossSwell = lerp(0.86, 1.0, drop);
        if (!reducedFlashing && lf >= 7 && lf <= 12) muzzleFlash = 0.78 * (1 - (lf - 7) / 5);
      }
      if (lf >= 7) shakeTrauma = Math.exp(-(lf - 7) * 0.14) * 0.78;
      if (!reducedFlashing && lf >= 7 && lf <= 9) flashAlpha = 0.22;
    } else {
      subCut = 2; // Extreme Close-Up Climax Rupture/Kill (258..292, micro-hitstop 265..267)
      const lf = sf - 258;
      shotT = lf / 34;
      const burst = easeOutCubic(Math.max(0, (lf - 7) / 27));
      camPos = [lerp(0.22, -0.05, burst), lerp(1.62, 1.48, burst), lerp(2.15, 2.55, burst)];
      camLook = [1.32, 1.55, -0.1];
      fov = 30;
      roll = 0.15;
      sonnyX = 0.1;
      bossX = 1.52;
      bossRecoil = 1.0;
      bossTrauma = lerp(0.92, 1.0, burst);
      bossCollapse = lerp(0, 0.45, burst);
      if (bossId === "kewpie") {
        bossSwell = burst < 0.12 ? 1.0 : 0; // POP! Explosive rupture!
      }
      if (lf >= 7) shakeTrauma = Math.exp(-(lf - 7) * 0.11) * 0.95;
      if (!reducedFlashing && lf >= 7 && lf <= 9) flashAlpha = 0.28;
    }
  } else {
    // SHOT 6 (292..390): Eerie 0.35x slow crane pull-back over glossy crimson pool, Sonny towel wipe & FATALITY stamp!
    shot = 6;
    shotT = (sf - 292) / (FATAL_DIRECTOR_FRAMES - 292);
    const e = easeInOutQuad(shotT);
    camPos = [lerp(-0.4, -1.15, e), lerp(1.55, 2.95, e), lerp(3.4, 6.65, e)];
    camLook = [lerp(0.95, 0.35, e), lerp(0.75, 1.05, e), -0.1];
    fov = lerp(42, 48, e);
    roll = lerp(0.06, -0.03, e);
    sonnyX = lerp(-0.15, -1.25, easeOutCubic(Math.min(1, shotT * 1.4)));
    sonnyZ = 0.6;
    sonnyAttack = 0;
    sonnyJaw = 0.08;
    sonnyTowelWipe = clamp01((sf - 306) / 36);
    bossX = 1.55;
    bossRecoil = 1.0;
    bossJaw = 0.4;
    bossTrauma = 1.0;
    bossCollapse = lerp(0.55, 1.0, easeOutCubic(Math.min(1, shotT * 2.4)));
    bossSwell = 0;
    spotIntensity = lerp(3.6, 2.8, e);
    rimIntensity = lerp(3.8, 3.1, e);
    fillIntensity = 0.72;
    if (sf >= 312 && sf < 326) {
      shakeTrauma = Math.exp(-(sf - 312) * 0.22) * 0.55;
    }
  }

  // Ivy's voltage glow is a smooth monotonic ramp (never high-frequency flicker!)
  if (bossId === "ivy" && sf >= 106 && sf < 292) {
    const ramp = clamp01((sf - 106) / 160);
    spotIntensity += ramp * 1.1;
    // Strictly 0 flicker under reducedFlashing
    if (!reducedFlashing) {
      lightFlicker = Math.sin(sf * 0.19) * 0.14; // ~1.8 Hz gentle glow wave (< 3 Hz)
    }
  }

  // Deterministic 3D camera shake (strictly zero when settings.shake === 0)
  const shakeMag = shakeTrauma * clampedShake;
  let shakeOffset: [number, number, number] = [0, 0, 0];
  if (shakeMag > 0.002) {
    const qf = Math.floor(sf);
    const sx = (detHash(qf * 3 + 1, seed) - 0.5) * 0.42 * shakeMag;
    const sy = (detHash(qf * 3 + 2, seed) - 0.5) * 0.34 * shakeMag;
    const sz = (detHash(qf * 3 + 3, seed) - 0.5) * 0.16 * shakeMag;
    shakeOffset = [sx, sy, sz];
    roll += (detHash(qf * 7 + 5, seed) - 0.5) * 0.12 * shakeMag;
  }

  // Expanding floor blood pool (starts at first impact sf=106, spreads through Shot 6)
  const bloodPoolRadius =
    sf < 108 ? 0 : lerp(0.35, 3.15, easeOutCubic(clamp01((sf - 108) / 210)));

  // Continuous arterial ribbons peak during Shot 4 slow-mo and Shot 5 carnage cuts
  const ribbonStrength =
    sf < 106
      ? 0
      : sf < 196
        ? easeOutCubic(clamp01((sf - 106) / 26))
        : sf < 292
          ? 0.92
          : Math.max(0, 1 - (sf - 292) / 24);

  // Active instanced particle counts (0 prior to impact so GPU draws zero particles during Shots 1..3)
  let activeDroplets = 0;
  let activeChunks = 0;
  let activeDebris = 0;
  if (sf >= 106) {
    if (sf < 196) {
      activeDroplets = 150;
      activeChunks = 36;
      activeDebris = 24;
    } else {
      activeDroplets = 280;
      activeChunks = 72;
      activeDebris = 48;
    }
  }

  // Camera-lens blood splatters & slow gravity drips
  const lensSplats: LensBloodSplat[] = [];
  for (let i = 0; i < LENS_SPLAT_PRESETS.length; i++) {
    const p = LENS_SPLAT_PRESETS[i];
    if (sf < p.bornSf) continue;
    const age = sf - p.bornSf;
    const pop = easeOutCubic(Math.min(1, age / 6));
    const jitterX = (detHash(p.seed, seed) - 0.5) * 0.08;
    const jitterY = (detHash(p.seed + 5, seed) - 0.5) * 0.06;
    lensSplats.push({
      ndcX: p.ndcX + jitterX,
      ndcY: p.ndcY + jitterY,
      radius: p.radius * (0.55 + pop * 0.45),
      dripLen: Math.min(0.68, Math.max(0, age - 8) * p.dripRate),
      alpha: 0.88 * pop,
      seed: p.seed + seed,
    });
  }

  // Embossed FATALITY title stamp (slams in at sf = 312)
  let stampAlpha = 0;
  let stampScale = 1;
  if (sf >= 312) {
    const st = clamp01((sf - 312) / 14);
    stampAlpha = easeOutCubic(st);
    stampScale = reducedFlashing ? 1 : lerp(1.38, 1.0, easeOutCubic(st));
  }

  const crimsonVignette =
    sf < 106
      ? 0.28
      : reducedFlashing
        ? 0.52
        : sf < 292
          ? 0.56 + shakeTrauma * 0.14
          : lerp(0.58, 0.46, shotT);

  return {
    sf,
    shot,
    subCut,
    shotT,
    warpedImpactSec,
    isHitstop,
    camPos,
    camLook,
    fov,
    roll,
    shakeOffset,
    spotIntensity,
    rimIntensity,
    fillIntensity,
    flashAlpha,
    lightFlicker,
    muzzleFlash,
    sonnyX,
    sonnyZ,
    sonnyAttack,
    sonnyJaw,
    sonnyTowelWipe,
    bossX,
    bossZ,
    bossRecoil,
    bossJaw,
    bossTrauma,
    bossCollapse,
    bossSwell,
    bloodPoolRadius,
    ribbonStrength,
    activeDroplets,
    activeChunks,
    activeDebris,
    lensSplats,
    stampAlpha,
    stampScale,
    crimsonVignette,
  };
}

export interface BallisticSample {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
}

/**
 * Pure stateless ballistic kinematics for instanced 3D blood droplets, bone chunks, and boss debris.
 * Wave 0 spawns at primary impact (`warpedTime = 0`); Wave 1..3 spawn at Shot 5 carnage cuts.
 */
export function evalGoreBallistic(
  out: BallisticSample,
  kind: "droplet" | "chunk" | "debris",
  index: number,
  seed: number,
  warpedImpactSec: number,
  originX: number,
  originY: number,
  originZ: number,
): void {
  // Split particles across 4 burst waves matching Shot 4 impact + Shot 5A/5B/5C quick cuts
  const wave = index < (kind === "droplet" ? 150 : kind === "chunk" ? 36 : 24) ? 0 : 1 + (index % 3);
  const waveStartSec = wave === 0 ? 0 : wave === 1 ? 0.23 : wave === 2 ? 0.53 : 0.81;
  const localT = warpedImpactSec - waveStartSec;
  if (localT <= 0) {
    out.active = false;
    return;
  }

  const s0 = detHash(index * 13 + 1, seed + wave * 31);
  const s1 = detHash(index * 13 + 2, seed + wave * 31);
  const s2 = detHash(index * 13 + 3, seed + wave * 31);
  const s3 = detHash(index * 13 + 4, seed + wave * 31);
  const s4 = detHash(index * 13 + 5, seed + wave * 31);

  // Bias spray dramatically outward & laterally so arterial jets fan out around the exposed wound without blocking the lens!
  const azim = (s0 - 0.5) * Math.PI * 1.85 + (wave === 0 ? 0.55 : -0.2);
  const elev = lerp(-0.12, 1.12, s1);
  const baseSpeed =
    kind === "droplet"
      ? lerp(3.6, 12.4, s2)
      : kind === "chunk"
        ? lerp(2.4, 7.8, s2)
        : lerp(2.8, 9.0, s2);
  const vx0 = Math.cos(azim) * Math.cos(elev) * baseSpeed + (kind === "droplet" ? 1.8 : 0.8);
  const vy0 = Math.sin(elev) * baseSpeed + (kind === "droplet" ? 2.6 : 3.2);
  const vz0 = Math.sin(azim) * Math.cos(elev) * baseSpeed + lerp(-0.8, 2.4, s3);

  const g = kind === "droplet" ? 10.5 : 13.0;
  // Subtle air drag approximation
  const drag = kind === "droplet" ? 0.35 : 0.18;
  const effT = (1 - Math.exp(-drag * localT)) / drag;

  const x = originX + vx0 * effT;
  let y = originY + vy0 * effT - 0.5 * g * localT * localT;
  const z = originZ + vz0 * effT;
  let vx = vx0 * Math.exp(-drag * localT);
  let vy = vy0 * Math.exp(-drag * localT) - g * localT;
  let vz = vz0 * Math.exp(-drag * localT);

  // Stick / splatter cleanly onto the reflective floor (y = 0.04)
  if (y < 0.04) {
    y = 0.04;
    vx *= 0.15;
    vy = 0;
    vz *= 0.15;
  }

  out.active = true;
  out.x = x;
  out.y = y;
  out.z = z;
  out.vx = vx;
  out.vy = vy;
  out.vz = vz;
  out.rx = s0 * 6.28 + localT * (kind === "droplet" ? 0 : (s3 - 0.5) * 14);
  out.ry = s1 * 6.28 + localT * (kind === "droplet" ? 0 : (s4 - 0.5) * 12);
  out.rz = s2 * 6.28 + localT * (kind === "droplet" ? 0 : (s0 - 0.5) * 10);
  out.scale =
    kind === "droplet"
      ? lerp(0.038, 0.11, s4)
      : kind === "chunk"
        ? lerp(0.065, 0.175, s4)
        : lerp(0.075, 0.21, s4);
}
