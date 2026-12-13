"use client";

import { useEffect, useRef, useState } from "react";
import { BTN } from "@/game/core/input";
import { findStageByQuery } from "@/game/data/campaign";
import type { HostHandle, TouchUiState } from "@/game/engine/host";

/** Stick -> directional buttons with 1.3x angular sectors and 0.60/0.45 hysteresis. */
const DIRS = [
  {
    b: BTN.UP,
    on: (x: number, y: number) => y < -0.6 && Math.abs(y) > 1.3 * Math.abs(x),
    off: (x: number, y: number) => y > -0.45 || Math.abs(y) < Math.abs(x),
  },
  {
    b: BTN.DOWN,
    on: (x: number, y: number) => y > 0.6 && Math.abs(y) > 1.3 * Math.abs(x),
    off: (x: number, y: number) => y < 0.45 || Math.abs(y) < Math.abs(x),
  },
  {
    b: BTN.LEFT,
    on: (x: number, y: number) => x < -0.6 && Math.abs(x) > 1.3 * Math.abs(y),
    off: (x: number, y: number) => x > -0.45 || Math.abs(x) < Math.abs(y),
  },
  {
    b: BTN.RIGHT,
    on: (x: number, y: number) => x > 0.6 && Math.abs(x) > 1.3 * Math.abs(y),
    off: (x: number, y: number) => x < 0.45 || Math.abs(x) < Math.abs(y),
  },
];

const INITIAL_UI: TouchUiState = {
  scene: "title",
  paused: false,
  panel: null,
  launcherUnlocked: false,
  launcherReady: false,
};

export default function PlayClient({ fontDisplay, fontHand }: { fontDisplay: string; fontHand: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HostHandle | null>(null);
  const stickRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const dirsRef = useRef(0);
  const heldBtnsRef = useRef(0);
  const [touch, setTouch] = useState(false);
  const [ui, setUi] = useState<TouchUiState>(INITIAL_UI);

  const releaseAllTouch = () => {
    stickRef.current = null;
    if (knobRef.current) knobRef.current.style.transform = "translate(0px, 0px)";
    hostRef.current?.setAxis(0, 0);
    for (const d of DIRS) hostRef.current?.release(d.b);
    dirsRef.current = 0;
    if (heldBtnsRef.current !== 0) {
      hostRef.current?.release(heldBtnsRef.current);
      heldBtnsRef.current = 0;
    }
  };

  // Release any held touch inputs whenever dynamic button layouts swap (prevents stuck buttons on unmount)
  useEffect(() => {
    releaseAllTouch();
  }, [ui.scene, ui.paused, ui.panel]);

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
      hostRef.current?.dispose();
      hostRef.current = null;
    };
  }, [fontDisplay, fontHand]);

  const btn = (id: string, b: number, label: string, cls: string, aria: string) => (
    <button
      key={id}
      type="button"
      className={`pad-btn ${cls}`}
      aria-label={aria}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        heldBtnsRef.current |= b;
        hostRef.current?.press(b);
      }}
      onPointerUp={() => {
        heldBtnsRef.current &= ~b;
        hostRef.current?.release(b);
      }}
      onPointerCancel={() => {
        heldBtnsRef.current &= ~b;
        hostRef.current?.release(b);
      }}
    >
      {label}
    </button>
  );

  const stickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = stickRef.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const m = Math.max(1, Math.hypot(dx, dy));
    const r = Math.min(m, 60);
    const nx = (dx / m) * r;
    const ny = (dy / m) * r;
    if (knobRef.current) knobRef.current.style.transform = `translate(${nx}px, ${ny}px)`;
    const ax = nx / 60;
    const ay = ny / 60;
    hostRef.current?.setAxis(ax, ay);
    for (const d of DIRS) {
      const held = (dirsRef.current & d.b) !== 0;
      if (!held && d.on(ax, ay)) {
        dirsRef.current |= d.b;
        hostRef.current?.press(d.b);
      } else if (held && d.off(ax, ay)) {
        dirsRef.current &= ~d.b;
        hostRef.current?.release(d.b);
      }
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
      {touch && (
        <div className="pad">
          <div
            className="pad-stick"
            role="group"
            aria-label="Movement stick"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              stickRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
              hostRef.current?.press(0);
            }}
            onPointerMove={stickMove}
            onPointerUp={releaseAllTouch}
            onPointerCancel={releaseAllTouch}
          >
            <div ref={knobRef} className="pad-knob" />
          </div>
          {renderButtons()}
          <button
            type="button"
            className="pad-pause"
            aria-label="Pause"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              hostRef.current?.press(BTN.PAUSE);
            }}
            onPointerUp={() => hostRef.current?.release(BTN.PAUSE)}
            onPointerCancel={() => hostRef.current?.release(BTN.PAUSE)}
          >
            ❚❚
          </button>
          <button
            type="button"
            className="pad-full"
            aria-label="Fullscreen"
            onClick={() => {
              void document.documentElement.requestFullscreen?.().catch(() => undefined);
            }}
          >
            ⛶
          </button>
        </div>
      )}
      <div className="rotate-hint">Turn your phone sideways to play</div>
    </main>
  );
}
