export const SAVE_KEY = "sonnys-shining/save/v1";

export interface Settings {
  volume: number; // 0..1
  muted: boolean;
  shake: number; // 0..1
  reducedFlashing: boolean;
}

export interface SaveData {
  version: 1;
  bestScore: number;
  /** highest level index reached (0 = Bertie's) */
  levelReached: number;
  /** true once Bertie has been finished */
  clearedBertie: boolean;
  /** reached the Bertie fight at least once (enables Continue at the boss door) */
  reachedBoss: boolean;
  settings: Settings;
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    bestScore: 0,
    levelReached: 0,
    clearedBertie: false,
    reachedBoss: false,
    settings: { volume: 0.8, muted: false, shake: 1, reducedFlashing: false },
  };
}

const num = (v: unknown, d: number, lo: number, hi: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;

/** Parse saved JSON defensively; any corruption falls back to defaults field by field. */
export function parseSave(raw: string | null | undefined): SaveData {
  const d = defaultSave();
  if (!raw) return d;
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    return d;
  }
  if (!o || typeof o !== "object") return d;
  const r = o as Record<string, unknown>;
  const s = (r.settings && typeof r.settings === "object" ? r.settings : {}) as Record<string, unknown>;
  return {
    version: 1,
    bestScore: Math.floor(num(r.bestScore, 0, 0, 1e9)),
    levelReached: Math.floor(num(r.levelReached, 0, 0, 9)),
    clearedBertie: r.clearedBertie === true,
    reachedBoss: r.reachedBoss === true,
    settings: {
      volume: num(s.volume, d.settings.volume, 0, 1),
      muted: s.muted === true,
      shake: num(s.shake, d.settings.shake, 0, 1),
      reducedFlashing: s.reducedFlashing === true,
    },
  };
}

export const serializeSave = (s: SaveData) => JSON.stringify(s);

/** Minimal storage interface so tests can pass a fake. */
export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export function loadSave(kv: KV | null): SaveData {
  try {
    return parseSave(kv?.getItem(SAVE_KEY));
  } catch {
    return defaultSave();
  }
}

export function writeSave(kv: KV | null, s: SaveData) {
  try {
    kv?.setItem(SAVE_KEY, serializeSave(s));
  } catch {
    /* storage full / private mode: ignore */
  }
}
