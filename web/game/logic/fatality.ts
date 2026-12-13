import { BTN } from "../core/input";

/**
 * Finisher input sequence ("FINISH HIM"). Steps are "F" (toward the boss), "B" (away) or a
 * button mask. Generous: wrong presses are ignored rather than resetting the sequence.
 */
export interface SeqMatcher {
  steps: ("F" | "B" | number)[];
  index: number;
  frames: number;
  window: number;
}

export function createMatcher(steps: ("F" | "B" | number)[], window: number): SeqMatcher {
  return { steps, index: 0, frames: 0, window };
}

export function resolveStep(step: "F" | "B" | number, bossOnRight: boolean): number {
  if (step === "F") return bossOnRight ? BTN.RIGHT : BTN.LEFT;
  if (step === "B") return bossOnRight ? BTN.LEFT : BTN.RIGHT;
  return step;
}

/** Advance one frame. Returns "success", "timeout" or null (still waiting). */
export function stepMatcher(m: SeqMatcher, pressed: number, bossOnRight: boolean): "success" | "timeout" | null {
  m.frames++;
  if (m.index < m.steps.length && pressed & resolveStep(m.steps[m.index], bossOnRight)) m.index++;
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
