import { DMG_MAJOR, DMG_MINOR } from "./difficulty";

export type EnemyKind = "waitress";

/** Data-driven enemy definition; behaviour code in logic/room.ts reads these numbers. */
export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  radius: number;
  meleeRange: number;
  telegraph: number;
  swingFrames: number;
  recover: number;
  meleeDmg: number;
  throwMin: number;
  throwMax: number;
  throwWind: number;
  throwCool: number;
  projectile: "tray";
  projDmg: number;
  projSpeed: number;
  score: number;
  dropChance: number;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  waitress: {
    kind: "waitress",
    name: "Waitress",
    hp: 12,
    speed: 3.1,
    radius: 24,
    meleeRange: 84,
    telegraph: 24,
    swingFrames: 8,
    recover: 42,
    meleeDmg: DMG_MINOR,
    throwMin: 240,
    throwMax: 720,
    throwWind: 40,
    throwCool: 210,
    projectile: "tray",
    projDmg: DMG_MINOR,
    projSpeed: 7,
    score: 150,
    dropChance: 0.3,
  },
};

export const PROJECTILE_DMG = {
  tray: DMG_MINOR,
  bottle: DMG_MINOR * 2,
  shaker: DMG_MAJOR,
  glass: DMG_MINOR,
  gold: DMG_MINOR,
} as const;
