import type { StageId } from "../data/types";

/** Minimal core bundle loaded before dismissing the start gate (~278 KB total). */
export const CORE_ASSETS = ["keyart-full.jpg", "letter-sonny.png"] as const;

/** Shared hero / Lucy / narrative cutouts prefetched right after the gate opens. */
export const SHARED_ASSETS = [
  "sonny-bowl.png",
  "sonny-rear.png",
  "lucy-front.png",
  "lucy-rear.png",
  "letter-lucy.png",
] as const;

/** Per-stage lazy-loaded bundles: Phase 2 cutouts only download when that stage is entered/prefetched. */
export const STAGE_ASSETS = {
  bertie: [
    "wall-room.jpg",
    "wall-barfront.png",
    "bertie-juggle.png",
    "bertie-crossed.png",
    "bertie-ears.png",
    "prop-bottle.png",
    "prop-shaker.png",
    "prop-martini.png",
    "letter-berties.png",
    "letter-bertie.png",
    "ens-waitresses.png",
  ],
  charlie: ["charlie-a.png", "charlie-b.png", "letter-charlie.png", "ens-kitchen.png", "prop-pan.png"],
  desi: ["desi-a.png", "desi-b.png", "letter-desi.png", "ens-tenants.png"],
  tippi: ["tippi-a.png", "tippi-b.png", "letter-tippi.png", "ens-patrons.png"],
  bessie: ["bessie-a.png", "bessie-b.png", "bessie-booth.png", "letter-bessie.png", "ens-bouncer.png", "ens-patrons.png", "prop-record.png"],
  chase: [],
  harry: ["harry-a.png", "harry-b.png", "letter-harry.png", "ens-mechanics.png", "prop-muffler.png"],
  ivy: ["ivy-a.png", "ivy-b.png", "letter-ivy.png", "ens-dockers.png", "prop-lamp.png"],
  kewpie: ["kewpie-a.png", "kewpie-b.png", "letter-kewpie.png", "ens-sailors.png"],
  labyrinth: [],
} as const satisfies Record<StageId, readonly string[]>;

type StageAssetId = (typeof STAGE_ASSETS)[StageId][number];
export type AssetId = (typeof CORE_ASSETS)[number] | (typeof SHARED_ASSETS)[number] | StageAssetId;
export type Assets = Partial<Record<AssetId, HTMLImageElement>>;

/** Deduplicated manifest of every canonical runtime asset (used by render-frames, tests, deploy check). */
export const ALL_ASSET_IDS: readonly AssetId[] = Array.from(
  new Set<AssetId>([
    ...CORE_ASSETS,
    ...SHARED_ASSETS,
    ...(Object.values(STAGE_ASSETS).flat() as AssetId[]),
  ]),
);

export const ASSET_BASE = "/game/canon/";
export const DEFAULT_LOAD_TIMEOUT_MS = 10_000;

export interface ImageLike {
  decoding: string;
  src: string;
  naturalWidth: number;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  decode?: () => Promise<void>;
}

export interface AssetLoaderOptions {
  base?: string;
  timeoutMs?: number;
  createImage?: () => ImageLike;
}

export interface AssetLoader {
  readonly assets: Assets;
  loadCore(onProgress?: (done: number, total: number) => void): Promise<void>;
  ensureShared(): Promise<void>;
  ensureStage(stageId: StageId, onProgress?: (done: number, total: number) => void): Promise<void>;
  prefetchStage(stageId: StageId): void;
  isStageSettled(stageId: StageId): boolean;
  dispose(): void;
}

export function createAssetLoader(opts: AssetLoaderOptions = {}): AssetLoader {
  const base = opts.base ?? ASSET_BASE;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_LOAD_TIMEOUT_MS;
  const makeImage = opts.createImage ?? (() => new Image() as unknown as ImageLike);

  const assets: Assets = {};
  const inFlight = new Map<AssetId, Promise<void>>();
  const settledStages = new Set<StageId>();
  const failedIds = new Set<AssetId>();
  const activeTimers = new Set<ReturnType<typeof setTimeout>>();
  const activeImgs = new Set<ImageLike>();
  let sharedPromise: Promise<void> | null = null;
  let disposed = false;

  const loadOne = (id: AssetId): Promise<void> => {
    if (disposed || assets[id]) return Promise.resolve();
    const existing = inFlight.get(id);
    if (existing) return existing;

    const p = new Promise<void>((resolve) => {
      const img = makeImage();
      activeImgs.add(img);
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        activeTimers.delete(timer);
        activeImgs.delete(img);
        img.onload = null;
        img.onerror = null;
        if (!disposed && ok && img.naturalWidth > 0) {
          assets[id] = img as unknown as HTMLImageElement;
          failedIds.delete(id);
        } else {
          failedIds.add(id);
          if (!ok) img.src = "";
        }
        resolve();
      };

      const timer = setTimeout(() => finish(false), timeoutMs);
      activeTimers.add(timer);

      img.decoding = "async";
      img.onerror = () => finish(false);
      img.onload = () => {
        if (typeof img.decode === "function") {
          img.decode().then(() => finish(true), () => finish(img.naturalWidth > 0));
        } else {
          finish(true);
        }
      };
      img.src = base + id;
      // Some environments resolve decode() directly before/without firing onload
      if (typeof img.decode === "function") {
        img.decode().then(
          () => finish(true),
          () => {
            // Wait for onerror or timeout rather than immediately aborting an in-progress fetch
          },
        );
      }
    }).finally(() => {
      inFlight.delete(id);
    });

    inFlight.set(id, p);
    return p;
  };

  const loadList = async (ids: readonly AssetId[], onProgress?: (done: number, total: number) => void) => {
    if (ids.length === 0) {
      onProgress?.(0, 0);
      return;
    }
    let done = 0;
    onProgress?.(0, ids.length);
    await Promise.allSettled(
      ids.map(async (id) => {
        await loadOne(id);
        done++;
        if (!disposed) onProgress?.(done, ids.length);
      }),
    );
  };

  return {
    assets,
    async loadCore(onProgress) {
      await loadList(CORE_ASSETS, onProgress);
    },
    async ensureShared() {
      if (disposed) return;
      if (!sharedPromise) {
        sharedPromise = loadList(SHARED_ASSETS).finally(() => {
          // allow retry if any shared asset failed
          if (SHARED_ASSETS.some((id) => !assets[id])) sharedPromise = null;
        });
      }
      await sharedPromise;
    },
    async ensureStage(stageId, onProgress) {
      const ids = STAGE_ASSETS[stageId] as readonly AssetId[];
      if (ids.length === 0) {
        settledStages.add(stageId);
        onProgress?.(0, 0);
        return;
      }
      // Retry any previously failed assets once on explicit stage entry, then mark stage settled (never deadlock)
      await loadList(ids, onProgress);
      settledStages.add(stageId);
    },
    prefetchStage(stageId) {
      if (disposed) return;
      const ids = STAGE_ASSETS[stageId] as readonly AssetId[];
      if (ids.length === 0) {
        settledStages.add(stageId);
        return;
      }
      void loadList(ids).then(() => {
        // Only mark settled from prefetch if EVERY asset succeeded; transient prefetch failure can still retry once on explicit entry
        if (!disposed && ids.every((id) => !!assets[id])) settledStages.add(stageId);
      });
    },
    isStageSettled(stageId) {
      const ids = STAGE_ASSETS[stageId] as readonly AssetId[];
      return ids.length === 0 || settledStages.has(stageId) || ids.every((id) => !!assets[id]);
    },
    dispose() {
      disposed = true;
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
