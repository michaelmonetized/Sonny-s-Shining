/**
 * Dedicated lazy loader for content-hashed 1930s hand-inked overhaul atlases under /game/overhaul/.
 * Kept strictly separate from assets.ts so legacy Stage/Core manifest tests stay untouched,
 * while guaranteeing 0 KB overhaul download before Start Gate, deduplicated decode(), and <= 3 concurrent fetches.
 */
import type { StageId } from "../data/types";
import type { ImageLike } from "./assets";
import {
  OVERHAUL_BASE,
  SHARED_OVERHAUL_KEYS,
  STAGE_OVERHAUL_KEYS,
  type OverhaulAtlasKey,
  OVERHAUL_FILES,
} from "../render/atlasData";

export type OverhaulImages = Partial<Record<OverhaulAtlasKey, HTMLImageElement>>;

export interface OverhaulLoaderOptions {
  base?: string;
  timeoutMs?: number;
  maxConcurrency?: number;
  createImage?: () => ImageLike;
}

export interface OverhaulLoader {
  readonly images: OverhaulImages;
  ensureShared(onProgress?: (done: number, total: number) => void): Promise<void>;
  isSharedSettled(): boolean;
  ensureStage(stageId: StageId, onProgress?: (done: number, total: number) => void): Promise<void>;
  prefetchStage(stageId: StageId): void;
  isStageSettled(stageId: StageId): boolean;
  dispose(): void;
}

export function createOverhaulLoader(opts: OverhaulLoaderOptions = {}): OverhaulLoader {
  const base = opts.base ?? OVERHAUL_BASE;
  const timeoutMs = opts.timeoutMs ?? 12_000;
  const maxConcurrency = Math.max(1, opts.maxConcurrency ?? 3);
  const makeImage = opts.createImage ?? (() => new Image() as unknown as ImageLike);

  const images: OverhaulImages = {};
  const inFlight = new Map<OverhaulAtlasKey, Promise<void>>();
  const settledStages = new Set<StageId>();
  let sharedSettled = SHARED_OVERHAUL_KEYS.length === 0;
  let sharedPromise: Promise<void> | null = null;
  let disposed = false;

  const activeTimers = new Set<ReturnType<typeof setTimeout>>();
  const activeImgs = new Set<ImageLike>();

  // Bounded concurrency queue
  let running = 0;
  const queue: Array<() => void> = [];
  const acquire = () =>
    new Promise<void>((resolve) => {
      if (running < maxConcurrency) {
        running++;
        resolve();
      } else {
        queue.push(() => {
          running++;
          resolve();
        });
      }
    });
  const release = () => {
    running = Math.max(0, running - 1);
    const next = queue.shift();
    if (next) next();
  };

  const loadOne = (key: OverhaulAtlasKey): Promise<void> => {
    const file = OVERHAUL_FILES[key];
    if (disposed || images[key] || !file) return Promise.resolve();
    const existing = inFlight.get(key);
    if (existing) return existing;

    const p = (async () => {
      await acquire();
      if (disposed || images[key]) {
        release();
        return;
      }
      await new Promise<void>((resolve) => {
        const img = makeImage();
        activeImgs.add(img);
        let done = false;
        let decodeStarted = false;

        const finish = (ok: boolean) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          activeTimers.delete(timer);
          activeImgs.delete(img);
          img.onload = null;
          img.onerror = null;
          if (!disposed && ok && img.naturalWidth > 0) {
            images[key] = img as unknown as HTMLImageElement;
          } else if (!ok) {
            img.src = "";
          }
          resolve();
        };

        const timer = setTimeout(() => finish(false), timeoutMs);
        activeTimers.add(timer);

        img.decoding = "async";
        img.onerror = () => finish(false);
        img.onload = () => {
          if (!decodeStarted && typeof img.decode === "function") {
            decodeStarted = true;
            img.decode().then(
              () => finish(true),
              () => finish(img.naturalWidth > 0),
            );
          } else {
            finish(true);
          }
        };
        img.src = base + file;
      });
      release();
    })().finally(() => {
      inFlight.delete(key);
    });

    inFlight.set(key, p);
    return p;
  };

  const loadList = async (keys: readonly OverhaulAtlasKey[], onProgress?: (done: number, total: number) => void) => {
    if (keys.length === 0) {
      onProgress?.(0, 0);
      return;
    }
    let done = 0;
    onProgress?.(0, keys.length);
    await Promise.allSettled(
      keys.map(async (k) => {
        await loadOne(k);
        done++;
        if (!disposed) onProgress?.(done, keys.length);
      }),
    );
  };

  return {
    images,
    async ensureShared(onProgress) {
      if (disposed) return;
      if (SHARED_OVERHAUL_KEYS.length === 0) {
        sharedSettled = true;
        onProgress?.(0, 0);
        return;
      }
      if (!sharedPromise) {
        sharedPromise = loadList(SHARED_OVERHAUL_KEYS, onProgress).finally(() => {
          if (!disposed) {
            sharedSettled = true;
            if (SHARED_OVERHAUL_KEYS.some((k) => !images[k])) sharedPromise = null;
          }
        });
      }
      await sharedPromise;
    },
    isSharedSettled() {
      return sharedSettled || SHARED_OVERHAUL_KEYS.every((k) => !!images[k]);
    },
    async ensureStage(stageId, onProgress) {
      const keys = STAGE_OVERHAUL_KEYS[stageId] ?? [];
      if (keys.length === 0) {
        settledStages.add(stageId);
        onProgress?.(0, 0);
        return;
      }
      await loadList(keys, onProgress);
      settledStages.add(stageId);
    },
    prefetchStage(stageId) {
      if (disposed) return;
      const keys = STAGE_OVERHAUL_KEYS[stageId] ?? [];
      if (keys.length === 0) {
        settledStages.add(stageId);
        return;
      }
      void loadList(keys).then(() => {
        if (!disposed && keys.every((k) => !!images[k])) settledStages.add(stageId);
      });
    },
    isStageSettled(stageId) {
      const keys = STAGE_OVERHAUL_KEYS[stageId] ?? [];
      return keys.length === 0 || settledStages.has(stageId) || keys.every((k) => !!images[k]);
    },
    dispose() {
      disposed = true;
      queue.length = 0;
      for (const t of activeTimers) clearTimeout(t);
      activeTimers.clear();
      for (const img of activeImgs) {
        img.onload = null;
        img.onerror = null;
        img.src = "";
      }
      activeImgs.clear();
      inFlight.clear();
    },
  };
}
