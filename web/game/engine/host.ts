/**
 * Browser host: canvas sizing (DPR, letterbox 16:9), fixed-step loop, devices, audio, save,
 * lazy per-stage asset loading, click/tap-to-start gate, and TouchUiState publishing.
 * The only module that touches window/document.
 */
import { BUNDLED_BUILD_SHA } from "../core/buildVersion";
import { BTN, EMPTY_INPUT, type InputFrame } from "../core/input";
import { FixedLoop } from "../core/loop";
import { getBoss } from "../data/bosses";
import { CAMPAIGN, getStage } from "../data/campaign";
import type { BossId, StageId } from "../data/types";
import { isBossOnRight } from "../logic/boss";
import { botInput, createBot } from "../logic/bot";
import { resolveStep } from "../logic/fatality";
import {
  canSkipFinisher,
  createGame,
  isPlayScene,
  nextFatalityBoss,
  replayFatality,
  skipFinisher,
  stepGame,
  type GameState,
  type Panel,
  type Scene,
} from "../logic/game";
import { defaultSave, loadSave, writeSave } from "../logic/save";
import { SHARED_OVERHAUL_KEYS, STAGE_OVERHAUL_KEYS } from "../render/atlasData";
import { clearBackdropCache, clearRenderCaches } from "../render/cache";
import { drawGame } from "../render/draw";
import { drawFinisherVideoOverlay } from "../render/fatalities";
import { evalFatalityTimeline } from "../render/fatalityDirector";
import { clearFx, createFx, fxEvent, stepFx, syncFxFromState, type FxSpace } from "../render/fx";
import {
  createGalleryState,
  drawGallery,
  GALLERY_PAGES,
  galleryStagesForPage,
  stepGallery,
  type GalleryStripMode,
} from "../render/gallery";
import { inputHint, type Fonts } from "../render/hud";
import { isOverhauledStage } from "../render/overhaulShared";
import { drawGate, drawStageLoading } from "../render/screens";
import type { SonnyDebugCollector } from "../render/sonnySprite";
import { CORE_ASSETS, STAGE_ASSETS, createAssetLoader } from "./assets";
import { Audio } from "./audio";
import { attachDevices } from "./devices";
import { FATALITY_VIDEO_MANIFEST, FatalityVideoController, versionedFatalityUrl } from "./fatalityVideo";
import { createOverhaulLoader } from "./overhaulAssets";

export const VIEW_W = 1920;
export const VIEW_H = 1080;

export interface BossFinishStepUi {
  label: string;
  btn: number;
  kind: "left" | "right" | "light" | "heavy";
}

export interface BossFinishUi {
  bossId: BossId;
  bossOnRight: boolean;
  index: number;
  finisherName: string;
  steps: BossFinishStepUi[];
}

export interface FinisherUi {
  bossId: BossId;
  fatal: boolean;
  canSkip: boolean;
  isPreview: boolean;
  previewFinished: boolean;
  finisherName: string;
}

export interface TouchUiState {
  gate: boolean;
  scene: Scene;
  paused: boolean;
  panel: Panel;
  launcherUnlocked: boolean;
  launcherReady: boolean;
  reducedFlashing: boolean;
  bossFinish: BossFinishUi | null;
  finisherUi: FinisherUi | null;
}

export interface HostOptions {
  fonts: Fonts;
  autoplay: boolean;
  debug: string[];
  seed?: number;
  /** Persistent `<video>` element inside `.play-stage` for pre-rendered Blender fatalities. */
  fatalityVideo?: HTMLVideoElement | null;
  /** Poster `<img>` element displayed beneath `<video>` while buffering (zero black flash). */
  fatalityPoster?: HTMLImageElement | null;
  /** Transparent overlay `<canvas>` compositing lens drips, crisp FATALITY stamp & film grain over `<video>`. */
  overlayCanvas?: HTMLCanvasElement | null;
  initialStage?: StageId | null;
  /** Runtime-only ?boss=1 jump straight into side-view boss fight (never saved) */
  initialBoss?: boolean;
  /** Runtime-only ?fatality=1[&boss=<id>] direct preview jump into 3D cinematic fatality */
  initialFatality?: BossId | null;
  unlockAll?: boolean;
  /** Runtime-only /play?gallery=1 debug viewer (never reads or writes localStorage/save!) */
  gallery?: boolean;
  galleryStrip?: GalleryStripMode;
  /** 0-indexed initial page for /play?gallery=1&page=1..8 */
  galleryPage?: number;
  onUiState?: (ui: TouchUiState) => void;
}

export interface HostHandle {
  press(b: number): void;
  release(b: number): void;
  setAxis(x: number, y: number): void;
  skipFinisher(): void;
  replayFatality(): void;
  nextFatalityBoss(): void;
  dispose(): void;
}

function needsStageAssets(scene: Scene): boolean {
  return (
    scene === "intro" ||
    scene === "room" ||
    scene === "bossCard" ||
    scene === "boss" ||
    scene === "finisher" ||
    scene === "chase" ||
    scene === "labyrinth" ||
    scene === "results" ||
    scene === "ending"
  );
}

