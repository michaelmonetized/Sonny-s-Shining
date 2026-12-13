/** Keyboard, mouse, gamepad -> InputLatch with unified multi-source alias tracking. */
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

/**
 * DOM-free unified source tracker combining keyboard aliases, mouse buttons, and polled gamepad
 * into a single held bitmask. Releasing one alias (e.g. ArrowUp while KeyW is held, or releasing
 * a gamepad button while its keyboard alias is held) never drops the shared logical button.
 * On releaseAll(), physically held gamepad bits are suppressed until physically released so
 * pausing/scene transitions never emit phantom press edges on the next poll.
 */
export class DeviceSourceTracker {
  private sources = new Map<string, number>();
  private padMask = 0;
  private padSuppressed = 0;
  private combined = 0;

  constructor(readonly latch: InputLatch) {}

  private sync() {
    let next = this.padMask & ~this.padSuppressed;
    for (const bits of this.sources.values()) next |= bits;
    const added = next & ~this.combined;
    const removed = this.combined & ~next;
    this.combined = next;
    if (added) this.latch.press(added);
    if (removed) this.latch.release(removed);
  }

  sourceDown(sourceId: string, bits: number) {
    if (bits === 0) return;
    if (this.sources.get(sourceId) === bits) return;
    this.sources.set(sourceId, bits);
    this.sync();
  }

  sourceUp(sourceId: string) {
    if (!this.sources.delete(sourceId)) return;
    this.sync();
  }

  setGamepadMask(mask: number) {
    // Once a suppressed gamepad button is physically released, clear its suppression bit
    this.padSuppressed &= mask;
    this.padMask = mask;
    this.sync();
  }

  releaseAll() {
    this.sources.clear();
    // Suppress currently-held gamepad bits until physically released
    this.padSuppressed |= this.padMask;
    this.combined = 0;
    this.latch.releaseAll();
  }
}

export interface Devices {
  latch: InputLatch;
  /** returns true when a gamepad produced deliberate input this frame (above drift threshold) */
  pollGamepads(): boolean;
  /** clear all keyboard/mouse active sources, suppress held gamepad bits, and flush the latch */
  releaseAll(): void;
  dispose(): void;
}

export function attachDevices(target: HTMLElement): Devices {
  const latch = new InputLatch();
  const tracker = new DeviceSourceTracker(latch);

  const onKeyDown = (e: KeyboardEvent) => {
    const b = KEYS[e.code];
    if (b === undefined) return;
    if (PREVENT.has(e.code)) e.preventDefault();
    if (!e.repeat) tracker.sourceDown(`key:${e.code}`, b);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const b = KEYS[e.code];
    if (b !== undefined) tracker.sourceUp(`key:${e.code}`);
  };
  const onMouseDown = (e: MouseEvent) => {
    if (e.button === 0) tracker.sourceDown("mouse:0", BTN.LIGHT);
    if (e.button === 2) tracker.sourceDown("mouse:2", BTN.HEAVY);
  };
  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) tracker.sourceUp("mouse:0");
    if (e.button === 2) tracker.sourceUp("mouse:2");
  };
  const onContext = (e: Event) => e.preventDefault();
  const onBlur = () => tracker.releaseAll();
  const onVis = () => {
    if (document.hidden) tracker.releaseAll();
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
    releaseAll() {
      tracker.releaseAll();
    },
    pollGamepads() {
      const pads = navigator.getGamepads?.() ?? [];
      let mask = 0;
      let ax = 0;
      let ay = 0;
      let hasPad = false;
      for (const gp of pads) {
        if (!gp) continue;
        hasPad = true;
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
      tracker.setGamepadMask(mask);
      if (hasPad) {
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
