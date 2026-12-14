/**
 * Fixed-60 Hz deterministic visual locomotion & transition controller for Sonny.
 * - Drives smooth side transitions: `sonny_run_start` (idle -> run), `sonny_run_stop` (run -> idle),
 *   and `sonny_turn_side` (left <-> right reversal), each held cleanly for 4 ticks (drawn on twos).
 * - Aligns walk/idle entry to tick 0 (even cel boundary) and enforces an absolute `celAge >= 2`
 *   minimum-duration invariant on all locomotion-to-locomotion cel changes so NO locomotion cel
 *   can ever flash for 1 tick under keyboard or virtual-thumbstick flicking.
 * - Allows urgent combat/reaction actions (hurt, dodge, light, heavy, throw, jump, crouch, land,
 *   towel, hold, ko) to cut through immediately with zero visual lag.
 */
import { evaluateClip } from "./anim";
import { CLIPS } from "./atlasData";
import type { SonnyAction, SonnyView } from "./sonny";
import { selectSonnyClip } from "./sonnySprite";

export type LocoTransitionKind = "start" | "stop" | "turn";

export const TRANSITION_TICKS = 4;
export const MIN_RUN_TICKS_FOR_STOP = 4;
export const MIN_LOCO_CEL_TICKS = 2;

export interface ResolvedSonnyPose {
  clipId: string;
  tick: number;
  frameId: string;
  mirror: boolean;
}

export interface LocomotionVisualState {
  /** Identity ref of active RoomState / BossState / LabyrinthState (resets on checkpoint restart / scene change) */
  playRef: object | null;
  labyrinthRoomIndex: number;
  active: boolean;
  prevMode: "idle" | "walk" | "urgent";
  prevView: SonnyView;
  prevDir: 1 | -1;
  sideRunTicks: number;
  transition: { kind: LocoTransitionKind; tick: number; duration: number; mirror: boolean } | null;
  walkTick: number;
  walkDistAccum: number;
  idleTick: number;
  displayed: ResolvedSonnyPose | null;
  celAge: number;
  displayedUrgent: boolean;
}

export interface LocomotionStepInput {
  playRef: object;
  labyrinthRoomIndex?: number;
  view: SonnyView;
  dir: 1 | -1;
  action: SonnyAction | "jump" | "crouch" | "land" | "ko";
  /** True when sim facing debounce has a pending direction change (holds idle 1 tick on idle->walk) */
  facingPending: boolean;
  /** World px moved this tick (used to advance stride cleanly at <= 1 tick/frame) */
  speedPx: number;
  stridePxPerTick: number;
  sf: number;
  walkT: number;
  animTick: number;
  vy?: number;
  landSquash?: number;
}

export function createLocomotionVisual(): LocomotionVisualState {
  return {
    playRef: null,
    labyrinthRoomIndex: -1,
    active: false,
    prevMode: "idle",
    prevView: "front",
    prevDir: 1,
    sideRunTicks: 0,
    transition: null,
    walkTick: 0,
    walkDistAccum: 0,
    idleTick: 0,
    displayed: null,
    celAge: 0,
    displayedUrgent: false,
  };
}

export function resetLocomotionVisual(loco: LocomotionVisualState): void {
  loco.playRef = null;
  loco.labyrinthRoomIndex = -1;
  loco.active = false;
  loco.prevMode = "idle";
  loco.prevView = "front";
  loco.prevDir = 1;
  loco.sideRunTicks = 0;
  loco.transition = null;
  loco.walkTick = 0;
  loco.walkDistAccum = 0;
  loco.idleTick = 0;
  loco.displayed = null;
  loco.celAge = 0;
  loco.displayedUrgent = false;
}

function resolveClipPose(clipId: string, tick: number, mirror: boolean): ResolvedSonnyPose {
  const clip = CLIPS[clipId];
  const frameId = clip ? evaluateClip(clip, tick).frameId : "";
  const effectiveMirror = clip ? Boolean(clip.allowMirror && mirror) : mirror;
  return { clipId, tick, frameId, mirror: effectiveMirror };
}

