/**
 * Exports single-source-of-truth fatality timeline & boss metadata from TypeScript
 * to art/blender/fatalities/timeline.json so Blender renders stay frame-locked to
 * FATAL_FRAMES, FATALITY_AUDIO_CUE_FRAMES, and BOSS_FATALITY_THEMES.
 *
 * Run from web/: bun scripts/export-fatality-timeline.ts
 */
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { BOSS_IDS } from "../game/data/campaign";
import { getBoss } from "../game/data/bosses";
import {
  BOSS_FATALITY_THEMES,
  FATAL_DIRECTOR_FRAMES,
  FATALITY_AUDIO_CUE_FRAMES,
} from "../game/render/fatalityDirector";

const repoRoot = resolve(import.meta.dir, "..", "..");
const overhaulDir = resolve(repoRoot, "web", "public", "game", "overhaul");
const overhaulFiles = readdirSync(overhaulDir);

function findOverhaulFile(prefix: string): string {
  const match = overhaulFiles.find((f) => f.startsWith(`${prefix}.`) && f.endsWith(".webp"));
  if (!match) throw new Error(`Missing overhaul backdrop for prefix: ${prefix}`);
  return join("web", "public", "game", "overhaul", match);
}

const bosses = BOSS_IDS.map((id) => {
  const theme = BOSS_FATALITY_THEMES[id];
  const def = getBoss(id);
  return {
    id,
    name: def.name,
    finisherName: def.finisherName,
    cutLine: theme.cutLine,
    killKind: theme.killKind,
    backdropPath: findOverhaulFile(theme.backdropKey),
    bodyHex: `#${theme.bodyHex.toString(16).padStart(6, "0")}`,
    outfitHex: `#${theme.outfitHex.toString(16).padStart(6, "0")}`,
    accentHex: `#${theme.accentHex.toString(16).padStart(6, "0")}`,
    debrisHex: `#${theme.debrisHex.toString(16).padStart(6, "0")}`,
    rimHex: `#${theme.rimHex.toString(16).padStart(6, "0")}`,
    fogHex: `#${theme.fogHex.toString(16).padStart(6, "0")}`,
    weaponHex: `#${theme.weaponHex.toString(16).padStart(6, "0")}`,
  };
});

const manifest = {
  fps: 30,
  simFps: 60,
  fatalFrames: FATAL_DIRECTOR_FRAMES,
  renderFrames: Math.ceil(FATAL_DIRECTOR_FRAMES / 2) + 1, // 196 frames (6.533s with 1-frame held tail)
  durationSec: FATAL_DIRECTOR_FRAMES / 60,
  audioCueFrames60Hz: [...FATALITY_AUDIO_CUE_FRAMES],
  shots: [
    { id: "shot1_pushin", startSf: 0, endSf: 42 },
    { id: "shot2a_sonny_snarl", startSf: 42, endSf: 56 },
    { id: "shot2b_weapon_glint", startSf: 56, endSf: 72 },
    { id: "shot3_boss_terror", startSf: 72, endSf: 106 },
    { id: "shot4_impact_slowmo", startSf: 106, endSf: 196, hitstopEndSf: 110 },
    { id: "shot5a_low_dutch", startSf: 196, endSf: 228, hitstopSf: 203 },
    { id: "shot5b_crane", startSf: 228, endSf: 258, hitstopSf: 235 },
    { id: "shot5c_climax_ecu", startSf: 258, endSf: 292, hitstopSf: 265 },
    { id: "shot6_pullback_finale", startSf: 292, endSf: 390, collapseSf: 296, stampSf: 312 },
  ],
  bosses,
};

const outDir = resolve(repoRoot, "art", "blender", "fatalities");
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "timeline.json");
writeFileSync(outPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`ok exported ${outPath} (${bosses.length} bosses, ${manifest.renderFrames} render frames @ ${manifest.fps}fps)`);
