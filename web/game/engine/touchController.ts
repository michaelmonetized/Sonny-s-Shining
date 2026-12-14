/**
 * DOM-free touch controller managing the virtual stick and multi-touch action buttons
 * (including PAUSE). Ensures lifting the thumbstick never drops held action buttons,
 * shared bits (e.g. stick BTN.DOWN + Chase BRAKE BTN.DOWN) never clobber each other,
 * and secondary pointers cannot hijack an active stick.
 */
import { BTN } from "../core/input";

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
] as const;

export interface TouchSink {
  press(b: number): void;
  release(b: number): void;
  setAxis(x: number, y: number): void;
}

interface ActiveStick {
  pointerId: number;
  cx: number;
  cy: number;
  radius: number;
}

export interface StickOffset {
  nx: number;
  ny: number;
  ax: number;
  ay: number;
}

/** Stateless spatial radial deadzone hysteresis (zero variable-rate EMA!). */
export const STICK_DEADZONE_ENTER = 0.22;
export const STICK_DEADZONE_EXIT = 0.14;
export const STICK_ACTIVE_MIN_OUT = 0.24;

export class TouchController {
  private stick: ActiveStick | null = null;
  private stickActiveZone = false;
  private stickDirs = 0;
  private buttons = new Map<number, { id: string; bits: number }>();
  private combinedMask = 0;
  private pressedButtonIds = new Set<string>();

  constructor(private readonly getSink: () => TouchSink | null) {}

  private syncButtons() {
    let next = this.stickDirs;
    this.pressedButtonIds.clear();
    for (const entry of this.buttons.values()) {
      next |= entry.bits;
      this.pressedButtonIds.add(entry.id);
    }
    const added = next & ~this.combinedMask;
    const removed = this.combinedMask & ~next;
    this.combinedMask = next;
    const sink = this.getSink();
    if (added) sink?.press(added);
    if (removed) sink?.release(removed);
  }

  private evaluateStick(clientX: number, clientY: number): StickOffset {
    const s = this.stick;
    if (!s) return { nx: 0, ny: 0, ax: 0, ay: 0 };
    const dx = clientX - s.cx;
    const dy = clientY - s.cy;
    const mag = Math.hypot(dx, dy);
    const r = Math.min(mag, s.radius);
    const nx = mag > 0.001 ? (dx / mag) * r : 0;
    const ny = mag > 0.001 ? (dy / mag) * r : 0;
    const rawAx = s.radius > 0 ? nx / s.radius : 0;
    const rawAy = s.radius > 0 ? ny / s.radius : 0;
    const normMag = Math.hypot(rawAx, rawAy);
    if (!this.stickActiveZone && normMag >= STICK_DEADZONE_ENTER) {
      this.stickActiveZone = true;
    } else if (this.stickActiveZone && normMag < STICK_DEADZONE_EXIT) {
      this.stickActiveZone = false;
    }
    let ax = 0;
    let ay = 0;
    if (this.stickActiveZone && normMag > 0.001) {
      const clamped = Math.max(STICK_DEADZONE_EXIT, Math.min(1, normMag));
      const scaled = Math.min(
        1,
        STICK_ACTIVE_MIN_OUT + ((clamped - STICK_DEADZONE_EXIT) / (1 - STICK_DEADZONE_EXIT)) * (1 - STICK_ACTIVE_MIN_OUT),
      );
      ax = (rawAx / normMag) * scaled;
      ay = (rawAy / normMag) * scaled;
    }
    this.getSink()?.setAxis(ax, ay);
    let dirs = this.stickDirs;
    for (const d of DIRS) {
      const held = (dirs & d.b) !== 0;
      if (!held && d.on(ax, ay)) dirs |= d.b;
      else if (held && d.off(ax, ay)) dirs &= ~d.b;
    }
    this.stickDirs = dirs;
    this.syncButtons();
    return { nx, ny, ax, ay };
  }

  /**
   * Anchor stick at the control container's center so tapping directional chevrons
   * works cleanly on menus AND dragging works smoothly in combat.
   */
  stickDown(pointerId: number, clientX: number, clientY: number, centerX: number, centerY: number, radius: number): StickOffset | null {
    // Ignore secondary fingers while the stick is already held
    if (this.stick !== null) return null;
    this.stick = { pointerId, cx: centerX, cy: centerY, radius: Math.max(32, radius) };
    this.stickActiveZone = false;
    // Notify host with press(0) so tapping the stick also dismisses the start gate
    this.getSink()?.press(0);
    return this.evaluateStick(clientX, clientY);
  }

  stickMove(pointerId: number, clientX: number, clientY: number): StickOffset | null {
    if (!this.stick || this.stick.pointerId !== pointerId) return null;
    return this.evaluateStick(clientX, clientY);
  }

  /** Release ONLY the stick (never touches held action buttons!). */
  stickUp(pointerId: number): boolean {
    if (!this.stick || this.stick.pointerId !== pointerId) return false;
    this.stick = null;
    this.stickActiveZone = false;
    this.stickDirs = 0;
    this.getSink()?.setAxis(0, 0);
    this.syncButtons();
    return true;
  }

  buttonDown(pointerId: number, id: string, bits: number): boolean {
    const prev = this.buttons.get(pointerId);
    if (prev && prev.id === id && prev.bits === bits) return false;
    this.buttons.set(pointerId, { id, bits });
    this.syncButtons();
    return true;
  }

  buttonUp(pointerId: number): boolean {
    if (!this.buttons.delete(pointerId)) return false;
    this.syncButtons();
    return true;
  }

  releaseAll() {
    this.stick = null;
    this.stickActiveZone = false;
    this.stickDirs = 0;
    this.buttons.clear();
    this.pressedButtonIds.clear();
    const sink = this.getSink();
    sink?.setAxis(0, 0);
    if (this.combinedMask !== 0) {
      const toRelease = this.combinedMask;
      this.combinedMask = 0;
      sink?.release(toRelease);
    }
  }

  isStickActive(): boolean {
    return this.stick !== null;
  }

  getPressedIds(): ReadonlySet<string> {
    return this.pressedButtonIds;
  }
}
