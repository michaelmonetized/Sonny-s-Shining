import { TOWEL } from "../data/difficulty";

/**
 * The towel: Sonny's catch-and-return mechanic (GDD §4.1).
 *
 * idle --press--> open (counts frames since press)
 * open --projectile arrives--> holding (quality from frames since press)
 * open --held past good window--> late (cooldown, no hold-forever cheese)
 * holding --release--> throw (consumer spawns the returned projectile)
 */
export type TowelPhase = "idle" | "open" | "late" | "holding";
export type CatchQuality = "perfect" | "good";

export interface TowelState {
  phase: TowelPhase;
  frames: number;
  cooldown: number;
  heldKind: string | null;
  heldQuality: CatchQuality | null;
  heldDamage: number;
}

export function createTowel(): TowelState {
  return { phase: "idle", frames: 0, cooldown: 0, heldKind: null, heldQuality: null, heldDamage: 0 };
}

export function qualityFor(framesSincePress: number): CatchQuality | null {
  if (framesSincePress <= TOWEL.perfect) return "perfect";
  if (framesSincePress <= TOWEL.good) return "good";
  return null;
}

/** Advance one frame. Returns "throw" on the frame a held item should be thrown. */
export function stepTowel(t: TowelState, held: boolean, pressed: boolean): "throw" | null {
  if (t.cooldown > 0) t.cooldown--;
  switch (t.phase) {
    case "idle":
      if (pressed && t.cooldown === 0) {
        t.phase = "open";
        t.frames = 0;
      }
      return null;
    case "open":
      t.frames++;
      if (!held && t.frames > 1) {
        t.phase = "idle";
        return null;
      }
      if (t.frames > TOWEL.good) {
        t.phase = "late";
        t.cooldown = TOWEL.lateCooldown;
      }
      return null;
    case "late":
      if (t.cooldown === 0 && !held) t.phase = "idle";
      return null;
    case "holding":
      if (!held) {
        t.phase = "idle";
        t.cooldown = 6;
        return "throw";
      }
      return null;
  }
}

/** Is the towel currently able to catch? */
export const canCatch = (t: TowelState) => t.phase === "open";

/**
 * Try to catch a projectile that is inside the catch radius. `late` = the towel opened only
 * after the projectile arrived (reaction after contact): capped at "good", never "perfect".
 */
export function tryCatch(t: TowelState, kind: string, dmg: number, late = false): CatchQuality | null {
  if (t.phase !== "open") return null;
  let q = qualityFor(t.frames);
  if (q && late) q = "good";
  if (!q) return null;
  t.phase = "holding";
  t.heldKind = kind;
  t.heldQuality = q;
  t.heldDamage = dmg;
  return q;
}

/**
 * Shared catch resolution for room and boss projectiles: resets `proj.inside` whenever a
 * projectile exits the catch radius (so oscillating/curving projectiles never inherit stale
 * late flags), and caps late-press reactions (`proj.inside > 0`) at `"good"`.
 */
export function resolveCatch(
  t: TowelState,
  proj: { kind: string; dmg: number; catchable: boolean; inside?: number },
  inRadius: boolean,
): CatchQuality | null {
  if (!proj.catchable || !inRadius) {
    proj.inside = 0;
    return null;
  }
  if (t.phase === "open") {
    return tryCatch(t, proj.kind, proj.dmg, (proj.inside ?? 0) > 0);
  }
  proj.inside = (proj.inside ?? 0) + 1;
  return null;
}

export function clearHeld(t: TowelState) {
  t.heldKind = null;
  t.heldQuality = null;
  t.heldDamage = 0;
}
