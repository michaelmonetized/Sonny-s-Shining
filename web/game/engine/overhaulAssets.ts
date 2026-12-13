/**
 * Dedicated lazy loader for content-hashed 1930s hand-inked overhaul atlases under /game/overhaul/.
 * Kept strictly separate from assets.ts so legacy Stage/Core manifest tests stay untouched,
 * while guaranteeing:
 * - 0 KB overhaul download before Start Gate
 * - Deduplicated decode() and <= 3 concurrent fetches
 * - Bounded LRU stage eviction (`maxLoadedStages` default 2) keeping simultaneous decoded RGBA < 128 MB
 * - Shared multi-stage key retention (e.g. `patron-actors` across `tippi` & `bessie`)
 * - Active-stage pinning (`pinStage` / `pinStages`), per-stage epoch isolation, and zero bitmap leaks on eviction/dispose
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
  /** Maximum number of overhauled stages kept resident simultaneously (default 2 -> strictly < 128 MB RGBA). */
  maxLoadedStages?: number;
  createImage?: () => ImageLike;
}

export interface OverhaulLoader {
  readonly images: OverhaulImages;
  ensureShared(onProgress?: (done: number, total: number) => void): Promise<void>;
  /** Speculatively fetch shared overhaul atlases post-gate without deadlocking or suppressing explicit retry on transient failure. */
  prefetchShared(): void;
  isSharedSettled(): boolean;
  ensureStage(stageId: StageId, onProgress?: (done: number, total: number) => void): Promise<void>;
  prefetchStage(stageId: StageId): void;
  /** Pin the currently active stage (or null on un-overhauled stages) so prefetch never evicts it mid-stage. */
  pinStage(stageId: StageId | null): void;
  /** Pin multiple stages simultaneously (e.g. 2-stage Gallery pages) so sibling stages never evict each other. */
  pinStages(stageIds: readonly StageId[]): void;
  getLoadedStages(): readonly StageId[];
  isStageSettled(stageId: StageId): boolean;
  dispose(): void;
}

const SHARED_KEY_SET = new Set<OverhaulAtlasKey>(SHARED_OVERHAUL_KEYS);

function stageKeys(stageId: StageId): readonly OverhaulAtlasKey[] {
  return STAGE_OVERHAUL_KEYS[stageId] ?? [];
}

function releaseImageElement(img: HTMLImageElement | ImageLike) {
  img.onload = null;
  img.onerror = null;
  img.src = "";
}

