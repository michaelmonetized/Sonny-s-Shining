"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BTN } from "@/game/core/input";
import { findStageByQuery } from "@/game/data/campaign";
import type { HostHandle, TouchUiState } from "@/game/engine/host";
import { TouchController } from "@/game/engine/touchController";

const INITIAL_UI: TouchUiState = {
  scene: "title",
  paused: false,
  panel: null,
  launcherUnlocked: false,
  launcherReady: false,
};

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

export default function PlayClient({ fontDisplay, fontHand }: { fontDisplay: string; fontHand: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HostHandle | null>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const touchCtrlRef = useRef<TouchController | null>(null);
  if (!touchCtrlRef.current) {
    touchCtrlRef.current = new TouchController(() => hostRef.current);
  }

  const [touch, setTouch] = useState(false);
  const [isGalleryUi, setIsGalleryUi] = useState(false);
  const [ui, setUi] = useState<TouchUiState>(INITIAL_UI);
  const [pressedIds, setPressedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [padPreset, setPadPreset] = useState<PadPreset>("std");
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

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

  // Release any held touch inputs whenever dynamic button layouts swap (prevents stuck buttons on unmount)
  useEffect(() => {
    releaseAllTouch();
  }, [ui.scene, ui.paused, ui.panel, releaseAllTouch]);

  useEffect(() => {
    // Hydrate touch preset & fullscreen capability strictly inside useEffect (zero SSR mismatch; zero storage access in ?gallery=1!)
    const isGalleryParam = new URLSearchParams(window.location.search).get("gallery") === "1";
    if (isGalleryParam) {
      window.setTimeout(() => setIsGalleryUi(true), 0);
    }
    if (!isGalleryParam) {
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
    const unlockAll = params.get("unlock") === "all";
    const gallery = params.get("gallery") === "1";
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
          autoplay: params.has("autoplay"),
          debug: (params.get("debug") ?? "").split(",").filter(Boolean),
          seed,
          initialStage,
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
    <main className="play-root">
      <canvas ref={canvasRef} className="play-canvas" tabIndex={0} aria-label="Sonny's Shining game" />
      {touch && !isGalleryUi && (
        <div
          className={`pad pad-preset-${padPreset}${ui.scene === "boss" ? " pad-boss" : ""}`}
          onContextMenu={(e) => e.preventDefault()}
        >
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
