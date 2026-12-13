/** Keyboard, mouse, gamepad and touch -> InputLatch. Browser-only (called from the host). */
import { BTN, InputLatch } from "../core/input";

const KEYS: Record<string, number> = {
  KeyW: BTN.UP,
  ArrowUp: BTN.UP,
  KeyS: BTN.DOWN,
  ArrowDown: BTN.DOWN,
  KeyA: BTN.LEFT,
  ArrowLeft: BTN.LEFT,
  KeyD: BTN.RIGHT,
  ArrowRight: BTN.RIGHT,
  KeyJ: BTN.LIGHT,
  KeyK: BTN.HEAVY,
  KeyL: BTN.TOWEL,
  KeyQ: BTN.TOWEL,
  KeyE: BTN.SPECIAL,
  KeyU: BTN.SPECIAL,
  Space: BTN.DODGE,
  ShiftLeft: BTN.DODGE,
  ShiftRight: BTN.DODGE,
  Enter: BTN.CONFIRM,
  NumpadEnter: BTN.CONFIRM,
  Escape: BTN.PAUSE,
  KeyP: BTN.PAUSE,
  Backspace: BTN.BACK,
};
const PREVENT = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Backspace"]);

export interface Devices {
  latch: InputLatch;
  /** returns true when a gamepad produced deliberate input this frame (above drift threshold) */
  pollGamepads(): boolean;
  dispose(): void;
}

export function attachDevices(target: HTMLElement): Devices {
  const latch = new InputLatch();
  const pad = { prev: 0 };
  const onKeyDown = (e: KeyboardEvent) => {
    const b = KEYS[e.code];
    if (b === undefined) return;
    if (PREVENT.has(e.code)) e.preventDefault();
    if (!e.repeat) latch.press(b);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const b = KEYS[e.code];
    if (b !== undefined) latch.release(b);
  };
  const onMouseDown = (e: MouseEvent) => {
    if (e.button === 0) latch.press(BTN.LIGHT);
    if (e.button === 2) latch.press(BTN.HEAVY);
  };
  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) latch.release(BTN.LIGHT);
    if (e.button === 2) latch.release(BTN.HEAVY);
  };
  const onContext = (e: Event) => e.preventDefault();
  const onBlur = () => latch.releaseAll();
  const onVis = () => {
    if (document.hidden) latch.releaseAll();
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  target.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);
  target.addEventListener("contextmenu", onContext);
  window.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onVis);

  return {
    latch,
    pollGamepads() {
      const pads = navigator.getGamepads?.() ?? [];
      let mask = 0;
      let ax = 0;
      let ay = 0;
      for (const gp of pads) {
        if (!gp) continue;
        const b = (i: number) => gp.buttons[i]?.pressed ?? false;
        if (b(0)) mask |= BTN.DODGE | BTN.CONFIRM;
        if (b(1)) mask |= BTN.BACK | BTN.JUMP;
        if (b(2)) mask |= BTN.LIGHT;
        if (b(3)) mask |= BTN.HEAVY;
        if (b(4) || b(6)) mask |= BTN.TOWEL;
        if (b(7)) mask |= BTN.SPECIAL;
        if (b(9)) mask |= BTN.PAUSE;
        if (b(12)) mask |= BTN.UP;
        if (b(13)) mask |= BTN.DOWN;
        if (b(14)) mask |= BTN.LEFT;
        if (b(15)) mask |= BTN.RIGHT;
        const x = gp.axes[0] ?? 0;
        const y = gp.axes[1] ?? 0;
        if (Math.hypot(x, y) > 0.22) {
          ax = x;
          ay = y;
        }
        // 1.3x angular-sector dominance prevents diagonal thumb drift from triggering accidental jumps/crouches
        if (y < -0.6 && Math.abs(y) > 1.3 * Math.abs(x)) mask |= BTN.UP;
        if (y > 0.6 && Math.abs(y) > 1.3 * Math.abs(x)) mask |= BTN.DOWN;
        if (x < -0.6 && Math.abs(x) > 1.3 * Math.abs(y)) mask |= BTN.LEFT;
        if (x > 0.6 && Math.abs(x) > 1.3 * Math.abs(y)) mask |= BTN.RIGHT;
      }
      latch.setPolled(mask, pad);
      if (Array.from(pads).some(Boolean)) {
        latch.axisX = ax;
        latch.axisY = ay;
      }
      // Require >0.35 stick deflection before switching prompts to gamepad (avoids mild stick-drift hijack)
      return mask !== 0 || Math.hypot(ax, ay) > 0.35;
    },
    dispose() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      target.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      target.removeEventListener("contextmenu", onContext);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}