export function startGame(canvas: HTMLCanvasElement, opts: HostOptions): HostHandle {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    return {
      press: () => undefined,
      release: () => undefined,
      setAxis: () => undefined,
      skipFinisher: () => undefined,
      replayFatality: () => undefined,
      nextFatalityBoss: () => undefined,
      dispose: () => undefined,
    };
  }

  const fatalityVideoEl = opts.fatalityVideo ?? null;
  const fatalityPosterEl = opts.fatalityPoster ?? null;
  const overlayCanvas = opts.overlayCanvas ?? null;
  const overlayCtx = overlayCanvas ? overlayCanvas.getContext("2d", { alpha: true }) : null;
  if (fatalityVideoEl) fatalityVideoEl.style.display = "none";
  if (fatalityPosterEl) fatalityPosterEl.style.display = "none";
  if (overlayCanvas) overlayCanvas.style.display = "none";

  const devices = attachDevices(canvas);
  const audio = new Audio();
  const fx = createFx();
  const loop = new FixedLoop();
  const loader = createAssetLoader();
  const overhaul = createOverhaulLoader();
  const debug = new Set(opts.debug);
  const isGallery = opts.gallery === true;

  // Strict zero-storage guarantee in /play?gallery=1!
  const storage = isGallery
    ? null
    : (() => {
        try {
          return window.localStorage;
        } catch {
          return null;
        }
      })();

  const prefersReducedMotion = (() => {
    try {
      return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    } catch {
      return false;
    }
  })();

  const g: GameState = createGame(
    opts.seed ?? (Date.now() & 0x7fffffff),
    isGallery ? defaultSave({ prefersReducedMotion }) : loadSave(storage, { prefersReducedMotion }),
    {
      initialStage: opts.initialStage,
      initialBoss: opts.initialBoss,
      initialFatality: opts.initialFatality,
      unlockAll: opts.unlockAll,
    },
  );
  const bot = opts.autoplay && !isGallery ? createBot() : null;
  const galleryState = isGallery
    ? createGalleryState(opts.galleryStrip ?? null, prefersReducedMotion, opts.galleryPage ?? 0)
    : null;
  // Always display the SHA baked into the running JS bundle (never overwritten by remote version.json!)
  const versionSha: string = BUNDLED_BUILD_SHA;
  const trackSonnyRect = debug.has("sonnyrect");
  const sonnyDebug: SonnyDebugCollector | undefined = trackSonnyRect ? { sample: null } : undefined;
  const sonnyHistory: Record<string, unknown>[] = [];
  let rafIndex = 0;

  let coreLoaded = 0;
  let coreDone = false;
  let gate = !isGallery;
  let swallowFrames = 0;
  let raf = 0;
  let time = 0;
  let disposed = false;
  let scale = 1;
  let lastScene = g.scene;
  let lastStageId = g.stageId;
  let lastPaused = g.paused;
  let lastBossPhase: string | null = g.play?.kind === "boss" ? g.play.state.phase : null;

  // Pre-rendered Blender fatality video controller (0 KB on Title/Map/Room; Blob-prefetched on Boss!)
  const fatalityVideo = new FatalityVideoController(isGallery ? null : fatalityVideoEl);
  let activeFinisherMode: "video" | "2d-fallback" | null = null;
  let activeVideoStarted = false;
  let posterLoadedBoss: BossId | null = null;
  let posterRequestedBoss: BossId | null = null;

  const setFinisherMode = (mode: "video" | "2d-fallback" | null) => {
    activeFinisherMode = mode;
    if (mode) canvas.dataset.fatalityMode = mode;
    else delete canvas.dataset.fatalityMode;
    if (mode !== "video") {
      if (fatalityVideoEl) {
        fatalityVideoEl.style.display = "none";
        fatalityVideoEl.style.opacity = "0";
        fatalityVideoEl.style.transform = "";
      }
      if (fatalityPosterEl) {
        fatalityPosterEl.style.display = "none";
        fatalityPosterEl.style.opacity = "0";
      }
      if (overlayCanvas) overlayCanvas.style.display = "none";
    }
  };

  const beginFatalityPlayback = () => {
    const bossId: BossId = g.lastBossId ?? (g.stageId as BossId);
    activeVideoStarted = true;
    setFinisherMode(null);
    // Keep `<video>` rendered (`display: block; opacity: 0`) during buffering so iOS Safari decodes frame 0!
    if (fatalityVideoEl) {
      fatalityVideoEl.style.display = "block";
      fatalityVideoEl.style.opacity = "0";
      fatalityVideoEl.style.transform = "";
    }
    if (fatalityPosterEl) {
      const targetSrc = versionedFatalityUrl(FATALITY_VIDEO_MANIFEST[bossId].poster);
      if (posterRequestedBoss !== bossId) {
        posterRequestedBoss = bossId;
        posterLoadedBoss = null;
        fatalityPosterEl.style.opacity = "0";
        fatalityPosterEl.onload = () => {
          if (!disposed && posterRequestedBoss === bossId) {
            posterLoadedBoss = bossId;
          }
        };
        fatalityPosterEl.onerror = () => {
          if (!disposed && posterRequestedBoss === bossId) {
            posterLoadedBoss = null;
          }
        };
        fatalityPosterEl.src = targetSrc;
      }
      if (fatalityPosterEl.complete && fatalityPosterEl.naturalWidth > 0 && posterRequestedBoss === bossId) {
        posterLoadedBoss = bossId;
      }
    }
    fatalityVideo.startPlayback(bossId, g.runtimeFatalityPreview);
  };

  // Prefetch active boss MP4 immediately for direct ?fatality=1 preview (0 KB on normal boot!)
  if (opts.initialFatality && !isGallery) {
    fatalityVideo.prefetch(opts.initialFatality);
  }

  // Stage lazy-loading state
  let stageLoading = false;
  let loadingStageId: StageId | null = null;
  let loadingGalleryKey: string | null = null;
  let stageDone = 0;
  let stageTotal = 0;
  let loadToken = 0;

  let lastUi: TouchUiState | null = null;
  const emitUi = () => {
    if (!opts.onUiState) return;
    let bossFinish: BossFinishUi | null = null;
    if (!gate && !g.paused && g.panel === null && g.scene === "boss" && g.play?.kind === "boss") {
      const bs = g.play.state;
      if (bs.phase === "finish" && bs.matcher) {
        const def = getBoss(bs.bossId);
        const bossOnRight = isBossOnRight(bs);
        bossFinish = {
          bossId: bs.bossId,
          bossOnRight,
          index: bs.matcher.index,
          finisherName: def.finisherName,
          steps: bs.matcher.steps.map((st) => {
            const b = resolveStep(st, bossOnRight);
            if (b === BTN.LEFT) return { label: "◄", btn: BTN.LEFT, kind: "left" };
            if (b === BTN.RIGHT) return { label: "►", btn: BTN.RIGHT, kind: "right" };
            if (b === BTN.HEAVY) return { label: "SWING", btn: BTN.HEAVY, kind: "heavy" };
            return { label: "PUNCH", btn: BTN.LIGHT, kind: "light" };
          }),
        };
      }
    }

    let finisherUi: FinisherUi | null = null;
    if (!gate && g.scene === "finisher") {
      const bossId: BossId = g.lastBossId ?? (g.stageId as BossId);
      const def = getBoss(bossId);
      finisherUi = {
        bossId,
        fatal: g.result === "fatal",
        canSkip: canSkipFinisher(g),
        isPreview: g.runtimeFatalityPreview,
        previewFinished: g.previewFinished,
        finisherName: def.finisherName,
      };
    }

    const next: TouchUiState = {
      gate,
      scene: g.scene,
      paused: g.paused,
      panel: g.panel,
      launcherUnlocked: g.launcher.unlocked,
      launcherReady: g.launcher.unlocked && g.launcher.shots > 0,
      reducedFlashing: g.save.settings.reducedFlashing,
      bossFinish,
      finisherUi,
    };
    // Primitive scalar diffing: 0 redundant React re-renders at 60/120 Hz!
    if (
      lastUi &&
      lastUi.gate === next.gate &&
      lastUi.scene === next.scene &&
      lastUi.paused === next.paused &&
      lastUi.panel === next.panel &&
      lastUi.launcherUnlocked === next.launcherUnlocked &&
      lastUi.launcherReady === next.launcherReady &&
      lastUi.reducedFlashing === next.reducedFlashing &&
      lastUi.bossFinish?.bossId === next.bossFinish?.bossId &&
      lastUi.bossFinish?.bossOnRight === next.bossFinish?.bossOnRight &&
      lastUi.bossFinish?.index === next.bossFinish?.index &&
      lastUi.finisherUi?.bossId === next.finisherUi?.bossId &&
      lastUi.finisherUi?.fatal === next.finisherUi?.fatal &&
      lastUi.finisherUi?.canSkip === next.finisherUi?.canSkip &&
      lastUi.finisherUi?.isPreview === next.finisherUi?.isPreview &&
      lastUi.finisherUi?.previewFinished === next.finisherUi?.previewFinished
    ) {
      return;
    }
    lastUi = next;
    opts.onUiState(next);
  };
  emitUi();

  const resize = () => {
    const stageEl = canvas.parentElement;
    if (!stageEl) return;
    const isStageWrapper = stageEl.classList.contains("play-stage");
    const container = isStageWrapper ? stageEl.parentElement ?? stageEl : stageEl;
    const pw = container.clientWidth;
    const ph = container.clientHeight;
    if (pw <= 0 || ph <= 0) {
      scale = 0;
      return;
    }
    const w = Math.min(pw, (ph * VIEW_W) / VIEW_H);
    const h = (w * VIEW_H) / VIEW_W;
    const cssW = Math.round(w);
    const cssH = Math.round(h);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (isStageWrapper) {
      stageEl.style.width = `${cssW}px`;
      stageEl.style.height = `${cssH}px`;
    } else {
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    }
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    if (overlayCanvas) {
      overlayCanvas.width = canvas.width;
      overlayCanvas.height = canvas.height;
    }
    scale = canvas.width / VIEW_W;
  };
  const ro = new ResizeObserver(resize);
  const stageParent = canvas.parentElement?.classList.contains("play-stage")
    ? canvas.parentElement.parentElement ?? canvas.parentElement
    : canvas.parentElement;
  if (stageParent) ro.observe(stageParent);
  resize();

  if (isGallery) {
    coreLoaded = CORE_ASSETS.length;
    coreDone = true;
  } else {
    void loader.loadCore((d) => {
      coreLoaded = d;
    }).then(() => {
      if (disposed) return;
      coreLoaded = CORE_ASSETS.length;
      coreDone = true;
    });
  }

  const isStageBundleReady = (stageId: StageId): boolean =>
    loader.isStageSettled(stageId) && overhaul.isSharedSettled() && overhaul.isStageSettled(stageId);

  const isGalleryPageReady = (page: number): boolean => {
    const stages = galleryStagesForPage(page);
    return overhaul.isSharedSettled() && stages.every((s) => overhaul.isStageSettled(s));
  };

  /** Atomic multi-stage overhaul loader for /play?gallery=1 (zero legacy stage cutout fetches!). */
  const beginGalleryPageLoad = (page: number) => {
    const stages = galleryStagesForPage(page);
    overhaul.pinStages(stages);
    const key = stages.join("+");
    if (isGalleryPageReady(page)) {
      loadToken++;
      stageLoading = false;
      loadingStageId = null;
      loadingGalleryKey = null;
      return;
    }
    if (stageLoading && loadingGalleryKey === key) return;
    const token = ++loadToken;
    stageLoading = true;
    loadingStageId = null;
    loadingGalleryKey = key;
    const sharedOvlLen = SHARED_OVERHAUL_KEYS.length;
    const stageCounts = stages.map((s) => (STAGE_OVERHAUL_KEYS[s] ?? []).length);
    stageDone = 0;
    stageTotal = sharedOvlLen + stageCounts.reduce((a, b) => a + b, 0);
    let dSharedOvl = 0;
    const dStages = stages.map(() => 0);
    const syncProg = () => {
      if (disposed || token !== loadToken) return;
      stageDone = dSharedOvl + dStages.reduce((a, b) => a + b, 0);
    };
    void Promise.all([
      overhaul.ensureShared((d) => {
        dSharedOvl = d;
        syncProg();
      }),
      ...stages.map((s, idx) =>
        overhaul.ensureStage(s, (d) => {
          dStages[idx] = d;
          syncProg();
        }),
      ),
    ]).then(() => {
      if (disposed || token !== loadToken) return;
      stageLoading = false;
      loadingGalleryKey = null;
      devices.latch.consume();
      loop.reset();
    });
  };

  const beginStageLoad = (stageId: StageId) => {
    overhaul.pinStage(stageId);
    if (isOverhauledStage(stageId)) clearBackdropCache();
    if (isStageBundleReady(stageId)) {
      loadToken++;
      stageLoading = false;
      loadingStageId = null;
      loadingGalleryKey = null;
      return;
    }
    if (stageLoading && loadingStageId === stageId) return;
    const token = ++loadToken;
    stageLoading = true;
    loadingStageId = stageId;
    loadingGalleryKey = null;
    const legacyLen = STAGE_ASSETS[stageId].length;
    const sharedOvlLen = SHARED_OVERHAUL_KEYS.length;
    const stageOvlLen = (STAGE_OVERHAUL_KEYS[stageId] ?? []).length;
    stageDone = 0;
    stageTotal = legacyLen + sharedOvlLen + stageOvlLen;
    let dLegacy = 0;
    let dSharedOvl = 0;
    let dStageOvl = 0;
    const syncProg = () => {
      if (disposed || token !== loadToken) return;
      stageDone = dLegacy + dSharedOvl + dStageOvl;
    };
    if (!isGallery) audio.prefetchStage(stageId);
    void Promise.all([
      loader.ensureShared(),
      loader.ensureStage(stageId, (d) => {
        dLegacy = d;
        syncProg();
      }),
      overhaul.ensureShared((d) => {
        dSharedOvl = d;
        syncProg();
      }),
      overhaul.ensureStage(stageId, (d) => {
        dStageOvl = d;
        syncProg();
      }),
    ]).then(() => {
      if (disposed || token !== loadToken) return;
      stageLoading = false;
      loadingStageId = null;
      devices.latch.consume();
      loop.reset();
    });
  };

  const maybePrefetch = () => {
    if (g.scene === "title") {
      const target = CAMPAIGN[g.save.currentStage]?.id ?? "bertie";
      loader.prefetchStage(target);
      overhaul.prefetchStage(target);
      audio.prefetchStage(target);
    } else if (g.scene === "map") {
      loader.prefetchStage(g.stageId);
      overhaul.prefetchStage(g.stageId);
      audio.prefetchStage(g.stageId);
    } else if (g.scene === "results") {
      const next = CAMPAIGN[g.stageIndex + 1];
      if (next) {
        loader.prefetchStage(next.id);
        overhaul.prefetchStage(next.id);
        audio.prefetchStage(next.id);
      }
    }
  };

  const syncAudioScene = (hidden = document.hidden) => {
    audio.setScene(g.scene, g.stageId, { paused: g.paused, loading: stageLoading, hidden });
  };

  const start = () => {
    if (!gate || !coreDone) return;
    gate = false;
    // Drop the dismissing input plus any trailing mousedown on the first frame after gate
    devices.latch.consume();
    swallowFrames = 1;
    loop.reset();
    audio.resume();
    audio.ensureCoreSfx();
    audio.volume = g.save.settings.volume;
    audio.muted = g.save.settings.muted;
    audio.apply();
    canvas.focus();
    // Unlock persistent `<video>` inside user gesture so iOS Safari allows rAF-triggered finisher playback!
    if (!isGallery) fatalityVideo.unlockFromGesture();
    if (isGallery && galleryState) {
      beginGalleryPageLoad(galleryState.page);
    } else {
      void loader.ensureShared();
      overhaul.prefetchShared();
      overhaul.pinStage(g.stageId);
      if (isOverhauledStage(g.stageId)) clearBackdropCache();
      if (needsStageAssets(g.scene) && !isStageBundleReady(g.stageId)) {
        beginStageLoad(g.stageId);
      } else {
        maybePrefetch();
      }
      if (g.scene === "bossCard" || g.scene === "boss") {
        fatalityVideo.prefetch(g.stageId as BossId);
      }
      if (g.scene === "finisher" && g.result === "fatal" && !stageLoading) {
        beginFatalityPlayback();
      }
    }
    emitUi();
    syncAudioScene();
  };

  // Interactive keyboard shortcuts exclusively for /play?gallery=1
  const onGalleryKey = (e: KeyboardEvent) => {
    if (!galleryState || gate) return;
    if (e.code === "ArrowRight" || e.code === "KeyD") {
      e.preventDefault();
      galleryState.page = (galleryState.page + 1) % GALLERY_PAGES;
      beginGalleryPageLoad(galleryState.page);
    } else if (e.code === "ArrowLeft" || e.code === "KeyA") {
      e.preventDefault();
      galleryState.page = (galleryState.page + GALLERY_PAGES - 1) % GALLERY_PAGES;
      beginGalleryPageLoad(galleryState.page);
    } else if (e.code === "Space") {
      e.preventDefault();
      galleryState.paused = !galleryState.paused;
    } else if (e.code === "Period") {
      e.preventDefault();
      galleryState.paused = true;
      stepGallery(galleryState, true);
    } else if (e.code === "KeyG") {
      e.preventDefault();
      galleryState.filmGrain = !galleryState.filmGrain;
    }
  };
  const onGalleryPointer = (e: PointerEvent) => {
    if (!galleryState || gate || galleryState.stripMode) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.35) {
      galleryState.page = (galleryState.page + GALLERY_PAGES - 1) % GALLERY_PAGES;
    } else {
      galleryState.page = (galleryState.page + 1) % GALLERY_PAGES;
    }
    beginGalleryPageLoad(galleryState.page);
  };
  if (isGallery) {
    window.addEventListener("keydown", onGalleryKey);
    canvas.addEventListener("pointerdown", onGalleryPointer);
  }

  const onGate = () => start();
  canvas.addEventListener("pointerdown", onGate);
  window.addEventListener("keydown", onGate);

  // iOS/WebKit only unlocks audio & `<video>` on touchend/click/pointerup; idempotent
  const unlock = () => {
    if (!gate) audio.resume();
    if (!isGallery) fatalityVideo.unlockFromGesture();
  };
  const onKeyHint = () => {
    inputHint.kind = "keys";
  };
  const onTouchHint = (e: PointerEvent) => {
    if (e.pointerType === "touch") inputHint.kind = "touch";
  };
  const pauseIfPlaying = () => {
    if (gate) return;
    if (isPlayScene(g.scene) && !g.paused) {
      g.paused = true;
      g.menu = 0;
      g.panel = null;
      emitUi();
    }
    syncAudioScene();
  };
  const onVisibility = () => {
    if (document.hidden) {
      fatalityVideo.setHidden(true);
      if (g.scene === "finisher") audio.stopFinisherCues();
      pauseIfPlaying();
      syncAudioScene(true);
    } else {
      unlock();
      fatalityVideo.setHidden(false);
      if (!gate) syncAudioScene(false);
    }
  };
  const onPageHide = () => {
    fatalityVideo.setHidden(true);
    if (g.scene === "finisher") audio.stopFinisherCues();
    pauseIfPlaying();
    syncAudioScene(true);
  };
  const onPageShow = (e: PageTransitionEvent) => {
    if (e.persisted) {
      unlock();
      fatalityVideo.setHidden(false);
      if (!gate) syncAudioScene(false);
    }
  };

  window.addEventListener("pointerup", unlock);
  window.addEventListener("touchend", unlock);
  window.addEventListener("click", unlock);
  window.addEventListener("keydown", onKeyHint);
  window.addEventListener("pointerdown", onTouchHint);
  window.addEventListener("blur", pauseIfPlaying);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  document.addEventListener("visibilitychange", onVisibility);

  const publishSonnyRect = (now: number, steps: number) => {
    if (!trackSonnyRect) return;
    const rect = canvas.getBoundingClientRect();
    const canvasBackingDpr = rect.width > 0 ? canvas.width / rect.width : 1;
    const snap: Record<string, unknown> = {
      ...(sonnyDebug?.sample ?? {}),
      hasSonny: Boolean(sonnyDebug?.sample),
      scene: g.scene,
      paused: g.paused,
      gate,
      ready: !gate && !stageLoading,
      finisherSf: g.scene === "finisher" ? g.sf : -1,
      finisherResult: g.scene === "finisher" ? g.result : null,
      fatalityRenderer: activeFinisherMode,
      fatalityVideoState: fatalityVideo.getStatus(),
      fatality3dState: fatalityVideo.getStatus(),
      canSkip: canSkipFinisher(g),
      previewFinished: g.previewFinished,
      bossPhase: g.play?.kind === "boss" ? g.play.state.phase : null,
      bossFinishIndex: g.play?.kind === "boss" && g.play.state.matcher ? g.play.state.matcher.index : -1,
      rafIndex,
      rafSteps: steps,
      rafNow: now,
      devicePixelRatio: window.devicePixelRatio || 1,
      canvasBackingDpr,
      canvasRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
    };
    const w = window as unknown as Record<string, unknown>;
    w.__sonny = snap;
    if (sonnyDebug?.sample) {
      sonnyHistory.push(snap);
      if (sonnyHistory.length > 600) sonnyHistory.shift();
      w.__sonnyHistory = sonnyHistory;
    }
  };

  const frame = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (scale <= 0) return;
    rafIndex++;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    if (gate) {
      if (document.hidden) {
        loop.reset();
        return;
      }
      const gateSteps = loop.tick(now);
      time += gateSteps;
      // Allow gamepad-only players to dismiss the start gate
      if (devices.pollGamepads()) {
        inputHint.kind = "pad";
        if (coreDone) {
          start();
          return;
        }
      }
      drawGate(ctx, loader.assets, opts.fonts, coreLoaded, CORE_ASSETS.length, time, versionSha);
      if (sonnyDebug) sonnyDebug.sample = null;
      publishSonnyRect(now, gateSteps);
      if (bot && coreDone) start();
      return;
    }

    if (document.hidden) {
      loop.reset();
      return;
    }

    if (devices.pollGamepads()) inputHint.kind = "pad";

    if (isGallery && galleryState) {
      if (!isGalleryPageReady(galleryState.page)) {
        beginGalleryPageLoad(galleryState.page);
      }
      if (stageLoading) {
        devices.latch.consume();
        loop.reset();
        drawStageLoading(ctx, opts.fonts, "SONNY'S SHINING ART GALLERY", stageDone, stageTotal);
        return;
      }
      const steps = loop.tick(now);
      for (let i = 0; i < steps; i++) {
        devices.latch.consume();
        stepGallery(galleryState, false);
      }
      drawGallery(ctx, galleryState, overhaul.images, opts.fonts, versionSha);
      return;
    }

    // Prefetch boss fatality MP4 into Blob cache during bossCard/boss (0 KB on Title/Map/Room!)
    if (g.scene === "bossCard" || g.scene === "boss") {
      fatalityVideo.prefetch(g.stageId as BossId);
    }

    // Gate simulation when entering a stage whose lazy bundle is still downloading
    if (needsStageAssets(g.scene) && !isStageBundleReady(g.stageId)) {
      beginStageLoad(g.stageId);
    }

    if (stageLoading) {
      // Discard any inputs pressed while loading so nothing fires on resume
      devices.latch.consume();
      loop.reset();
      syncAudioScene();
      if (activeVideoStarted) {
        fatalityVideo.stop();
        activeVideoStarted = false;
      }
      setFinisherMode(null);
      drawStageLoading(ctx, opts.fonts, getStage(g.stageId).title, stageDone, stageTotal);
      if (sonnyDebug) sonnyDebug.sample = null;
      publishSonnyRect(now, 0);
      return;
    }

    // Lock playback mode & sample master video clock during fatal finisher
    let videoSync: ReturnType<FatalityVideoController["sampleSync"]> | null = null;
    if (g.scene === "finisher" && g.result === "fatal") {
      if (!activeVideoStarted) {
        beginFatalityPlayback();
      }
      if (activeFinisherMode !== "2d-fallback") {
        videoSync = fatalityVideo.sampleSync();
        if (videoSync.status === "fallback") {
          setFinisherMode("2d-fallback");
          loop.reset();
        } else if (videoSync.status === "playing" || videoSync.status === "ended" || videoSync.status === "paused") {
          if (activeFinisherMode !== "video") {
            setFinisherMode("video");
            loop.reset();
          }
        }
      }
    } else if (activeFinisherMode !== null || activeVideoStarted) {
      activeVideoStarted = false;
      fatalityVideo.stop();
      setFinisherMode(null);
    }

    const steps = loop.tick(now);

    // Helper: advance one fixed 60 Hz sim tick & fire exact audio cues/events/transitions
    const runSingleSimStep = (input: InputFrame): boolean => {
      const prevSf = g.sf;
      stepGame(g, input);
      time++;

      // Flush held combat/stick/gamepad bits on the exact fixed step boss.phase enters "finish"!
      const curBossPhase = g.scene === "boss" && g.play?.kind === "boss" ? g.play.state.phase : null;
      if (curBossPhase === "finish" && lastBossPhase !== "finish") {
        devices.releaseAll();
      }
      lastBossPhase = curBossPhase;

      // Edge-triggered 6-shot gore audio choreography strictly inside the fixed-60 Hz loop!
      if (!g.paused && g.scene === "finisher" && g.result === "fatal" && !g.previewFinished && g.sf !== prevSf) {
        audio.cueFinisherBeat(g.lastBossId ?? (g.stageId as BossId), g.sf);
      }

      const space: FxSpace =
        g.scene === "boss" ? "boss" : g.scene === "room" ? "room" : g.scene === "chase" ? "chase" : "screen";
      for (const e of g.events) {
        fxEvent(fx, e, space, g.save.settings.shake, g.save.settings.reducedFlashing);
        audio.event(e);
      }
      g.events.length = 0;
      if (!g.paused) {
        syncFxFromState(fx, g);
        stepFx(fx);
      }

      if (g.stageId !== lastStageId) {
        lastStageId = g.stageId;
        overhaul.pinStage(g.stageId);
        if (isOverhauledStage(g.stageId)) clearBackdropCache();
        if (g.scene === "finisher") {
          clearFx(fx);
          audio.stopFinisherCues();
          fatalityVideo.stop();
          activeVideoStarted = false;
          setFinisherMode(null);
          if (!isStageBundleReady(g.stageId)) {
            beginStageLoad(g.stageId);
            return false;
          }
        }
      }
      if (g.paused !== lastPaused) {
        lastPaused = g.paused;
        devices.releaseAll();
      }
      if (g.scene !== lastScene) {
        if (lastScene === "finisher") {
          audio.stopFinisherCues();
          fatalityVideo.stop();
          activeVideoStarted = false;
          setFinisherMode(null);
        }
        clearFx(fx);
        devices.releaseAll();
        lastScene = g.scene;
        if (g.scene === "bossCard" || g.scene === "boss") {
          fatalityVideo.prefetch(g.stageId as BossId);
        }
        if (needsStageAssets(g.scene)) {
          overhaul.pinStage(g.stageId);
          if (isOverhauledStage(g.stageId)) clearBackdropCache();
        }
        maybePrefetch();
        if (needsStageAssets(g.scene) && !isStageBundleReady(g.stageId)) {
          beginStageLoad(g.stageId);
          return false;
        }
        if (g.scene === "finisher" && g.result === "fatal") {
          // Immediately hand ownership of rendering & `g.sf` to the video clock on the transition frame!
          beginFatalityPlayback();
          videoSync = fatalityVideo.sampleSync();
          if (videoSync.status === "fallback") {
            setFinisherMode("2d-fallback");
          }
          loop.reset();
          return false;
        }
      }

      if (g.saveDirty && !isGallery) {
        writeSave(storage, g.save);
        g.saveDirty = false;
        audio.volume = g.save.settings.volume;
        audio.muted = g.save.settings.muted;
        audio.apply();
      }
      return true;
    };

    const readStepInput = (): InputFrame => {
      if (bot) {
        devices.latch.consume();
        return botInput(bot, g);
      }
      if (swallowFrames > 0) {
        devices.latch.consume();
        swallowFrames--;
        return EMPTY_INPUT;
      }
      return devices.latch.consume();
    };

    // Video clock is master when fatal finisher is waiting on or playing `<video>`!
    if (g.scene === "finisher" && g.result === "fatal" && activeFinisherMode !== "2d-fallback" && videoSync) {
      const input = readStepInput();
      const skipPressed = ((input.pressed & (BTN.CONFIRM | BTN.DODGE)) !== 0);
      if (skipPressed && canSkipFinisher(g)) {
        // Keep skip inputs responsive even if video is currently buffering/waiting!
        if (skipFinisher(g)) {
          audio.stopFinisherCues();
          devices.releaseAll();
          if (g.scene === "finisher" && g.previewFinished) {
            fatalityVideo.skipToEndFrame();
          } else {
            fatalityVideo.stop();
            activeVideoStarted = false;
            setFinisherMode(null);
            clearFx(fx);
            lastScene = g.scene;
            maybePrefetch();
          }
          flushSaveIfDirty();
        }
      } else if (videoSync.status === "playing" || videoSync.status === "ended") {
        // Advance `g.sf` step-by-step up to master mediaTime `targetSf`, preserving EVERY audio cue edge!
        const delta = Math.max(0, videoSync.targetSf - g.sf);
        const catchup = videoSync.status === "ended" ? delta + 1 : Math.min(delta, 12);
        for (let k = 0; k < catchup; k++) {
          if (g.scene !== "finisher" || g.previewFinished) break;
          if (!runSingleSimStep(EMPTY_INPUT)) break;
        }
        // Trigger cue for sf=1 on very first video frame if targetSf started at 0
        if (g.scene === "finisher" && !g.previewFinished && g.sf === 0 && videoSync.status === "playing") {
          runSingleSimStep(EMPTY_INPUT);
        }
      }
    } else {
      for (let i = 0; i < steps; i++) {
        const input = readStepInput();
        if (!runSingleSimStep(input)) break;
      }
    }

    emitUi();
    syncAudioScene();
    audio.tickMusic();

    if (stageLoading) {
      setFinisherMode(null);
      drawStageLoading(ctx, opts.fonts, getStage(g.stageId).title, stageDone, stageTotal);
      if (sonnyDebug) sonnyDebug.sample = null;
      publishSonnyRect(now, steps);
    } else if (g.scene === "finisher" && g.result === "fatal" && activeFinisherMode !== "2d-fallback" && videoSync) {
      const bossId: BossId = g.lastBossId ?? (g.stageId as BossId);
      const showVideo = videoSync.videoVisible && activeFinisherMode === "video";
      if (fatalityPosterEl) {
        const posterReady = posterLoadedBoss === bossId;
        fatalityPosterEl.style.display = showVideo ? "none" : "block";
        fatalityPosterEl.style.opacity = !showVideo && posterReady ? "1" : "0";
      }
      if (fatalityVideoEl) {
        // Keep `display: block` while waiting so iOS Safari decodes frame 0; fade in via opacity!
        fatalityVideoEl.style.display = "block";
        fatalityVideoEl.style.opacity = showVideo ? "1" : "0";
        if (showVideo) {
          // Constant scale(1.035) whenever shake > 0 avoids 3.5% zoom-pop; % offsets scale identically on phone & desktop
          if (g.save.settings.shake > 0) {
            const st = evalFatalityTimeline(g.sf, bossId, g.save.settings.reducedFlashing, g.save.settings.shake);
            const txPct = (st.shakeOffset[0] * 1.4).toFixed(3);
            const tyPct = (st.shakeOffset[1] * 1.4).toFixed(3);
            fatalityVideoEl.style.transform = `scale(1.035) translate3d(${txPct}%, ${tyPct}%, 0)`;
          } else {
            fatalityVideoEl.style.transform = "";
          }
        }
      }
      // Composite crisp FATALITY stamp, lens blood drips, 2.39:1 letterbox & film grain on transparent overlay!
      if (overlayCanvas && overlayCtx) {
        overlayCanvas.style.display = "block";
        overlayCtx.setTransform(1, 0, 0, 1, 0, 0);
        overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        overlayCtx.setTransform(scale, 0, 0, scale, 0, 0);
        drawFinisherVideoOverlay(overlayCtx, g, opts.fonts, overhaul.images);
      }
      // Keep main canvas black behind poster/video so zero old gameplay frame bleeds through
      ctx.fillStyle = "#080305";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      if (sonnyDebug) sonnyDebug.sample = null;
      publishSonnyRect(now, steps);
    } else {
      if (sonnyDebug) sonnyDebug.sample = null;
      drawGame(ctx, g, loader.assets, fx, opts.fonts, time, debug, overhaul.images, versionSha, sonnyDebug);
      publishSonnyRect(now, steps);
    }
  };

  raf = requestAnimationFrame(frame);

  const flushSaveIfDirty = () => {
    if (g.saveDirty && !isGallery) {
      writeSave(storage, g.save);
      g.saveDirty = false;
    }
  };

  return {
    press: (b) => {
      if (gate) {
        start();
        return;
      }
      if (b !== 0) devices.latch.press(b);
    },
    release: (b) => {
      if (b !== 0) devices.latch.release(b);
    },
    setAxis: (x, y) => {
      devices.latch.axisX = x;
      devices.latch.axisY = y;
    },
    skipFinisher: () => {
      if (gate || stageLoading || g.scene !== "finisher") return;
      if (skipFinisher(g)) {
        audio.stopFinisherCues();
        devices.releaseAll();
        if (g.scene === "finisher" && g.previewFinished) {
          fatalityVideo.skipToEndFrame();
        } else {
          fatalityVideo.stop();
          activeVideoStarted = false;
          setFinisherMode(null);
          clearFx(fx);
          lastScene = g.scene;
          maybePrefetch();
        }
        flushSaveIfDirty();
        emitUi();
        syncAudioScene();
      }
    },
    replayFatality: () => {
      if (gate || stageLoading || !g.runtimeFatalityPreview) return;
      audio.stopFinisherCues();
      devices.releaseAll();
      replayFatality(g);
      clearFx(fx);
      beginFatalityPlayback();
      loop.reset();
      emitUi();
      syncAudioScene();
    },
    nextFatalityBoss: () => {
      if (gate || !g.runtimeFatalityPreview) return;
      audio.stopFinisherCues();
      devices.releaseAll();
      nextFatalityBoss(g);
      lastStageId = g.stageId;
      clearFx(fx);
      overhaul.pinStage(g.stageId);
      if (isOverhauledStage(g.stageId)) clearBackdropCache();
      fatalityVideo.stop();
      activeVideoStarted = false;
      setFinisherMode(null);
      if (!isStageBundleReady(g.stageId)) {
        fatalityVideo.prefetch(g.stageId as BossId);
        beginStageLoad(g.stageId);
      } else {
        beginFatalityPlayback();
      }
      loop.reset();
      emitUi();
      syncAudioScene();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      fatalityVideo.dispose();
      activeVideoStarted = false;
      setFinisherMode(null);
      devices.dispose();
      loader.dispose();
      overhaul.dispose();
      clearRenderCaches();
      if (isGallery) {
        window.removeEventListener("keydown", onGalleryKey);
        canvas.removeEventListener("pointerdown", onGalleryPointer);
      }
      canvas.removeEventListener("pointerdown", onGate);
      window.removeEventListener("keydown", onGate);
      window.removeEventListener("pointerup", unlock);
      window.removeEventListener("touchend", unlock);
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", onKeyHint);
      window.removeEventListener("pointerdown", onTouchHint);
      window.removeEventListener("blur", pauseIfPlaying);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
      if (trackSonnyRect) {
        const w = window as unknown as Record<string, unknown>;
        delete w.__sonny;
        delete w.__sonnyHistory;
      }
      audio.close();
    },
  };
}

export { BTN };
