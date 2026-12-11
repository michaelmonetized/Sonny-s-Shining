import { HP_PER_SEGMENT, HP_SEGMENTS } from "../data/difficulty";

/** Integer health: HP_PER_SEGMENT units per segment, no floats. */
export interface Health {
  hp: number;
  max: number;
}

export function createHealth(segments = HP_SEGMENTS, per = HP_PER_SEGMENT): Health {
  return { hp: segments * per, max: segments * per };
}

export function damage(h: Health, amount: number): number {
  const dealt = Math.min(h.hp, Math.max(0, Math.round(amount)));
  h.hp -= dealt;
  return dealt;
}

export function heal(h: Health, amount: number): number {
  const healed = Math.min(h.max - h.hp, Math.max(0, Math.round(amount)));
  h.hp += healed;
  return healed;
}

export const isDead = (h: Health) => h.hp <= 0;

/** Fill level of segment i (0..1) for the HUD. */
export function segmentFill(h: Health, i: number, per = HP_PER_SEGMENT): number {
  const v = (h.hp - i * per) / per;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