function transitionClipId(kind: LocoTransitionKind): string {
  if (kind === "start") return "sonny_run_start";
  if (kind === "stop") return "sonny_run_stop";
  return "sonny_turn_side";
}

function isSamePose(a: ResolvedSonnyPose, b: ResolvedSonnyPose): boolean {
  return a.clipId === b.clipId && a.frameId === b.frameId && a.mirror === b.mirror;
}

/**
 * Step the deterministic 60 Hz locomotion visual state.
 * Call ONLY inside fixed-60 Hz `syncFxFromState` when `!g.paused && hitstop <= 0`.
 */
export function stepLocomotionVisual(
  loco: LocomotionVisualState,
  input: LocomotionStepInput,
): ResolvedSonnyPose {
  const roomIdx = input.labyrinthRoomIndex ?? -1;
  if (loco.playRef !== input.playRef || loco.labyrinthRoomIndex !== roomIdx) {
    resetLocomotionVisual(loco);
    loco.playRef = input.playRef;
    loco.labyrinthRoomIndex = roomIdx;
    loco.prevView = input.view;
    loco.prevDir = input.dir;
  }

  const landSquash = input.landSquash ?? 0;
  const urgent =
    (input.action !== "idle" && input.action !== "walk") ||
    landSquash > 0;

  if (urgent) {
    loco.transition = null;
    const sel = selectSonnyClip({
      view: input.view,
      dir: input.dir,
      action: input.action,
      sf: input.sf,
      walkT: input.walkT,
      animTick: input.animTick,
      vy: input.vy,
      height: 210,
      landSquash,
      stridePxPerTick: input.stridePxPerTick,
    });
    const pose = resolveClipPose(sel.clipId, sel.tick, sel.mirror);
    loco.displayed = pose;
    loco.celAge = 1;
    loco.displayedUrgent = true;
    loco.prevMode = "urgent";
    loco.prevView = input.view;
    loco.prevDir = input.dir;
    loco.sideRunTicks = 0;
    loco.active = true;
    return pose;
  }

  // On idle -> walk while facing debounce is pending, hold visual idle for 1 tick so Sonny
  // never shows a 1-tick wrong-direction walk cel while physics accelerates immediately.
  const effMode: "idle" | "walk" =
    input.action === "walk" && loco.prevMode === "idle" && input.facingPending
      ? "idle"
      : input.action === "walk"
        ? "walk"
        : "idle";

  const prevMode = loco.prevMode;
  const prevView = loco.prevView;
  const prevDir = loco.prevDir;

  // Advance or retire any active side transition
  let justStartedTransition = false;
  if (loco.transition) {
    loco.transition.tick++;
    if (loco.transition.tick >= loco.transition.duration) {
      loco.transition = null;
    } else if (loco.transition.kind === "stop" && effMode === "walk" && loco.transition.tick >= MIN_LOCO_CEL_TICKS) {
      // Player resumed walking mid-stop: exit cleanly after holding >= 2 ticks
      loco.transition = null;
      loco.walkTick = 0;
      loco.walkDistAccum = 0;
    } else if (loco.transition.kind === "start" && effMode === "idle" && loco.transition.tick >= MIN_LOCO_CEL_TICKS) {
      // Player stopped during start-lean: settle cleanly into idle after >= 2 ticks
      loco.transition = null;
      loco.idleTick = 0;
    } else if (input.view !== "side" && loco.transition.tick >= MIN_LOCO_CEL_TICKS) {
      // Turned to front/back view: leave side transition cleanly after >= 2 ticks
      loco.transition = null;
    }
  }

  // Trigger new side-only transitions (never on front/back or immediately out of urgent actions)
  if (!loco.transition && input.view === "side" && prevView === "side") {
    if (prevMode === "idle" && effMode === "walk" && CLIPS.sonny_run_start) {
      loco.transition = { kind: "start", tick: 0, duration: TRANSITION_TICKS, mirror: input.dir < 0 };
      loco.walkTick = 0;
      loco.walkDistAccum = 0;
      justStartedTransition = true;
    } else if (
      prevMode === "walk" &&
      effMode === "walk" &&
      input.dir !== prevDir &&
      CLIPS.sonny_turn_side
    ) {
      // Turn-around pivot locks mirror to new direction for all 4 ticks
      loco.transition = { kind: "turn", tick: 0, duration: TRANSITION_TICKS, mirror: input.dir < 0 };
      loco.walkTick = 0;
      loco.walkDistAccum = 0;
      justStartedTransition = true;
    } else if (
      prevMode === "walk" &&
      effMode === "idle" &&
      loco.sideRunTicks >= MIN_RUN_TICKS_FOR_STOP &&
      CLIPS.sonny_run_stop
    ) {
      // Lock pre-stop direction (prevDir) for braking settle before settling into idle (important in Boss!)
      loco.transition = { kind: "stop", tick: 0, duration: TRANSITION_TICKS, mirror: prevDir < 0 };
      loco.idleTick = 0;
      justStartedTransition = true;
    }
  }

  // Evaluate desired pose
  let desired: ResolvedSonnyPose;
  if (loco.transition) {
    desired = resolveClipPose(
      transitionClipId(loco.transition.kind),
      loco.transition.tick,
      loco.transition.mirror,
    );
  } else if (effMode === "walk") {
    const enteringWalk = prevMode !== "walk" || prevView !== input.view;
    if (enteringWalk) {
      loco.walkTick = 0;
      loco.walkDistAccum = 0;
    } else {
      const pxPerTick = Math.max(1, input.stridePxPerTick);
      const stepDist = Math.min(pxPerTick, Math.max(0, input.speedPx));
      loco.walkDistAccum += stepDist;
      if (loco.walkDistAccum >= pxPerTick - 1e-6) {
        loco.walkDistAccum -= pxPerTick;
        loco.walkTick++;
      }
    }
    const clipId =
      input.view === "front" ? "sonny_walk_front" : input.view === "back" ? "sonny_walk_back" : "sonny_run_side";
    const mirror = input.view === "side" && input.dir < 0;
    desired = resolveClipPose(clipId, loco.walkTick, mirror);
  } else {
    const enteringIdle = prevMode !== "idle" || prevView !== input.view;
    if (enteringIdle) {
      loco.idleTick = 0;
    } else {
      loco.idleTick++;
    }
    const clipId =
      input.view === "front" ? "sonny_idle_front" : input.view === "back" ? "sonny_idle_back" : "sonny_idle_side";
    const mirror = input.view === "side" && input.dir < 0;
    desired = resolveClipPose(clipId, loco.idleTick, mirror);
  }

  // Absolute backstop: never change locomotion cel when current locomotion cel has displayed < 2 ticks
  if (loco.displayed && isSamePose(loco.displayed, desired)) {
    loco.celAge++;
    loco.displayed = { ...loco.displayed, tick: desired.tick };
  } else if (loco.displayed && !loco.displayedUrgent && loco.celAge < MIN_LOCO_CEL_TICKS) {
    // Defer the cel switch by 1 tick so the prior locomotion cel finishes its 2-tick minimum hold
    loco.celAge++;
    if (justStartedTransition && loco.transition) {
      // Keep transition at tick -1 so on the next tick it increments cleanly to tick 0 for full duration
      loco.transition.tick = -1;
    }
  } else {
    loco.displayed = desired;
    loco.celAge = 1;
    loco.displayedUrgent = false;
  }

  // Update history trackers
  if (effMode === "walk" && input.view === "side") {
    if (!loco.transition) loco.sideRunTicks++;
  } else if (!loco.transition) {
    loco.sideRunTicks = 0;
  }
  loco.prevMode = effMode;
  loco.prevView = input.view;
  loco.prevDir = input.dir;
  loco.active = true;
  return loco.displayed;
}
