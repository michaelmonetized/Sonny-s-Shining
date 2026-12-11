export const STEP_MS = 1000 / 60;
export const MAX_STEPS_PER_TICK = 5;

/**
 * Fixed-timestep accumulator. DOM-free: the host passes timestamps in.
 * Returns how many sim steps to run for this tick (capped to avoid the spiral of death).
 */
export class FixedLoop {
  private acc = 0;
  private last: number | null = null;

  reset() {
    this.acc = 0;
    this.last = null;
  }

  tick(nowMs: number): number {
    if (this.last === null) {
      this.last = nowMs;
      return 0;
    }
    let dt = nowMs - this.last;
    this.last = nowMs;
    if (dt < 0) dt = 0;
    if (dt > 250) dt = 250;
    this.acc += dt;
    let steps = Math.floor(this.acc / STEP_MS);
    if (steps > MAX_STEPS_PER_TICK) {
      steps = MAX_STEPS_PER_TICK;
      this.acc = 0;
    } else {
      this.acc -= steps * STEP_MS;
    }
    return steps;
  }
}
