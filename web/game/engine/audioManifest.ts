/**
 * Single source of truth for Sonny's Shining lazy-loaded 1930s audio assets.
 * All files live under web/public/game/audio/ and are deterministically generated
 * from original compositions/DSP in web/scripts/build-audio.ts (see LICENSES.md).
 *
 * Music loops are rendered with LOOP_PAD_SEC (100 ms) of circular pre-roll and post-roll
 * at 48 kHz mono so loopStart/loopEnd always land inside identical periodic signal across
 * Chrome, Firefox, and Safari regardless of LAME encoder delay handling.
 */
import type { BossId, StageId } from "../data/types";

export const AUDIO_BASE = "/game/audio/";
export const AUDIO_SAMPLE_RATE = 48_000;
export const LOOP_PAD_SEC = 0.1;

export type MusicTrackId =
  | "music-title.mp3"
  | "music-bertie.mp3"
  | "music-charlie.mp3"
  | "music-desi.mp3"
  | "music-tippi.mp3"
  | "music-bessie.mp3"
  | "music-chase.mp3"
  | "music-harry.mp3"
  | "music-ivy.mp3"
  | "music-kewpie.mp3"
  | "music-labyrinth.mp3"
  | "music-ending.mp3";

export type StingerId =
  | "stinger-bertie.mp3"
  | "stinger-charlie.mp3"
  | "stinger-desi.mp3"
  | "stinger-tippi.mp3"
  | "stinger-bessie.mp3"
  | "stinger-harry.mp3"
  | "stinger-ivy.mp3"
  | "stinger-kewpie.mp3";

export type GiggleId =
  | "lucy-giggle-1.mp3"
  | "lucy-giggle-2.mp3"
  | "lucy-giggle-3.mp3"
  | "lucy-giggle-4.mp3";

export type SfxId =
  | "sfx-punch-light.mp3"
  | "sfx-punch-heavy.mp3"
  | "sfx-towel-snap.mp3"
  | "sfx-catch-perfect.mp3"
  | "sfx-catch-good.mp3"
  | "sfx-glass-shatter.mp3"
  | "sfx-bowling-fire.mp3"
  | "sfx-boss-hit.mp3"
  | "sfx-hurt.mp3"
  | "sfx-ko.mp3"
  | "sfx-pickup.mp3"
  | "sfx-slip.mp3"
  | "sfx-crash.mp3"
  | "sfx-steam.mp3"
  | "sfx-transform.mp3"
  | "sfx-finisher.mp3"
  | "sfx-crow.mp3"
  | "sfx-unlock.mp3";

export type AudioId = MusicTrackId | StingerId | GiggleId | SfxId;

export interface MusicMeta {
  id: MusicTrackId;
  bpm: number;
  bars: number;
  /** Exact loop duration L in seconds (bars * 4 * 60 / bpm) */
  loopDuration: number;
  /** Start of periodic loop inside the padded MP3 (seconds) */
  loopStart: number;
  /** End of periodic loop inside the padded MP3 (seconds) */
  loopEnd: number;
}

function makeLoop(id: MusicTrackId, bpm: number, bars: number): MusicMeta {
  const loopDuration = (bars * 4 * 60) / bpm;
  return {
    id,
    bpm,
    bars,
    loopDuration,
    loopStart: LOOP_PAD_SEC,
    loopEnd: LOOP_PAD_SEC + loopDuration,
  };
}

export const MUSIC_MANIFEST: Record<MusicTrackId, MusicMeta> = {
  "music-title.mp3": makeLoop("music-title.mp3", 136, 8),
  "music-bertie.mp3": makeLoop("music-bertie.mp3", 164, 8),
  "music-charlie.mp3": makeLoop("music-charlie.mp3", 148, 8),
  "music-desi.mp3": makeLoop("music-desi.mp3", 168, 8),
  "music-tippi.mp3": makeLoop("music-tippi.mp3", 128, 8),
  "music-bessie.mp3": makeLoop("music-bessie.mp3", 156, 8),
  "music-chase.mp3": makeLoop("music-chase.mp3", 192, 8),
  "music-harry.mp3": makeLoop("music-harry.mp3", 146, 8),
  "music-ivy.mp3": makeLoop("music-ivy.mp3", 116, 4),
  "music-kewpie.mp3": makeLoop("music-kewpie.mp3", 174, 8),
  "music-labyrinth.mp3": makeLoop("music-labyrinth.mp3", 84, 4),
  "music-ending.mp3": makeLoop("music-ending.mp3", 96, 4),
};

export const MUSIC_BY_STAGE: Record<StageId, MusicTrackId> = {
  bertie: "music-bertie.mp3",
  charlie: "music-charlie.mp3",
  desi: "music-desi.mp3",
  tippi: "music-tippi.mp3",
  bessie: "music-bessie.mp3",
  chase: "music-chase.mp3",
  harry: "music-harry.mp3",
  ivy: "music-ivy.mp3",
  kewpie: "music-kewpie.mp3",
  labyrinth: "music-labyrinth.mp3",
};

