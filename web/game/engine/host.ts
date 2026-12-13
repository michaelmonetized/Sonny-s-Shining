/**
 * Browser host: canvas sizing (DPR, letterbox 16:9), fixed-step loop, devices, audio, save,
 * lazy per-stage asset loading, click/tap-to-start gate, and TouchUiState publishing.
 * The only module that touches window/document.
 */
import { BTN, EMPTY_INPUT, type InputFrame } from "../core/input";
import { FixedLoop } from "../core/loop";
import { CAMPAIGN, getStage } from "../data/campaign";
import type { StageId } from "../data/types";
import { botInput, createBot } from "../logic/bot";
import { createGame, isPlayScene, stepGame, type GameState, type Panel, type Scene } from "../logic/game";
import { loadSave, writeSave } from "../logic/save";
import { clearRenderCaches } from "../render/cache";
import { drawGame } from "../render/draw";
import { clearFx, createFx, fxEvent, stepFx, type FxSpace } from "../render/fx";
import { inputHint, type Fonts } from "../render/hud";
import { drawGate, drawStageLoading } from "../render/screens";
import { CORE_ASSETS, STAGE_ASSETS, createAssetLoader } from "./assets";
import { Audio } from "./audio";
import { attachDevices } from "./devices";

export const VIEW_W = 1920;
export const VIEW_H = 1080;

export interface TouchUiState {
  scene: Scene;
  paused: boolean;
  panel: Panel;
  launcherUnlocked: boolean;
  launcherReady: boolean;
}

export interface HostOptions {
  fonts: Fonts;
  autoplay: boolean;
  debug: string[];
  seed?: number;
  initialStage?: StageId | null;
  unlockAll?: boolean;
  onUiState?: (ui: TouchUiState) => void;
}

