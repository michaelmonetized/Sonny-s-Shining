"use client";

import { useEffect, useRef, useState } from "react";
import type { HostHandle } from "@/game/engine/host";

const BTN = { LIGHT: 1, HEAVY: 2, TOWEL: 4, DODGE: 8, PAUSE: 32, CONFIRM: 64, UP: 256, DOWN: 512, LEFT: 1024, RIGHT: 2048 } as const;

/** stick -> direction buttons with hysteresis (menus, boss jump/crouch, finisher → →) */
const DIRS = [
  { b: BTN.UP, on: (x: number, y: number) => y < -0.6, off: (x: number, y: number) => y > -0.45 },
  { b: BTN.DOWN, on: (x: number, y: number) => y > 0.6, off: (x: number, y: number) => y < 0.45 },
  { b: BTN.LEFT, on: (x: number) => x < -0.6, off: (x: number) => x > -0.45 },
  { b: BTN.RIGHT, on: (x: number) => x > 0.6, off: (x: number) => x < 0.45 },
];

export default function PlayClient({ fontDisplay, fontHand }: { fontDisplay: string; fontHand: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HostHandle | null>(null);
  const stickRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const dirsRef = useRef(0);
  const [touch, setTouch] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    const params = new URLSearchParams(window.location.search);
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const t = window.setTimeout(() => setTouch(coarse), 0);
    void (async () => {
      // canvas text needs the hashed next/font families loaded before first draw
      await Promise.all([document.fonts.load(`40px ${fontDisplay}`), document.fonts.load(`40px ${fontHand}`)]).catch(() => undefined);
      const { startGame } = await import("@/game/engine/host");
      if (disposed) return;
      hostRef.current = startGame(canvas, {
        fonts: { display: fontDisplay, hand: fontHand },
        autoplay: params.has("autoplay"),
        debug: (params.get("debug") ?? "").split(",").filter(Boolean),
        seed: params.has("seed") ? Number(params.get("seed")) : undefined,
      });
    })();
    return () => {
      disposed = true;
      window.clearTimeout(t);
      hostRef.current?.dispose();
      hostRef.current = null;
    };
  }, [fontDisplay, fontHand]);

  const btn = (b: number, label: string, cls: string) => (
    <button
      className={`pad-btn ${cls}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        hostRef.current?.press(b);
      }}
      onPointerUp={() => hostRef.current?.release(b)}
      onPointerCancel={() => hostRef.current?.release(b)}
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
    setKnob({ x: nx, y: ny });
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
  const stickEnd = () => {
    stickRef.current = null;
    setKnob({ x: 0, y: 0 });
    hostRef.current?.setAxis(0, 0);
    for (const d of DIRS) hostRef.current?.release(d.b);
    dirsRef.current = 0;
  };

  return (
    <main className="play-root">
      <canvas ref={canvasRef} className="play-canvas" tabIndex={0} aria-label="Sonny's Shining game" />
      {touch && (
        <div className="pad">
          <div
            className="pad-stick"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              stickRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
              hostRef.current?.press(0);
            }}
            onPointerMove={stickMove}
            onPointerUp={stickEnd}
            onPointerCancel={stickEnd}
          >
            <div className="pad-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
          </div>
          <div className="pad-buttons">
            {btn(BTN.LIGHT | BTN.CONFIRM, "PUNCH", "b-light")}
            {btn(BTN.HEAVY, "SWING", "b-heavy")}
            {btn(BTN.TOWEL, "TOWEL", "b-towel")}
            {btn(BTN.DODGE, "DODGE", "b-dodge")}
          </div>
          <button className="pad-pause" onPointerDown={() => hostRef.current?.press(BTN.PAUSE)} onPointerUp={() => hostRef.current?.release(BTN.PAUSE)}>
            ❚❚
          </button>
          <button
            className="pad-full"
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