export const STINGER_BY_STAGE: Partial<Record<StageId, StingerId>> = {
  bertie: "stinger-bertie.mp3",
  charlie: "stinger-charlie.mp3",
  desi: "stinger-desi.mp3",
  tippi: "stinger-tippi.mp3",
  bessie: "stinger-bessie.mp3",
  harry: "stinger-harry.mp3",
  ivy: "stinger-ivy.mp3",
  kewpie: "stinger-kewpie.mp3",
};

export const STINGER_BY_BOSS: Record<BossId, StingerId> = {
  bertie: "stinger-bertie.mp3",
  charlie: "stinger-charlie.mp3",
  desi: "stinger-desi.mp3",
  tippi: "stinger-tippi.mp3",
  bessie: "stinger-bessie.mp3",
  harry: "stinger-harry.mp3",
  ivy: "stinger-ivy.mp3",
  kewpie: "stinger-kewpie.mp3",
};

export const LUCY_GIGGLES: readonly GiggleId[] = [
  "lucy-giggle-1.mp3",
  "lucy-giggle-2.mp3",
  "lucy-giggle-3.mp3",
  "lucy-giggle-4.mp3",
] as const;

export const CORE_SFX_IDS: readonly SfxId[] = [
  "sfx-punch-light.mp3",
  "sfx-punch-heavy.mp3",
  "sfx-towel-snap.mp3",
  "sfx-catch-perfect.mp3",
  "sfx-catch-good.mp3",
  "sfx-glass-shatter.mp3",
  "sfx-bowling-fire.mp3",
  "sfx-boss-hit.mp3",
  "sfx-hurt.mp3",
  "sfx-ko.mp3",
  "sfx-pickup.mp3",
  "sfx-slip.mp3",
  "sfx-crash.mp3",
  "sfx-steam.mp3",
  "sfx-transform.mp3",
  "sfx-finisher.mp3",
  "sfx-crow.mp3",
  "sfx-unlock.mp3",
] as const;

/** Shared SFX & Lucy giggle pack lazy-loaded right after start-gate dismissal (0 KB pre-gate). */
export const CORE_AUDIO_IDS: readonly AudioId[] = [...CORE_SFX_IDS, ...LUCY_GIGGLES];

/** Per-stage lazy-loaded music & stinger bundle. */
export const STAGE_AUDIO_IDS: Record<StageId, readonly AudioId[]> = {
  bertie: ["music-bertie.mp3", "stinger-bertie.mp3"],
  charlie: ["music-charlie.mp3", "stinger-charlie.mp3"],
  desi: ["music-desi.mp3", "stinger-desi.mp3"],
  tippi: ["music-tippi.mp3", "stinger-tippi.mp3"],
  bessie: ["music-bessie.mp3", "stinger-bessie.mp3"],
  chase: ["music-chase.mp3"],
  harry: ["music-harry.mp3", "stinger-harry.mp3"],
  ivy: ["music-ivy.mp3", "stinger-ivy.mp3"],
  kewpie: ["music-kewpie.mp3", "stinger-kewpie.mp3"],
  labyrinth: ["music-labyrinth.mp3", "music-ending.mp3"],
};

export const ALL_MUSIC_IDS: readonly MusicTrackId[] = Object.keys(MUSIC_MANIFEST) as MusicTrackId[];
export const ALL_STINGER_IDS: readonly StingerId[] = Object.values(STINGER_BY_BOSS);

/** Deduplicated manifest of all 42 runtime audio assets. */
export const ALL_AUDIO_IDS: readonly AudioId[] = [
  ...ALL_MUSIC_IDS,
  ...ALL_STINGER_IDS,
  ...LUCY_GIGGLES,
  ...CORE_SFX_IDS,
];

/** Pinned buffers exempt from stage LRU eviction. */
export const PINNED_AUDIO_IDS: ReadonlySet<AudioId> = new Set<AudioId>([
  "music-title.mp3",
  ...CORE_AUDIO_IDS,
]);

/** Clamp loop boundaries safely against the actual decoded buffer duration. */
export function clampLoopBounds(meta: MusicMeta, bufferDuration: number): { loopStart: number; loopEnd: number; offset: number } {
  if (!Number.isFinite(bufferDuration) || bufferDuration <= 0.25) {
    const safeEnd = Math.max(0.05, Number.isFinite(bufferDuration) ? bufferDuration : 1);
    return { loopStart: 0, loopEnd: safeEnd, offset: 0 };
  }
  const loopStart = Math.max(0, Math.min(meta.loopStart, bufferDuration - 0.15));
  const loopEnd = Math.max(loopStart + 0.1, Math.min(meta.loopEnd, bufferDuration));
  return { loopStart, loopEnd, offset: loopStart };
}