export interface HostHandle {
  press(b: number): void;
  release(b: number): void;
  setAxis(x: number, y: number): void;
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
    return { press: () => undefined, release: () => undefined, setAxis: () => undefined, dispose: () => undefined };
  }

  const devices = attachDevices(canvas);
  const audio = new Audio();
  const fx = createFx();
  const loop = new FixedLoop();
  const loader = createAssetLoader();
  const debug = new Set(opts.debug);

  const storage = (() => {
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
    loadSave(storage, { prefersReducedMotion }),
    { initialStage: opts.initialStage, unlockAll: opts.unlockAll },
  );
  const bot = opts.autoplay ? createBot() : null;

  let coreLoaded = 0;
  let coreDone = false;
  let gate = true;
  let swallowFrames = 0;
  let raf = 0;
  let time = 0;
  let disposed = false;
  let scale = 1;
  let lastScene = g.scene;
  let lastStageId = g.stageId;
  let lastPaused = g.paused;

  // Stage lazy-loading state
  let stageLoading = false;
  let loadingStageId: StageId | null = null;
  let stageDone = 0;
  let stageTotal = 0;
  let loadToken = 0;

  let lastUi: TouchUiState | null = null;
  const emitUi = () => {
    if (!opts.onUiState) return;
    const next: TouchUiState = {
      scene: g.scene,
      paused: g.paused,
      panel: g.panel,
      launcherUnlocked: g.launcher.unlocked,
      launcherReady: g.launcher.unlocked && g.launcher.shots > 0,
    };
    if (
      lastUi &&
      lastUi.scene === next.scene &&
      lastUi.paused === next.paused &&
      lastUi.panel === next.panel &&
      lastUi.launcherUnlocked === next.launcherUnlocked &&
      lastUi.launcherReady === next.launcherReady
    ) {
      return;
    }
    lastUi = next;
    opts.onUiState(next);
  };
  emitUi();

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const pw = parent.clientWidth;
    const ph = parent.clientHeight;
    if (pw <= 0 || ph <= 0) {
      scale = 0;
      return;
    }
    const w = Math.min(pw, (ph * VIEW_W) / VIEW_H);
    const h = (w * VIEW_H) / VIEW_W;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${Math.round(w)}px`;
    canvas.style.height = `${Math.round(h)}px`;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    scale = canvas.width / VIEW_W;
  };
  const ro = new ResizeObserver(resize);
  if (canvas.parentElement) ro.observe(canvas.parentElement);
  resize();

  void loader.loadCore((d) => {
    coreLoaded = d;
  }).then(() => {
    if (disposed) return;
    coreLoaded = CORE_ASSETS.length;
    coreDone = true;
  });

  const beginStageLoad = (stageId: StageId) => {
    if (loader.isStageSettled(stageId)) {
      loadToken++;
      stageLoading = false;
      loadingStageId = null;
      return;
    }
    if (stageLoading && loadingStageId === stageId) return;
    const token = ++loadToken;
    stageLoading = true;
    loadingStageId = stageId;
    stageDone = 0;
    stageTotal = STAGE_ASSETS[stageId].length;
    audio.prefetchStage(stageId);
    void Promise.all([
      loader.ensureShared(),
      loader.ensureStage(stageId, (d, t) => {
        if (disposed || token !== loadToken) return;
        stageDone = d;
        stageTotal = t;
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
      audio.prefetchStage(target);
    } else if (g.scene === "map") {
      loader.prefetchStage(g.stageId);
      audio.prefetchStage(g.stageId);
    } else if (g.scene === "results") {
      const next = CAMPAIGN[g.stageIndex + 1];
      if (next) {
        loader.prefetchStage(next.id);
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
    void loader.ensureShared();
    if (needsStageAssets(g.scene) && !loader.isStageSettled(g.stageId)) {
      beginStageLoad(g.stageId);
    } else {
      maybePrefetch();
    }
    syncAudioScene();
  };

  const onGate = () => start();
  canvas.addEventListener("pointerdown", onGate);
  window.addEventListener("keydown", onGate);

  // iOS/WebKit only unlocks audio on touchend/click; resume is idempotent
  const unlock = () => {
    if (!gate) audio.resume();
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
      pauseIfPlaying();
      syncAudioScene(true);
    } else {
      unlock();
      if (!gate) syncAudioScene(false);
    }
  };
  const onPageHide = () => {
    pauseIfPlaying();
    syncAudioScene(true);
  };

  window.addEventListener("pointerup", unlock);
  window.addEventListener("touchend", unlock);
  window.addEventListener("click", unlock);
  window.addEventListener("keydown", onKeyHint);
  window.addEventListener("pointerdown", onTouchHint);
  window.addEventListener("blur", pauseIfPlaying);
  window.addEventListener("pagehide", onPageHide);
  document.addEventListener("visibilitychange", onVisibility);

  const frame = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (scale <= 0) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    if (gate) {
      time++;
      // Allow gamepad-only players to dismiss the start gate
      if (devices.pollGamepads()) {
        inputHint.kind = "pad";
        if (coreDone) {
          start();
          return;
        }
      }
      drawGate(ctx, loader.assets, opts.fonts, coreLoaded, CORE_ASSETS.length, time);
      if (bot && coreDone) start();
      return;
    }

    if (document.hidden) {
      loop.reset();
      return;
    }

    if (devices.pollGamepads()) inputHint.kind = "pad";

    // Gate simulation when entering a stage whose lazy bundle is still downloading
    if (needsStageAssets(g.scene) && !loader.isStageSettled(g.stageId)) {
      beginStageLoad(g.stageId);
    }
    if (stageLoading) {
      // Discard any inputs pressed while loading so nothing fires on resume
      devices.latch.consume();
      loop.reset();
      syncAudioScene();
      drawStageLoading(ctx, opts.fonts, getStage(g.stageId).title, stageDone, stageTotal);
      return;
    }

    const steps = loop.tick(now);
    for (let i = 0; i < steps; i++) {
      let input: InputFrame;
      if (bot) {
        devices.latch.consume();
        input = botInput(bot, g);
      } else if (swallowFrames > 0) {
        devices.latch.consume();
        swallowFrames--;
        input = EMPTY_INPUT;
      } else {
        input = devices.latch.consume();
      }

      const prevSf = g.sf;
      stepGame(g, input);
      time++;

      // Edge-triggered fatality comic-panel audio accents inside the fixed-step loop (never in rAF!)
      if (!g.paused && g.scene === "finisher" && g.result === "fatal" && g.sf !== prevSf) {
        if (g.sf === 120) audio.cueFinisherPanel(1);
        else if (g.sf === 250) audio.cueFinisherPanel(2);
        else if (g.sf === 330) audio.cueFinisherPanel(3);
      }

      const space: FxSpace =
        g.scene === "boss" ? "boss" : g.scene === "room" ? "room" : g.scene === "chase" ? "chase" : "screen";
      for (const e of g.events) {
        fxEvent(fx, e, space, g.save.settings.shake, g.save.settings.reducedFlashing);
        audio.event(e);
      }
      g.events.length = 0;
      if (!g.paused) stepFx(fx);

      if (g.stageId !== lastStageId) {
        lastStageId = g.stageId;
      }
      if (g.paused !== lastPaused) {
        lastPaused = g.paused;
        devices.releaseAll();
      }
      if (g.scene !== lastScene) {
        clearFx(fx);
        devices.releaseAll();
        lastScene = g.scene;
        maybePrefetch();
        if (needsStageAssets(g.scene) && !loader.isStageSettled(g.stageId)) {
          beginStageLoad(g.stageId);
          break;
        }
      }

      if (g.saveDirty) {
        writeSave(storage, g.save);
        g.saveDirty = false;
        audio.volume = g.save.settings.volume;
        audio.muted = g.save.settings.muted;
        audio.apply();
      }
    }

    emitUi();
    syncAudioScene();
    audio.tickMusic();

    if (stageLoading) {
      drawStageLoading(ctx, opts.fonts, getStage(g.stageId).title, stageDone, stageTotal);
    } else {
      drawGame(ctx, g, loader.assets, fx, opts.fonts, time, debug);
    }
  };

  raf = requestAnimationFrame(frame);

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
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      devices.dispose();
      loader.dispose();
      clearRenderCaches();
      canvas.removeEventListener("pointerdown", onGate);
      window.removeEventListener("keydown", onGate);
      window.removeEventListener("pointerup", unlock);
      window.removeEventListener("touchend", unlock);
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", onKeyHint);
      window.removeEventListener("pointerdown", onTouchHint);
      window.removeEventListener("blur", pauseIfPlaying);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
      audio.close();
    },
  };
}

export { BTN };
