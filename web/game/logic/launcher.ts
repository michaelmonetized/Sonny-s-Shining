/**
 * Ball Launcher shared state & charge logic (unlocked after clearing Level 4 Tippi).
 * Extracted to decouple boss.ts and room.ts cleanly.
 */
import { emit, type GameEvent } from "../core/events";
import { LAUNCHER } from "../data/difficulty";

export interface LauncherState {
  unlocked: boolean;
  charge: number;
  shots: number;
  cooldown: number;
}

export function createLauncher(unlocked = false): LauncherState {
  return { unlocked, charge: 0, shots: 0, cooldown: 0 };
}

export function canFireLauncher(l?: LauncherState): l is LauncherState {
  return !!l && l.unlocked && l.shots > 0 && l.cooldown === 0;
}

export function addLauncherCharge(ctx: { events: GameEvent[]; launcher?: LauncherState }, delta: number) {
  const l = ctx.launcher;
  if (!l || !l.unlocked || l.shots > 0 || delta <= 0) return;
  const prev = l.charge;
  l.charge = Math.min(LAUNCHER.maxCharge, l.charge + delta);
  if (prev < LAUNCHER.maxCharge && l.charge >= LAUNCHER.maxCharge) {
    l.shots = LAUNCHER.shotsPerCharge;
    l.charge = 0;
    emit(ctx, { t: "launcherReady" });
  }
}
