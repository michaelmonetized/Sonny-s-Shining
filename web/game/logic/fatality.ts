import { BTN } from "../core/input";

/** Generous grace rewind (60 Hz ticks) granted when a fatality step lands, clamped to [0, window]. */
export const STEP_GRACE_FRAMES = 36;
/** Brief visual pop countdown (60 Hz ticks) whenever a fatality step lands. */
export const STEP_POP_FRAMES = 12;
/**
 * Tight roll-buffer (60 Hz ticks, ~100 ms) restricted strictly to the FINAL strike beat
 * (`index === steps.length - 2`): lets a rapid thumb roll where PUNCH/SWING lands a couple of
 * frames before the last directional tap finish cleanly, without ever accepting backwards
 * directional sequences.
 */
export const FINAL_ROLL_BUFFER_FRAMES = 6;

/**
 * Finisher input sequence ("FINISH HIM"). Steps are "F" (toward the boss), "B" (away) or a
 * button mask. Generous: wrong presses are ignored rather than resetting the sequence, rapid
 * double-taps between fixed steps are preserved via `pressEvents`, and simultaneous multi-bit
 * rolls advance distinct steps cleanly.
 */
export interface SeqMatcher {
  steps: ("F" | "B" | number)[];
  index: number;
  frames: number;
  window: number;
  /** Optional countdown ticks for UI step-landed pop feedback. */
  popTicks?: number;
  /** Optional countdown ticks buffering an early final-strike roll at `index === steps.length - 2`. */
  finalBufferTicks?: number;
  /** Optional locked boss side captured when entering the finish phase. */
  bossOnRight?: boolean;
}

export function createMatcher(
  steps: ("F" | "B" | number)[],
  window: number,
  bossOnRight = true,
): SeqMatcher {
  return { steps, index: 0, frames: 0, window, popTicks: 0, finalBufferTicks: 0, bossOnRight };
}

export function resolveStep(step: "F" | "B" | number, bossOnRight: boolean): number {
  if (step === "F") return bossOnRight ? BTN.RIGHT : BTN.LEFT;
  if (step === "B") return bossOnRight ? BTN.LEFT : BTN.RIGHT;
  return step;
}

/**
 * Advance one fixed 60 Hz frame.
 * - Consumes `pressEvents` in chronological order when provided (falling back to `[pressed]`).
 * - Strips each matched bit from the event mask so simultaneous multi-bit presses (e.g. `→ | LIGHT`)
 *   advance both steps while a single `→` press can never double-satisfy consecutive `F, F` steps.
 * - Decrements countdowns at the start of the tick so same-tick roll buffers hold for the full
 *   `FINAL_ROLL_BUFFER_FRAMES` ticks.
 * - Applies `+STEP_GRACE_FRAMES` timer rewind before checking `m.frames >= m.window`.
 */
export function stepMatcher(
  m: SeqMatcher,
  pressed: number,
  bossOnRight: boolean,
  pressEvents?: readonly number[],
): "success" | "timeout" | null {
  m.frames++;
  if ((m.popTicks ?? 0) > 0) m.popTicks = (m.popTicks ?? 0) - 1;
  if ((m.finalBufferTicks ?? 0) > 0) m.finalBufferTicks = (m.finalBufferTicks ?? 0) - 1;

  const events: readonly number[] =
    pressEvents && pressEvents.length > 0 ? pressEvents : pressed ? [pressed] : [];
  const lastIdx = m.steps.length - 1;

  const onStepLanded = () => {
    m.frames = Math.max(0, m.frames - STEP_GRACE_FRAMES);
    m.popTicks = STEP_POP_FRAMES;
  };

  for (let ei = 0; ei < events.length && m.index < m.steps.length; ei++) {
    let rem = events[ei];
    let advanced = false;

    while (m.index < m.steps.length && rem !== 0) {
      const req = resolveStep(m.steps[m.index], bossOnRight);
      if ((rem & req) === 0) break;
      rem &= ~req;
      m.index++;
      advanced = true;
      onStepLanded();

      // If we just landed the final directional step and a rolled final strike is buffered, complete immediately!
      if (m.index === lastIdx && (m.finalBufferTicks ?? 0) > 0) {
        m.finalBufferTicks = 0;
        m.index++;
        onStepLanded();
        break;
      }
    }

    // Strict final-strike roll buffer: ONLY when awaiting the last direction (`index === lastIdx - 1`)
    // and this event did NOT already advance an earlier step!
    if (!advanced && lastIdx >= 1 && m.index === lastIdx - 1 && rem !== 0) {
      const finalReq = resolveStep(m.steps[lastIdx], bossOnRight);
      if ((rem & finalReq) !== 0) {
        m.finalBufferTicks = FINAL_ROLL_BUFFER_FRAMES;
      }
    }
  }

  if (m.index >= m.steps.length) return "success";
  if (m.frames >= m.window) return "timeout";
  return null;
}

export function stepLabel(step: "F" | "B" | number, bossOnRight: boolean): string {
  const b = resolveStep(step, bossOnRight);
  if (b === BTN.RIGHT) return "→";
  if (b === BTN.LEFT) return "←";
  if (b === BTN.LIGHT) return "J";
  if (b === BTN.HEAVY) return "K";
  if (b === BTN.TOWEL) return "L";
  if (b === BTN.SPECIAL) return "E";
  return "?";
}
