import { BOSS_IDS, CAMPAIGN, getStage, isValidStageId } from "../data/campaign";
import type { BossId, StageId, StageKind } from "../data/types";

export const SAVE_KEY = "sonnys-shining/save/v1";

export type CheckpointKind = "room" | "boss" | "chase" | "labyrinth";

export interface Settings {
  volume: number; // 0..1
  muted: boolean;
  shake: number; // 0..1
  reducedFlashing: boolean;
  /** 1930s celluloid film grain + vignette + subtle edge flicker (flicker disabled under reducedFlashing) */
  filmGrain: boolean;
  /** Forward-compatibility bag preserving any unknown nested settings keys from newer builds */
  extra?: Record<string, unknown>;
}

export interface SaveData {
  version: 1;
  bestScore: number;
  /** highest stage index reached (0..CAMPAIGN.length - 1) */
  levelReached: number;
  /** true once Bertie has been finished (Phase 1 compatibility) */
  clearedBertie: boolean;
  /** reached a boss door at least once (Phase 1 compatibility) */
  reachedBoss: boolean;
  /** Phase 2: cleared stage IDs from CAMPAIGN */
  clearedStages: StageId[];
  /** Phase 2: current campaign stage index (0..CAMPAIGN.length - 1) */
  currentStage: number;
  /** Phase 2: saved checkpoint mode within currentStage */
  checkpoint: CheckpointKind;
  /** Phase 2: saved checkpoint segment (0..2) for Bonus Chase */
  chaseCheckpoint: number;
  /** Phase 2: unlocked Ball Launcher (after clearing Level 4 Tippi) */
  unlockedLauncher: boolean;
  /** Phase 2: completed full campaign through Dawn Ending */
  completedCampaign: boolean;
  /** Phase 2: best score per stage ID */
  stageBest: Partial<Record<StageId, number>>;
  /** Boss IDs whose 3D cinematic fatality has been watched at least once (enables SKIP on repeat viewings) */
  seenFatalities: BossId[];
  settings: Settings;
  /** Forward-compatibility bag preserving any unknown top-level keys from newer builds */
  extra?: Record<string, unknown>;
}

export interface SaveDefaultsOpts {
  prefersReducedMotion?: boolean;
}

const KNOWN_KEYS = new Set([
  "version",
  "bestScore",
  "levelReached",
  "clearedBertie",
  "reachedBoss",
  "clearedStages",
  "currentStage",
  "checkpoint",
  "chaseCheckpoint",
  "unlockedLauncher",
  "completedCampaign",
  "stageBest",
  "seenFatalities",
  "settings",
]);

const KNOWN_SETTINGS_KEYS = new Set(["volume", "muted", "shake", "reducedFlashing", "filmGrain"]);

/** Default starting checkpoint kind for a campaign stage kind. */
export function checkpointForKind(kind: StageKind): CheckpointKind {
  if (kind === "chase") return "chase";
  if (kind === "labyrinth") return "labyrinth";
  return "room";
}

export function defaultSave(opts: SaveDefaultsOpts = {}): SaveData {
  const reduced = opts.prefersReducedMotion === true;
  return {
    version: 1,
    bestScore: 0,
    levelReached: 0,
    clearedBertie: false,
    reachedBoss: false,
    clearedStages: [],
    currentStage: 0,
    checkpoint: "room",
    chaseCheckpoint: 0,
    unlockedLauncher: false,
    completedCampaign: false,
    stageBest: {},
    seenFatalities: [],
    settings: { volume: 0.8, muted: false, shake: reduced ? 0 : 1, reducedFlashing: reduced, filmGrain: true },
  };
}

