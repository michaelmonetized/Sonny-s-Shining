import { DMG_MAJOR, DMG_MINOR, LAUNCHER } from "./difficulty";
import type { ProjKind } from "./types";

/** Single source of truth for projectile damage, hitbox radius, catchability and boss return base damage. */
export interface ProjectileSpec {
  dmg: number;
  r: number;
  catchable: boolean;
  returnBase: number;
  shatters: boolean;
}

export const PROJECTILES: Record<ProjKind, ProjectileSpec> = {
  tray: { dmg: DMG_MINOR, r: 20, catchable: true, returnBase: 4, shatters: false },
  bottle: { dmg: DMG_MINOR * 2, r: 22, catchable: true, returnBase: 4, shatters: true },
  shaker: { dmg: DMG_MAJOR, r: 26, catchable: false, returnBase: 5, shatters: false },
  glass: { dmg: DMG_MINOR, r: 18, catchable: false, returnBase: 3, shatters: true },
  gold: { dmg: DMG_MINOR, r: 20, catchable: true, returnBase: 6, shatters: true },
  pan: { dmg: DMG_MINOR * 2, r: 22, catchable: true, returnBase: 5, shatters: false },
  foam: { dmg: DMG_MINOR, r: 18, catchable: false, returnBase: 4, shatters: false },
  vase: { dmg: DMG_MINOR * 2, r: 22, catchable: true, returnBase: 5, shatters: true },
  note: { dmg: DMG_MINOR, r: 20, catchable: true, returnBase: 6, shatters: false },
  stiletto: { dmg: DMG_MINOR, r: 16, catchable: false, returnBase: 4, shatters: false },
  record: { dmg: DMG_MINOR * 2, r: 22, catchable: true, returnBase: 5, shatters: true },
  bass: { dmg: DMG_MAJOR, r: 24, catchable: false, returnBase: 5, shatters: false },
  wrench: { dmg: DMG_MINOR * 2, r: 20, catchable: true, returnBase: 5, shatters: false },
  muffler: { dmg: DMG_MINOR * 2, r: 26, catchable: true, returnBase: 6, shatters: false },
  lamp: { dmg: DMG_MINOR * 2, r: 22, catchable: true, returnBase: 6, shatters: true },
  pearl: { dmg: DMG_MINOR, r: 16, catchable: false, returnBase: 4, shatters: false },
  pin: { dmg: DMG_MINOR * 2, r: 20, catchable: true, returnBase: 6, shatters: false },
  smoke: { dmg: DMG_MINOR, r: 18, catchable: false, returnBase: 4, shatters: false },
  bowling: { dmg: LAUNCHER.roomDamage, r: 26, catchable: false, returnBase: 8, shatters: false },
};
