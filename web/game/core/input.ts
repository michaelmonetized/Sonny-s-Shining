/** Logical buttons. Directions are buttons too (menus, fatality sequences, boss crouch/jump). */
export const BTN = {
  LIGHT: 1,
  HEAVY: 2,
  TOWEL: 4,
  DODGE: 8,
  JUMP: 16,
  PAUSE: 32,
  CONFIRM: 64,
  BACK: 128,
  UP: 256,
  DOWN: 512,
  LEFT: 1024,
  RIGHT: 2048,
  SPECIAL: 4096,
} as const;
export type ButtonName = keyof typeof BTN;

export interface InputFrame {
  /** analog move, -1..1 each axis (keyboard gives -1/0/1, normalised on diagonals by consumers) */
  mx: number;
  my: number;
  held: number;
  pressed: number;
  released: number;
  /** Optional ordered queue of newly pressed button masks since the previous fixed step (never collapses rapid double-taps). */
  pressEvents?: readonly number[];
}

export const EMPTY_INPUT: InputFrame = Object.freeze({ mx: 0, my: 0, held: 0, pressed: 0, released: 0 });

export const has = (mask: number, b: number) => (mask & b) !== 0;

export const MAX_PRESS_EVENTS = 32;

/**
 * Latches device edges between sim steps. Devices call press/release at any time;
 * the sim calls consume() once per fixed step. A tap that starts and ends between two
 * steps is still seen as pressed (and held) for exactly one step; when one rAF tick runs
 * several steps, only the first step sees the edge. Rapid same-button double-taps between
 * steps are preserved in chronological order inside `pressEvents`.
 */
export class InputLatch {
  private down = 0;
  private pressedLatch = 0;
  private releasedLatch = 0;
  private tapped = 0;
  private pressQueue: number[] = [];
  axisX = 0;
  axisY = 0;

  press(b: number) {
    const newly = b & ~this.down;
    if (newly) {
      this.pressedLatch |= newly;
      if (this.pressQueue.length < MAX_PRESS_EVENTS) {
        this.pressQueue.push(newly);
      }
    }
    this.down |= b;
    this.tapped |= b;
  }

  release(b: number) {
    const rel = this.down & b;
    if (rel) this.releasedLatch |= rel;
    this.down &= ~b;
  }

  /** Set the full held mask from a polled device (gamepad); edges are derived. */
  setPolled(mask: number, source: { prev: number }) {
    const pressed = mask & ~source.prev;
    const released = source.prev & ~mask;
    if (pressed) this.press(pressed);
    if (released) this.release(released);
    source.prev = mask;
  }

  releaseAll() {
    this.down = 0;
    this.pressedLatch = 0;
    this.releasedLatch = 0;
    this.tapped = 0;
    this.pressQueue = [];
    this.axisX = 0;
    this.axisY = 0;
  }

  consume(): InputFrame {
    const held = this.down | this.tapped;
    const analogActive = Math.hypot(this.axisX, this.axisY) > 0.01;
    let mx = analogActive ? this.axisX : 0;
    let my = analogActive ? this.axisY : 0;
    if (!analogActive) {
      if (this.down & BTN.LEFT) mx = -1;
      if (this.down & BTN.RIGHT) mx = this.down & BTN.LEFT ? 0 : 1;
      if (this.down & BTN.UP) my = -1;
      if (this.down & BTN.DOWN) my = this.down & BTN.UP ? 0 : 1;
    }
    const evs = this.pressQueue;
    this.pressQueue = [];
    const frame: InputFrame =
      evs.length > 0
        ? {
            mx,
            my,
            held,
            pressed: this.pressedLatch,
            released: this.releasedLatch,
            pressEvents: evs,
          }
        : {
            mx,
            my,
            held,
            pressed: this.pressedLatch,
            released: this.releasedLatch,
          };
    this.pressedLatch = 0;
    this.releasedLatch = 0;
    this.tapped = 0;
    return frame;
  }
}
