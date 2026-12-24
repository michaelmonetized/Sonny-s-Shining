"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BUNDLED_BUILD_SHA } from "@/game/core/buildVersion";
import { BTN } from "@/game/core/input";
import {
  autoReloadDelayMs,
  buildReloadUrl,
  canAutoReloadForSha,
  commitAutoReloadSha,
  shouldShowUpdateBanner,
  stripReloadParam,
  VersionMonitor,
  type VersionUpdateInfo,
} from "@/game/engine/versionCheck";
import { BOSS_IDS, findStageByQuery } from "@/game/data/campaign";
import type { BossId } from "@/game/data/types";
import type { HostHandle, TouchUiState } from "@/game/engine/host";
import { TouchController } from "@/game/engine/touchController";

const INITIAL_UI: TouchUiState = {
  gate: true,
  scene: "title",
  paused: false,
  panel: null,
  launcherUnlocked: false,
  launcherReady: false,
  reducedFlashing: false,
  bossFinish: null,
  finisherUi: null,
};

function parseFatalityBossQuery(params: URLSearchParams): BossId {
  const rawBoss = params.get("boss")?.trim().toLowerCase() ?? "";
  if (rawBoss && rawBoss !== "1" && (BOSS_IDS as readonly string[]).includes(rawBoss)) {
    return rawBoss as BossId;
  }
  const rawLevel = params.get("level")?.trim().toLowerCase() ?? "";
  if (rawLevel && (BOSS_IDS as readonly string[]).includes(rawLevel)) {
    return rawLevel as BossId;
  }
  return "bertie";
}

type PadPreset = "std" | "compact" | "highvis";
const PAD_PRESETS: readonly PadPreset[] = ["std", "compact", "highvis"];
const PAD_PRESET_LABELS: Record<PadPreset, string> = {
  std: "PAD",
  compact: "PAD S",
  highvis: "PAD+",
};
const PAD_STORAGE_KEY = "sonnys-shining/touch-preset";

function safeSetCapture(el: Element, pointerId: number) {
  try {
    el.setPointerCapture(pointerId);
  } catch {
    /* ignore synthetic / restricted pointer capture failures */
  }
}

function getSafeSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export default function PlayClient({ fontDisplay, fontHand }: { fontDisplay: string; fontHand: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fatalityVideoRef = useRef<HTMLVideoElement>(null);
  const fatalityPosterRef = useRef<HTMLImageElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HostHandle | null>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const touchCtrlRef = useRef<TouchController | null>(null);
  if (!touchCtrlRef.current) {
    touchCtrlRef.current = new TouchController(() => hostRef.current);
  }

  const [touch, setTouch] = useState(false);
  const [isGalleryUi, setIsGalleryUi] = useState(false);
  const [isAutoplayUi, setIsAutoplayUi] = useState(false);
  const [ui, setUi] = useState<TouchUiState>(INITIAL_UI);
  const [pressedIds, setPressedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [padPreset, setPadPreset] = useState<PadPreset>("std");
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<VersionUpdateInfo | null>(null);

  const syncPressed = useCallback(() => {
    const ctrl = touchCtrlRef.current;
    if (!ctrl) return;
    setPressedIds(new Set(ctrl.getPressedIds()));
  }, []);

  const resetKnob = useCallback(() => {
    if (knobRef.current) knobRef.current.style.transform = "translate(0px, 0px)";
  }, []);

  const releaseAllTouch = useCallback(() => {
    touchCtrlRef.current?.releaseAll();
    resetKnob();
    setPressedIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, [resetKnob]);

  const isBossFinish = Boolean(ui.bossFinish);

  // Release any held touch inputs whenever dynamic button layouts swap (prevents stuck buttons on unmount).
  // Keyed on Boolean(ui.bossFinish), NOT on ui.bossFinish.index, so landing steps never drops held touches!
  useEffect(() => {
    releaseAllTouch();
  }, [ui.scene, ui.paused, ui.panel, isBossFinish, releaseAllTouch]);

  useEffect(() => {
    // Hydrate touch preset & fullscreen capability strictly inside useEffect (zero SSR mismatch; zero storage access in ?gallery=1!)
    const params = new URLSearchParams(window.location.search);
    const isGalleryParam = params.get("gallery") === "1";
    const isAutoplayParam = params.has("autoplay");
    if (isGalleryParam) {
      window.setTimeout(() => setIsGalleryUi(true), 0);
    }
    if (isAutoplayParam) {
      window.setTimeout(() => setIsAutoplayUi(true), 0);
    }
    if (!isGalleryParam) {
      const cleaned = stripReloadParam(window.location.href);
      if (cleaned) {
        try {
          window.history.replaceState(null, "", cleaned);
        } catch {
          /* ignore restricted history API */
        }
      }
      try {
        const saved = window.sessionStorage.getItem(PAD_STORAGE_KEY);
        if (saved === "std" || saved === "compact" || saved === "highvis") {
          setPadPreset(saved);
        }
      } catch {
        /* ignore Safari Private Mode / restricted WebViews */
      }
    }
    const fsSupported =
      typeof document !== "undefined" &&
      Boolean(document.fullscreenEnabled) &&
      typeof document.documentElement?.requestFullscreen === "function";
    setCanFullscreen(fsSupported);
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Stale-tab version monitor: checks /game/version.json (no-store) on startup, visibilitychange, pageshow(persisted), and online
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (
      isGalleryUi ||
      isAutoplayUi ||
      params.get("gallery") === "1" ||
      params.has("autoplay") ||
      typeof fetch !== "function"
    ) {
      return;
    }
    const monitor = new VersionMonitor({
      bundledSha: BUNDLED_BUILD_SHA,
      fetchFn: (input, init) => fetch(input, init),
      onUpdate: (info) => setUpdateInfo(info),
    });
    void monitor.check(true);

    const onVis = () => {
      if (document.visibilityState === "visible") {
        void monitor.check(false);
      }
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        void monitor.check(true);
      }
    };
    const onOnline = () => {
      void monitor.check(false);
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("online", onOnline);
    return () => {
      monitor.dispose();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("online", onOnline);
    };
  }, [isGalleryUi, isAutoplayUi]);

  // Safe auto-reload on gate/title (1.5s) or paused (2.5s, cancelled on Resume); NEVER mid-fight!
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (
      !updateInfo ||
      isGalleryUi ||
      isAutoplayUi ||
      params.get("gallery") === "1" ||
      params.has("autoplay")
    ) {
      return;
    }
    const delay = autoReloadDelayMs(ui);
    if (delay === null) return;
    const storage = getSafeSessionStorage();
    if (!canAutoReloadForSha(storage, updateInfo.latestSha)) return;

    let timer: number | null = null;
    const clearTimer = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
    };
    const schedule = () => {
      clearTimer();
      if (document.visibilityState !== "visible") return;
      timer = window.setTimeout(() => {
        timer = null;
        if (document.visibilityState !== "visible") return;
        const st = getSafeSessionStorage();
        if (!commitAutoReloadSha(st, updateInfo.latestSha)) return;
        window.location.replace(buildReloadUrl(window.location.href, updateInfo.latestSha));
      }, delay);
    };
    schedule();
    const onVis = () => {
      if (document.visibilityState === "visible") schedule();
      else clearTimer();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearTimer();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [updateInfo, ui, isGalleryUi, isAutoplayUi]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    const params = new URLSearchParams(window.location.search);
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const t = window.setTimeout(() => setTouch(coarse), 0);

    // Enable touch controls on hybrid touch laptops/tablets on first touch
    const onFirstTouch = (e: PointerEvent) => {
      if (e.pointerType === "touch") setTouch(true);
    };
    const onBlur = () => releaseAllTouch();
    const onVis = () => {
      if (document.hidden) releaseAllTouch();
    };
    window.addEventListener("pointerdown", onFirstTouch);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);

    // Sanitize query params
    const rawSeed = params.get("seed");
    const parsedSeed = rawSeed !== null && rawSeed.trim() !== "" ? Number(rawSeed) : NaN;
    const seed = Number.isFinite(parsedSeed) ? Math.floor(parsedSeed) : undefined;
    const initialStage = findStageByQuery(params.get("level"))?.id ?? null;
    const initialBoss = params.get("boss") === "1";
    const unlockAll = params.get("unlock") === "all";
    const gallery = params.get("gallery") === "1";
    const initialFatality: BossId | null = !gallery && params.get("fatality") === "1" ? parseFatalityBossQuery(params) : null;
    const rawStrip = params.get("strip");
    const galleryStrip = rawStrip === "run" || rawStrip === "dash" ? rawStrip : null;
    const rawPage = params.get("page");
    const parsedPage = rawPage !== null && rawPage.trim() !== "" ? Number(rawPage) : NaN;
    const galleryPage = Number.isFinite(parsedPage) ? Math.floor(parsedPage) - 1 : 0;

    void (async () => {
      try {
        // Canvas text needs the hashed next/font families loaded before first draw (guarded for restricted WebViews)
        if (typeof document !== "undefined" && document.fonts?.load) {
          await Promise.all([
            document.fonts.load(`40px ${fontDisplay}`),
            document.fonts.load(`40px ${fontHand}`),
          ]).catch(() => undefined);
        }
        const { startGame } = await import("@/game/engine/host");
        if (disposed) return;
        hostRef.current = startGame(canvas, {
          fonts: { display: fontDisplay, hand: fontHand },
          fatalityVideo: fatalityVideoRef.current,
          fatalityPoster: fatalityPosterRef.current,
          overlayCanvas: overlayCanvasRef.current,
          autoplay: params.has("autoplay"),
          debug: (params.get("debug") ?? "").split(",").filter(Boolean),
          seed,
          initialStage,
          initialBoss,
          initialFatality,
          unlockAll,
          gallery,
          galleryStrip,
          galleryPage,
          onUiState: (next) => {
            if (!disposed) setUi(next);
          },
        });
      } catch {
        // Ignore boot failure on torn-down / unsupported canvas environments
      }
    })();

    return () => {
      disposed = true;
      window.clearTimeout(t);
      window.removeEventListener("pointerdown", onFirstTouch);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
      releaseAllTouch();
      hostRef.current?.dispose();
      hostRef.current = null;
    };
  }, [fontDisplay, fontHand, releaseAllTouch]);

  const cyclePreset = () => {
    if (isGalleryUi) return;
    const idx = PAD_PRESETS.indexOf(padPreset);
    const next = PAD_PRESETS[(idx + 1) % PAD_PRESETS.length];
    setPadPreset(next);
    try {
      window.sessionStorage.setItem(PAD_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  };

  const toggleFullscreen = () => {
    if (!canFullscreen) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => undefined);
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    }
  };

  const onButtonRelease = (pointerId: number) => {
    if (touchCtrlRef.current?.buttonUp(pointerId)) syncPressed();
  };

  const btn = (id: string, b: number, label: string, cls: string, aria: string) => (
    <button
      key={id}
      type="button"
      className={`pad-btn ${cls}${pressedIds.has(id) ? " pressed" : ""}`}
      aria-label={aria}
      onPointerDown={(e) => {
        e.preventDefault();
        safeSetCapture(e.currentTarget, e.pointerId);
        if (touchCtrlRef.current?.buttonDown(e.pointerId, id, b)) syncPressed();
      }}
      onPointerUp={(e) => onButtonRelease(e.pointerId)}
      onPointerCancel={(e) => onButtonRelease(e.pointerId)}
      onLostPointerCapture={(e) => onButtonRelease(e.pointerId)}
    >
      {label}
    </button>
  );

  const stickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const ctrl = touchCtrlRef.current;
    if (!ctrl || ctrl.isStickActive()) return;
    safeSetCapture(e.currentTarget, e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = Math.max(32, rect.width * 0.4);
    const off = ctrl.stickDown(e.pointerId, e.clientX, e.clientY, cx, cy, radius);
    if (off && knobRef.current) {
      knobRef.current.style.transform = `translate(${off.nx}px, ${off.ny}px)`;
    }
  };

  const stickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const off = touchCtrlRef.current?.stickMove(e.pointerId, e.clientX, e.clientY);
    if (off && knobRef.current) {
      knobRef.current.style.transform = `translate(${off.nx}px, ${off.ny}px)`;
    }
  };

  const stickRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    // Release ONLY the stick — NEVER cancels held action buttons like TOWEL or BRAKE!
    if (touchCtrlRef.current?.stickUp(e.pointerId)) {
      resetKnob();
    }
  };

  const triggerSkipFinisher = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.blur();
    canvasRef.current?.focus();
    hostRef.current?.skipFinisher();
  };

  const triggerReplayFatality = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.blur();
    canvasRef.current?.focus();
    hostRef.current?.replayFatality();
  };

  const triggerNextFatalityBoss = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.blur();
    canvasRef.current?.focus();
    hostRef.current?.nextFatalityBoss();
  };

  // Keyboard convenience for ?fatality=1 preview end screen (R = replay, Right/N = next boss)
  useEffect(() => {
    if (!ui.finisherUi?.isPreview || !ui.finisherUi.previewFinished) return;
    const onPreviewKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "KeyR" || e.code === "Enter") {
        e.preventDefault();
        hostRef.current?.replayFatality();
      } else if (e.code === "ArrowRight" || e.code === "KeyN") {
        e.preventDefault();
        hostRef.current?.nextFatalityBoss();
      }
    };
    window.addEventListener("keydown", onPreviewKey);
    return () => window.removeEventListener("keydown", onPreviewKey);
  }, [ui.finisherUi?.isPreview, ui.finisherUi?.previewFinished]);

  const showUpdateBanner = Boolean(updateInfo && !isGalleryUi && !isAutoplayUi && shouldShowUpdateBanner(ui));
  const triggerManualReload = () => {
    if (!updateInfo) return;
    window.location.replace(buildReloadUrl(window.location.href, updateInfo.latestSha));
  };

  const nextFinishStep = ui.bossFinish ? ui.bossFinish.steps[ui.bossFinish.index] ?? null : null;

  const renderFatalityTouchPad = () => {
    if (!ui.bossFinish) return null;
    const nextKind = nextFinishStep?.kind ?? null;
    const leftNext = nextKind === "left";
    const rightNext = nextKind === "right";
    const lightNext = nextKind === "light";
    const heavyNext = nextKind === "heavy";
    return (
      <>
        <div className="pad-fatality-dirs" role="group" aria-label="Fatality directions">
          <button
            type="button"
            className={`pad-btn pad-fat-btn b-fat-dir${leftNext ? " next-step" : ""}${pressedIds.has("fat-left") ? " pressed" : ""}`}
            aria-label="Fatality Left"
            onPointerDown={(e) => {
              e.preventDefault();
              safeSetCapture(e.currentTarget, e.pointerId);
              if (touchCtrlRef.current?.buttonDown(e.pointerId, "fat-left", BTN.LEFT)) syncPressed();
            }}
            onPointerUp={(e) => onButtonRelease(e.pointerId)}
            onPointerCancel={(e) => onButtonRelease(e.pointerId)}
            onLostPointerCapture={(e) => onButtonRelease(e.pointerId)}
          >
            <span className="fat-arrow">◄</span>
            {leftNext && <span className="fat-cue">TAP</span>}
          </button>
          <button
            type="button"
            className={`pad-btn pad-fat-btn b-fat-dir${rightNext ? " next-step" : ""}${pressedIds.has("fat-right") ? " pressed" : ""}`}
            aria-label="Fatality Right"
            onPointerDown={(e) => {
              e.preventDefault();
              safeSetCapture(e.currentTarget, e.pointerId);
              if (touchCtrlRef.current?.buttonDown(e.pointerId, "fat-right", BTN.RIGHT)) syncPressed();
            }}
            onPointerUp={(e) => onButtonRelease(e.pointerId)}
            onPointerCancel={(e) => onButtonRelease(e.pointerId)}
            onLostPointerCapture={(e) => onButtonRelease(e.pointerId)}
          >
            <span className="fat-arrow">►</span>
            {rightNext && <span className="fat-cue">TAP</span>}
          </button>
        </div>
        <div className="pad-fatality-actions" role="group" aria-label="Fatality strike buttons">
          <button
            type="button"
            className={`pad-btn pad-fat-btn b-light${lightNext ? " next-step strike-ready" : ""}${pressedIds.has("fat-light") ? " pressed" : ""}`}
            aria-label="Fatality Punch"
            onPointerDown={(e) => {
              e.preventDefault();
              safeSetCapture(e.currentTarget, e.pointerId);
              // Pure BTN.LIGHT (never BTN.CONFIRM) so trailing taps never skip into results!
              if (touchCtrlRef.current?.buttonDown(e.pointerId, "fat-light", BTN.LIGHT)) syncPressed();
            }}
            onPointerUp={(e) => onButtonRelease(e.pointerId)}
            onPointerCancel={(e) => onButtonRelease(e.pointerId)}
            onLostPointerCapture={(e) => onButtonRelease(e.pointerId)}
          >
            <span>PUNCH</span>
            {lightNext && <span className="fat-cue">FINISH!</span>}
          </button>
          <button
            type="button"
            className={`pad-btn pad-fat-btn b-heavy${heavyNext ? " next-step strike-ready" : ""}${pressedIds.has("fat-heavy") ? " pressed" : ""}`}
            aria-label="Fatality Swing"
            onPointerDown={(e) => {
              e.preventDefault();
              safeSetCapture(e.currentTarget, e.pointerId);
              if (touchCtrlRef.current?.buttonDown(e.pointerId, "fat-heavy", BTN.HEAVY)) syncPressed();
            }}
            onPointerUp={(e) => onButtonRelease(e.pointerId)}
            onPointerCancel={(e) => onButtonRelease(e.pointerId)}
            onLostPointerCapture={(e) => onButtonRelease(e.pointerId)}
          >
            <span>SWING</span>
            {heavyNext && <span className="fat-cue">FINISH!</span>}
          </button>
        </div>
      </>
    );
  };

  const renderButtons = () => {
    if (ui.paused || ui.panel !== null) {
      return (
        <div className="pad-buttons pad-2">
          {btn("ok", BTN.CONFIRM, "OK", "b-ok", "Confirm")}
          {btn("back", BTN.BACK, "BACK", "b-back", "Back")}
        </div>
      );
    }
    if (ui.scene === "room") {
      return (
        <div className={`pad-buttons ${ui.launcherUnlocked ? "pad-3col" : ""}`}>
          {btn("light", BTN.LIGHT | BTN.CONFIRM, "PUNCH", "b-light", "Punch")}
          {btn("heavy", BTN.HEAVY, "SWING", "b-heavy", "Swing")}
          {btn("towel", BTN.TOWEL, "TOWEL", "b-towel", "Towel Catch")}
          {btn("dodge", BTN.DODGE, "DODGE", "b-dodge", "Dodge")}
          {ui.launcherUnlocked &&
            btn("launch", BTN.SPECIAL, "LAUNCH", ui.launcherReady ? "b-launch ready" : "b-launch", "Ball Launcher")}
        </div>
      );
    }
    if (ui.scene === "boss") {
      return (
        <div className="pad-buttons pad-3col">
          {btn("light", BTN.LIGHT | BTN.CONFIRM, "PUNCH", "b-light", "Punch")}
          {btn("heavy", BTN.HEAVY, "SWING", "b-heavy", "Swing")}
          {btn("jump", BTN.JUMP, "JUMP", "b-jump", "Jump")}
          {btn("towel", BTN.TOWEL, "TOWEL", "b-towel", "Towel Catch")}
          {btn("dodge", BTN.DODGE, "DODGE", "b-dodge", "Dodge")}
          {ui.launcherUnlocked &&
            btn("launch", BTN.SPECIAL, "LAUNCH", ui.launcherReady ? "b-launch ready" : "b-launch", "Ball Launcher")}
        </div>
      );
    }
    if (ui.scene === "chase") {
      return (
        <div className="pad-buttons pad-2">
          {btn("ram", BTN.DODGE, "RAM", "b-ram", "Ram")}
          {btn("brake", BTN.DOWN, "BRAKE", "b-brake", "Brake")}
        </div>
      );
    }
    if (ui.scene === "labyrinth") {
      return <div className="pad-buttons pad-1">{btn("ok", BTN.CONFIRM, "OK", "b-ok", "Continue")}</div>;
    }
    return (
      <div className="pad-buttons pad-2">
        {btn("ok", BTN.CONFIRM, "OK", "b-ok", "Confirm")}
        {btn("back", BTN.BACK, "BACK", "b-back", "Back")}
      </div>
    );
  };

  return (
    <main className={`play-root${showUpdateBanner ? " has-update-banner" : ""}`}>
      <div className="play-stage">
        <canvas ref={canvasRef} className="play-canvas" tabIndex={0} aria-label="Sonny's Shining game" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={fatalityPosterRef} className="play-poster-fatality" alt="" aria-hidden="true" />
        <video
          ref={fatalityVideoRef}
          className="play-video-fatality"
          muted
          playsInline
          preload="none"
          disablePictureInPicture
          disableRemotePlayback
          aria-hidden="true"
        />
        <canvas ref={overlayCanvasRef} className="play-canvas-overlay" aria-hidden="true" />
      </div>
      {showUpdateBanner && updateInfo && (
        <button
          type="button"
          className={`update-banner${touch ? " has-touch" : ""}`}
          role="status"
          aria-live="polite"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            triggerManualReload();
          }}
        >
          NEW VERSION AVAILABLE — TAP TO RELOAD
          <span className="update-banner-sub">
            {updateInfo.currentSha.toUpperCase()} → {updateInfo.latestSha.toUpperCase()}
          </span>
        </button>
      )}
      {!isGalleryUi && !ui.gate && ui.finisherUi && (
        <div className={`cinema-controls${ui.reducedFlashing ? " reduced-motion" : ""}`}>
          {ui.finisherUi.canSkip && (
            <button
              type="button"
              className="cinema-btn cinema-skip"
              aria-label="Skip fatality cinematic"
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onClick={triggerSkipFinisher}
            >
              SKIP ▸▸
              {!touch && <span className="cinema-key">ENTER / SPACE</span>}
            </button>
          )}
          {ui.finisherUi.isPreview && ui.finisherUi.previewFinished && (
            <div className="cinema-preview-bar" role="group" aria-label="Fatality preview controls">
              <button
                type="button"
                className="cinema-btn cinema-replay"
                aria-label="Replay fatality cinematic"
                onPointerDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                onClick={triggerReplayFatality}
              >
                ↻ REPLAY {ui.finisherUi.bossId.toUpperCase()}
              </button>
              <button
                type="button"
                className="cinema-btn cinema-next"
                aria-label="Preview next boss fatality"
                onPointerDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                onClick={triggerNextFatalityBoss}
              >
                NEXT BOSS ▸
              </button>
            </div>
          )}
        </div>
      )}
      {touch && !isGalleryUi && ui.scene !== "finisher" && (
        <div
          className={`pad pad-preset-${padPreset}${ui.scene === "boss" ? " pad-boss" : ""}${ui.reducedFlashing ? " pad-reduced" : ""}`}
          onContextMenu={(e) => e.preventDefault()}
        >
          {ui.bossFinish ? (
            renderFatalityTouchPad()
          ) : (
            <>
              <div
                className="pad-stick"
                role="group"
                aria-label="Movement stick"
                onPointerDown={stickDown}
                onPointerMove={stickMove}
                onPointerUp={stickRelease}
                onPointerCancel={stickRelease}
                onLostPointerCapture={stickRelease}
              >
                <span className="stick-dir stick-up" aria-hidden="true">▲</span>
                <span className="stick-dir stick-down" aria-hidden="true">▼</span>
                <span className="stick-dir stick-left" aria-hidden="true">◄</span>
                <span className="stick-dir stick-right" aria-hidden="true">►</span>
                <div ref={knobRef} className="pad-knob" />
              </div>
              {renderButtons()}
            </>
          )}
          <div className="pad-utils">
            <button
              type="button"
              className={`pad-util${pressedIds.has("pause") ? " pressed" : ""}`}
              aria-label="Pause"
              onPointerDown={(e) => {
                e.preventDefault();
                safeSetCapture(e.currentTarget, e.pointerId);
                if (touchCtrlRef.current?.buttonDown(e.pointerId, "pause", BTN.PAUSE)) syncPressed();
              }}
              onPointerUp={(e) => onButtonRelease(e.pointerId)}
              onPointerCancel={(e) => onButtonRelease(e.pointerId)}
              onLostPointerCapture={(e) => onButtonRelease(e.pointerId)}
            >
              ❚❚
            </button>
            <button
              type="button"
              className="pad-util pad-preset-btn"
              aria-label={`Touch pad size preset: ${padPreset}`}
              onClick={cyclePreset}
            >
              {PAD_PRESET_LABELS[padPreset]}
            </button>
            {canFullscreen && (
              <button
                type="button"
                className="pad-util"
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? "✕" : "⛶"}
              </button>
            )}
          </div>
        </div>
      )}
      <div className="rotate-hint">Turn your phone sideways to play</div>
    </main>
  );
}