const num = (v: unknown, d: number, lo: number, hi: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;

const MAX_STAGE_IDX = CAMPAIGN.length - 1;

function validCheckpoint(v: unknown, fallback: CheckpointKind): CheckpointKind {
  return v === "room" || v === "boss" || v === "chase" || v === "labyrinth" ? v : fallback;
}

/** Parse saved JSON defensively; migrates Phase 1 saves cleanly and preserves unknown keys (top-level & nested settings). */
export function parseSave(raw: string | null | undefined, opts: SaveDefaultsOpts = {}): SaveData {
  const d = defaultSave(opts);
  if (!raw) return d;
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    return d;
  }
  if (!o || typeof o !== "object" || Array.isArray(o)) return d;
  const r = o as Record<string, unknown>;
  const s = (r.settings && typeof r.settings === "object" && !Array.isArray(r.settings) ? r.settings : {}) as Record<
    string,
    unknown
  >;

  // Filter clearedStages against CAMPAIGN IDs & deduplicate
  const clearedSet = new Set<StageId>();
  if (Array.isArray(r.clearedStages)) {
    for (const item of r.clearedStages) {
      if (typeof item === "string" && isValidStageId(item)) clearedSet.add(item);
    }
  }
  const clearedBertie = r.clearedBertie === true || clearedSet.has("bertie");
  if (clearedBertie) clearedSet.add("bertie");

  // Compute first uncleared stage index in campaign order
  let firstUncleared = MAX_STAGE_IDX;
  for (let i = 0; i < CAMPAIGN.length; i++) {
    if (!clearedSet.has(CAMPAIGN[i].id)) {
      firstUncleared = i;
      break;
    }
  }
  const completedCampaign = r.completedCampaign === true || clearedSet.has("labyrinth");
  const reachedBoss = r.reachedBoss === true;

  // Migrate Phase 1 progress cleanly
  let currentStage = Math.floor(num(r.currentStage, clearedBertie ? 1 : 0, 0, MAX_STAGE_IDX));
  if (clearedBertie && r.currentStage === undefined) currentStage = Math.max(currentStage, 1);
  if (!completedCampaign) currentStage = Math.min(currentStage, firstUncleared);

  const defaultCp: CheckpointKind = reachedBoss && !clearedBertie ? "boss" : "room";
  const stageKind = getStage(currentStage).kind;
  let checkpoint = validCheckpoint(r.checkpoint, defaultCp);
  // Normalize corrupt save pairing an incompatible checkpoint kind with currentStage (while allowing "boss" on "level"!)
  if (stageKind === "level") {
    if (checkpoint !== "room" && checkpoint !== "boss") checkpoint = "room";
  } else {
    checkpoint = checkpointForKind(stageKind);
  }

  const rawReached = Math.floor(num(r.levelReached, 0, 0, MAX_STAGE_IDX));
  const levelReached = Math.min(MAX_STAGE_IDX, Math.max(rawReached, currentStage, clearedBertie ? 1 : 0));

  const stageBest: Partial<Record<StageId, number>> = {};
  if (r.stageBest && typeof r.stageBest === "object" && !Array.isArray(r.stageBest)) {
    for (const [k, v] of Object.entries(r.stageBest as Record<string, unknown>)) {
      if (isValidStageId(k)) stageBest[k] = Math.floor(num(v, 0, 0, 1e9));
    }
  }

  const unlockedLauncher = r.unlockedLauncher === true || clearedSet.has("tippi");

  const seenSet = new Set<BossId>();
  if (Array.isArray(r.seenFatalities)) {
    for (const item of r.seenFatalities) {
      if (typeof item === "string" && BOSS_IDS.includes(item as BossId)) {
        seenSet.add(item as BossId);
      }
    }
  }
  const seenFatalities = BOSS_IDS.filter((id) => seenSet.has(id));

  // Preserve unknown top-level keys for forward compatibility
  let extra: Record<string, unknown> | undefined;
  for (const [k, v] of Object.entries(r)) {
    if (!KNOWN_KEYS.has(k)) {
      if (!extra) extra = {};
      extra[k] = v;
    }
  }

  // Preserve unknown nested settings keys for forward compatibility
  let settingsExtra: Record<string, unknown> | undefined;
  for (const [k, v] of Object.entries(s)) {
    if (!KNOWN_SETTINGS_KEYS.has(k)) {
      if (!settingsExtra) settingsExtra = {};
      settingsExtra[k] = v;
    }
  }

  const settings: Settings = {
    volume: num(s.volume, d.settings.volume, 0, 1),
    muted: s.muted === true,
    shake: num(s.shake, d.settings.shake, 0, 1),
    reducedFlashing: typeof s.reducedFlashing === "boolean" ? s.reducedFlashing : d.settings.reducedFlashing,
    filmGrain: typeof s.filmGrain === "boolean" ? s.filmGrain : d.settings.filmGrain,
  };
  if (settingsExtra) settings.extra = settingsExtra;

  const out: SaveData = {
    version: 1,
    bestScore: Math.floor(num(r.bestScore, 0, 0, 1e9)),
    levelReached,
    clearedBertie,
    reachedBoss,
    clearedStages: CAMPAIGN.map((c) => c.id).filter((id) => clearedSet.has(id)),
    currentStage,
    checkpoint,
    chaseCheckpoint: Math.floor(num(r.chaseCheckpoint, 0, 0, 2)),
    unlockedLauncher,
    completedCampaign,
    stageBest,
    seenFatalities,
    settings,
  };
  if (extra) out.extra = extra;
  return out;
}

export function serializeSave(s: SaveData): string {
  const { extra, settings, ...known } = s;
  const { extra: settingsExtra, ...knownSettings } = settings;
  const mergedSettings = settingsExtra ? { ...settingsExtra, ...knownSettings } : knownSettings;
  const payload = { ...known, settings: mergedSettings };
  return JSON.stringify(extra ? { ...extra, ...payload } : payload);
}

/** Minimal storage interface so tests can pass a fake. */
export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export function loadSave(kv: KV | null, opts: SaveDefaultsOpts = {}): SaveData {
  try {
    return parseSave(kv?.getItem(SAVE_KEY), opts);
  } catch {
    return defaultSave(opts);
  }
}

export function writeSave(kv: KV | null, s: SaveData) {
  try {
    kv?.setItem(SAVE_KEY, serializeSave(s));
  } catch {
    /* storage full / private mode: ignore */
  }
}