export function createOverhaulLoader(opts: OverhaulLoaderOptions = {}): OverhaulLoader {
  const base = opts.base ?? OVERHAUL_BASE;
  const timeoutMs = opts.timeoutMs ?? 12_000;
  const maxConcurrency = Math.max(1, opts.maxConcurrency ?? 3);
  const maxLoadedStages = Math.max(1, opts.maxLoadedStages ?? 2);
  const makeImage = opts.createImage ?? (() => new Image() as unknown as ImageLike);

  const images: OverhaulImages = {};
  const inFlight = new Map<OverhaulAtlasKey, Promise<void>>();
  const settledStages = new Set<StageId>();
  const stageOrder: StageId[] = []; // head = LRU, tail = MRU
  const pinnedStages = new Set<StageId>();
  const stageEpoch = new Map<StageId, number>();

  let sharedSettled = SHARED_OVERHAUL_KEYS.length === 0;
  let sharedPromise: Promise<void> | null = null;
  let sharedExplicitRequested = false;
  let sharedDoneCount = 0;
  const sharedListeners = new Set<(done: number, total: number) => void>();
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

  const isKeyWanted = (key: OverhaulAtlasKey): boolean => {
    if (SHARED_KEY_SET.has(key)) return true;
    for (const s of stageOrder) {
      if (stageKeys(s).includes(key)) return true;
    }
    for (const s of pinnedStages) {
      if (stageKeys(s).includes(key)) return true;
    }
    return false;
  };

  const evictIfNeeded = (protectedStage?: StageId) => {
    while (stageOrder.length > maxLoadedStages) {
      const idx = stageOrder.findIndex((s) => s !== protectedStage && !pinnedStages.has(s));
      if (idx === -1) break;
      const [evicted] = stageOrder.splice(idx, 1);
      settledStages.delete(evicted);
      stageEpoch.set(evicted, (stageEpoch.get(evicted) ?? 0) + 1);

      const retained = new Set<OverhaulAtlasKey>(SHARED_OVERHAUL_KEYS);
      for (const s of stageOrder) {
        for (const k of stageKeys(s)) retained.add(k);
      }
      for (const s of pinnedStages) {
        for (const k of stageKeys(s)) retained.add(k);
      }

      for (const key of stageKeys(evicted)) {
        if (!retained.has(key)) {
          const img = images[key];
          if (img) {
            releaseImageElement(img);
            delete images[key];
          }
        }
      }
    }
  };

  const touchStage = (stageId: StageId, pinSingle: boolean): number => {
    const keys = stageKeys(stageId);
    if (keys.length === 0) return stageEpoch.get(stageId) ?? 0;

    const existingIdx = stageOrder.indexOf(stageId);
    if (existingIdx >= 0) stageOrder.splice(existingIdx, 1);
    stageOrder.push(stageId);

    if (pinSingle) {
      // Preserve an existing multi-stage pin (e.g. Gallery 2-stage page) if this stage is already pinned!
      if (!pinnedStages.has(stageId)) {
        pinnedStages.clear();
        pinnedStages.add(stageId);
      }
    }
    evictIfNeeded(stageId);
    return stageEpoch.get(stageId) ?? 0;
  };

  const loadOne = (key: OverhaulAtlasKey): Promise<void> => {
    const file = OVERHAUL_FILES[key];
    if (disposed || images[key] || !file || !isKeyWanted(key)) return Promise.resolve();
    const existing = inFlight.get(key);
    if (existing) return existing;

    const p: Promise<void> = (async () => {
      await acquire();
      if (disposed || images[key] || !isKeyWanted(key)) {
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
          if (!disposed && ok && img.naturalWidth > 0 && isKeyWanted(key)) {
            images[key] = img as unknown as HTMLImageElement;
          } else {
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
      if (inFlight.get(key) === p) inFlight.delete(key);
      if (!disposed) evictIfNeeded();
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

  const startSharedLoad = (explicit: boolean, onProgress?: (done: number, total: number) => void): Promise<void> => {
    if (disposed) return Promise.resolve();
    const total = SHARED_OVERHAUL_KEYS.length;
    if (total === 0) {
      sharedSettled = true;
      onProgress?.(0, 0);
      return Promise.resolve();
    }
    if (explicit) sharedExplicitRequested = true;
    if (SHARED_OVERHAUL_KEYS.every((k) => !!images[k])) {
      sharedSettled = true;
      sharedDoneCount = total;
      onProgress?.(total, total);
      return Promise.resolve();
    }
    if (onProgress) {
      sharedListeners.add(onProgress);
      if (sharedPromise) onProgress(sharedDoneCount, total);
    }
    if (!sharedPromise) {
      sharedDoneCount = 0;
      const notify = (done: number, tot: number) => {
        sharedDoneCount = done;
        if (disposed) return;
        for (const cb of sharedListeners) cb(done, tot);
      };
      sharedPromise = loadList(SHARED_OVERHAUL_KEYS, notify).finally(() => {
        sharedListeners.clear();
        if (!disposed) {
          const allLoaded = SHARED_OVERHAUL_KEYS.every((k) => !!images[k]);
          if (allLoaded || sharedExplicitRequested) {
            sharedSettled = true;
          }
          if (!allLoaded) {
            sharedPromise = null;
            sharedExplicitRequested = false;
          }
        }
      });
    }
    return sharedPromise;
  };

  return {
    images,
    async ensureShared(onProgress) {
      await startSharedLoad(true, onProgress);
    },
    prefetchShared() {
      void startSharedLoad(false);
    },
    isSharedSettled() {
      return sharedSettled || SHARED_OVERHAUL_KEYS.every((k) => !!images[k]);
    },
    pinStage(stageId) {
      if (disposed) return;
      pinnedStages.clear();
      if (stageId && stageKeys(stageId).length > 0) {
        pinnedStages.add(stageId);
        const idx = stageOrder.indexOf(stageId);
        if (idx >= 0) {
          stageOrder.splice(idx, 1);
          stageOrder.push(stageId);
        }
      }
      evictIfNeeded(stageId ?? undefined);
    },
    pinStages(stageIds) {
      if (disposed) return;
      pinnedStages.clear();
      for (const id of stageIds) {
        if (stageKeys(id).length > 0) {
          if (pinnedStages.size >= maxLoadedStages && !pinnedStages.has(id)) break;
          pinnedStages.add(id);
          const idx = stageOrder.indexOf(id);
          if (idx >= 0) {
            stageOrder.splice(idx, 1);
            stageOrder.push(id);
          }
        }
      }
      evictIfNeeded();
    },
    getLoadedStages() {
      return [...stageOrder];
    },
    async ensureStage(stageId, onProgress) {
      if (disposed) return;
      const keys = stageKeys(stageId);
      if (keys.length === 0) {
        settledStages.add(stageId);
        onProgress?.(0, 0);
        return;
      }
      const ep = touchStage(stageId, true);
      await loadList(keys, onProgress);
      if (!disposed && stageOrder.includes(stageId) && (stageEpoch.get(stageId) ?? 0) === ep) {
        settledStages.add(stageId);
      }
    },
    prefetchStage(stageId) {
      if (disposed) return;
      const keys = stageKeys(stageId);
      if (keys.length === 0) {
        settledStages.add(stageId);
        return;
      }
      // If pinned stages already fill the LRU budget, skip speculative prefetch so we never exceed maxLoadedStages
      if (pinnedStages.size >= maxLoadedStages && !pinnedStages.has(stageId)) {
        return;
      }
      const ep = touchStage(stageId, false);
      void loadList(keys).then(() => {
        if (
          !disposed &&
          stageOrder.includes(stageId) &&
          (stageEpoch.get(stageId) ?? 0) === ep &&
          keys.every((k) => !!images[k])
        ) {
          settledStages.add(stageId);
        }
      });
    },
    isStageSettled(stageId) {
      const keys = stageKeys(stageId);
      if (keys.length === 0) return true;
      return stageOrder.includes(stageId) && (settledStages.has(stageId) || keys.every((k) => !!images[k]));
    },
    dispose() {
      disposed = true;
      queue.length = 0;
      for (const t of activeTimers) clearTimeout(t);
      activeTimers.clear();
      for (const img of activeImgs) {
        releaseImageElement(img);
      }
      activeImgs.clear();
      for (const key of Object.keys(images) as OverhaulAtlasKey[]) {
        const img = images[key];
        if (img) releaseImageElement(img);
        delete images[key];
      }
      inFlight.clear();
      sharedListeners.clear();
      sharedPromise = null;
      stageOrder.length = 0;
      settledStages.clear();
      pinnedStages.clear();
      stageEpoch.clear();
    },
  };
}
