/**
 * Browser host: canvas sizing (DPR, letterbox 16:9), fixed-step loop, devices, audio, save,
 * click/tap-to-start gate, loading screen. The only module that touches window/document.
 */
import { BTN } from "../core/input";
import { FixedLoop } from "../core/loop";
import { createBot, botInput } from "../logic/bot";
import { createGame, stepGame, type GameState } from "../logic/game";
import { loadSave, writeSave } from "../logic/save";
import { drawGame } from "../render/draw";
import { clearFx, createFx, fxEvent, stepFx, type FxSpace } from "../render/fx";
import { inputHint, type Fonts } from "../render/hud";
import { drawGate } from "../render/screens";
import { ASSET_IDS, loadAssets, type Assets } from "./assets";
import { Audio } from "./audio";
import { attachDevices } from "./devices";

export const VIEW_W = 1920;
export const VIEW_H = 1080;

export interface HostOptions {
  fonts: Fonts;
  autoplay: boolean;
  debug: string[];
  seed?: number;
}

export interface HostHandle {
  press(b: number): void;
  release(b: number): void;
  setAxis(x: number, y: number): void;
  dispose(): void;
}

export function startGame(canvas: HTMLCanvasElement, opts: HostOptions): HostHandle {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const devices = attachDevices(canvas);
  const audio = new Audio();
  const fx = createFx();
  const loop = new FixedLoop();
  const debug = new Set(opts.debug);
  const storage = (() => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  })();
  const g: GameState = createGame(opts.seed ?? (Date.now() & 0x7fffffff), loadSave(storage));
  const bot = opts.autoplay ? createBot() : null;
  let assets: Assets = {};
  let loaded = 0;
  let gate = true;
  let raf = 0;
  let time = 0;
  let disposed = false;
  let scale = 1;
  let lastScene = g.scene;

  const resize = () => {
    const parent = canvas.parentElement!;
    const pw = parent.clientWidth;
    const ph = parent.clientHeight;
    const w = Math.min(pw, (ph * VIEW_W) / VIEW_H);
    const h = (w * VIEW_H) / VIEW_W;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${Math.round(w)}px`;
    canvas.style.height = `${Math.round(h)}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = canvas.width / VIEW_W;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement!);
  resize();

  void loadAssets((d) => (loaded = d)).then((a) => {
    assets = a;
    loaded = ASSET_IDS.length;
  });

  const start = () => {
    if (!gate || loaded < ASSET_IDS.length) return;
    gate = false;
    // the click/key that dismissed the gate must not also confirm the title menu
    devices.latch.consume();
    audio.resume();
    audio.volume = g.save.settings.volume;
    audio.muted = g.save.settings.muted;
    audio.apply();
    canvas.focus();
  };
  const onGate = () => start();
  canvas.addEventListener("pointerdown", onGate);
  window.addEventListener("keydown", onGate);
  // iOS/WebKit only unlocks audio on touchend/click; resume is idempotent
  const unlock = () => {
    if (!gate) audio.resume();
  };
  const onKeyHint = () => (inputHint.kind = "keys");
  const onTouchHint = (e: PointerEvent) => {
    if (e.pointerType === "touch") inputHint.kind = "touch";
  };
  const pauseIfPlaying = () => {
    if ((g.scene === "room" || g.scene === "boss") && !g.paused) {
      g.paused = true;
      g.menu = 0;
    }
  };
  const onVisibility = () => {
    if (document.hidden) pauseIfPlaying();
    else unlock();
  };
  window.addEventListener("pointerup", unlock);
  window.addEventListener("touchend", unlock);
  window.addEventListener("click", unlock);
  window.addEventListener("keydown", onKeyHint);
  window.addEventListener("pointerdown", onTouchHint);
  window.addEventListener("blur", pauseIfPlaying);
  document.addEventListener("visibilitychange", onVisibility);

  const frame = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (gate) {
      time++;
      drawGate(ctx, assets, opts.fonts, loaded, ASSET_IDS.length, time);
      if (bot && loaded >= ASSET_IDS.length) gate = false;
      return;
    }
    if (document.hidden) {
      loop.reset();
      return;
    }
    if (devices.pollGamepads()) inputHint.kind = "pad";
    const steps = loop.tick(now);
    for (let i = 0; i < steps; i++) {
      const input = bot ? botInput(bot, g) : devices.latch.consume();
      if (bot) devices.latch.consume();
      stepGame(g, input);
      time++;
      const space: FxSpace = g.scene === "boss" ? "boss" : g.scene === "room" ? "room" : "screen";
      for (const e of g.events) {
        fxEvent(fx, e, space, g.save.settings.shake, g.save.settings.reducedFlashing);
        audio.event(e);
      }
      g.events.length = 0;
      if (!g.paused) stepFx(fx);
      if (g.scene !== lastScene) {
        clearFx(fx);
        lastScene = g.scene;
      }
      if (g.saveDirty) {
        writeSave(storage, g.save);
        g.saveDirty = false;
        audio.volume = g.save.settings.volume;
        audio.muted = g.save.settings.muted;
        audio.apply();
      }
    }
    audio.setMusic(g.scene !== "finisher" && g.scene !== "gameover");
    audio.tickMusic();
    drawGame(ctx, g, assets, fx, opts.fonts, time, debug);
  };
  raf = requestAnimationFrame(frame);

  return {
    press: (b) => {
      start();
      devices.latch.press(b);
    },
    release: (b) => devices.latch.release(b),
    setAxis: (x, y) => {
      devices.latch.axisX = x;
      devices.latch.axisY = y;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      devices.dispose();
      canvas.removeEventListener("pointerdown", onGate);
      window.removeEventListener("keydown", onGate);
      window.removeEventListener("pointerup", unlock);
      window.removeEventListener("touchend", unlock);
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", onKeyHint);
      window.removeEventListener("pointerdown", onTouchHint);
      window.removeEventListener("blur", pauseIfPlaying);
      document.removeEventListener("visibilitychange", onVisibility);
      void audio.ctx?.close();
    },
  };
}

export { BTN };
