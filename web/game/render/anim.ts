/**
 * Deterministic 60 Hz frame-by-frame animation engine (drawn on twos by default).
 * Pure integer tick math: zero wall-clock time, zero randomness, sim-test safe.
 */

export interface FrameRect {
  /** Source rect inside atlas image (px) */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Target logical-normalized reference height used for uniform scaling (px in atlas space) */
  refH: number;
  /** Anchor point in trimmed frame coords (pivotX = horizontal center, pivotY = shoe soles / ground baseline) */
  pivotX: number;
  pivotY: number;
}

export interface ClipDef {
  readonly id: string;
  readonly atlas: string;
  readonly frames: readonly string[];
  /** Native 60 Hz ticks per drawn cel (default 2 = drawn on twos; or array matching frames.length) */
  readonly hold: number | readonly number[];
  readonly loop: boolean;
  /** False for text-bearing sprites (e.g. front Sonny "Sonny" pocket script, title cards, HUD) */
  readonly allowMirror: boolean;
  /** Exact 0-indexed tick -> named event ("hit" | "muzzle" | "dust" | "footstep" | etc.) */
  readonly events?: Readonly<Record<number, string>>;
}

export interface ClipSample {
  frameId: string;
  frameIndex: number;
  tickInClip: number;
  totalTicks: number;
  done: boolean;
  event: string | null;
}

export interface AnimState {
  clipId: string;
  tick: number;
  done: boolean;
}

/** Total native 60 Hz ticks in one cycle of `clip`. */
export function clipDuration(clip: ClipDef): number {
  if (clip.frames.length === 0) return 1;
  if (typeof clip.hold === "number") {
    return Math.max(1, Math.floor(clip.hold)) * clip.frames.length;
  }
  let sum = 0;
  for (let i = 0; i < clip.frames.length; i++) {
    sum += Math.max(1, Math.floor(clip.hold[i] ?? 2));
  }
  return Math.max(1, sum);
}

/** Pure deterministic evaluation of a clip at native 60 Hz integer `tick`. */
export function evaluateClip(clip: ClipDef, rawTick: number): ClipSample {
  const totalTicks = clipDuration(clip);
  const safeRaw = Math.max(0, Math.floor(rawTick));
  const done = !clip.loop && safeRaw >= totalTicks;
  const tickInClip = clip.loop ? safeRaw % totalTicks : Math.min(safeRaw, totalTicks - 1);

  let frameIndex = 0;
  if (typeof clip.hold === "number") {
    const h = Math.max(1, Math.floor(clip.hold));
    frameIndex = Math.min(clip.frames.length - 1, Math.floor(tickInClip / h));
  } else {
    let acc = 0;
    for (let i = 0; i < clip.frames.length; i++) {
      acc += Math.max(1, Math.floor(clip.hold[i] ?? 2));
      if (tickInClip < acc) {
        frameIndex = i;
        break;
      }
      frameIndex = i;
    }
  }

  const frameId = clip.frames[frameIndex] ?? clip.frames[0] ?? "";
  const event = clip.events && Object.prototype.hasOwnProperty.call(clip.events, tickInClip)
    ? clip.events[tickInClip] ?? null
    : null;

  return { frameId, frameIndex, tickInClip, totalTicks, done, event };
}

/** Create a deterministic stateful animation instance. */
export function createAnim(clipId: string, startTick = 0): AnimState {
  return { clipId, tick: Math.max(0, Math.floor(startTick)), done: false };
}

/** Switch clip (resets tick to 0 unless same clip and !restart). */
export function playClip(state: AnimState, clipId: string, restart = false): void {
  if (state.clipId !== clipId || restart) {
    state.clipId = clipId;
    state.tick = 0;
    state.done = false;
  }
}

/**
 * Advance stateful animation by `dtTicks` native 60 Hz frames.
 * Returns every named event triggered on the stepped ticks in deterministic order.
 */
export function stepAnim(state: AnimState, clip: ClipDef, dtTicks = 1): string[] {
  const fired: string[] = [];
  const steps = Math.max(0, Math.floor(dtTicks));
  const total = clipDuration(clip);
  for (let i = 0; i < steps; i++) {
    if (!clip.loop && state.tick >= total) {
      state.done = true;
      break;
    }
    const sample = evaluateClip(clip, state.tick);
    if (sample.event) fired.push(sample.event);
    state.tick++;
    if (!clip.loop && state.tick >= total) {
      state.done = true;
    }
  }
  return fired;
}
