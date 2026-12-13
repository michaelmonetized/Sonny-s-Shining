import { DMG_MAJOR, DMG_MINOR } from "./difficulty";
import type { EnemyKind, ProjKind } from "./types";

export interface ThrowParams {
  minRange: number;
  maxRange: number;
  windFrames: number;
  cooldown: number;
  proj: ProjKind;
  speed: number;
}

/** Data-driven enemy definition (all 8 canonical ensemble classes from ensemble-characters.jpeg). */
export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  radius: number;
  height: number;
  meleeRange: number;
  telegraph: number;
  swingFrames: number;
  recover: number;
  meleeDmg: number;
  move: "chase" | "weave" | "pack";
  throw: ThrowParams | null;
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
    height: 190,
    meleeRange: 84,
    telegraph: 24,
    swingFrames: 8,
    recover: 42,
    meleeDmg: DMG_MINOR,
    move: "chase",
    throw: { minRange: 240, maxRange: 720, windFrames: 40, cooldown: 210, proj: "tray", speed: 7 },
    score: 150,
    dropChance: 0.3,
  },
  kitchen: {
    kind: "kitchen",
    name: "Kitchen Rat",
    hp: 11,
    speed: 3.2,
    radius: 22,
    height: 175,
    meleeRange: 76,
    telegraph: 22,
    swingFrames: 8,
    recover: 38,
    meleeDmg: DMG_MINOR,
    move: "chase",
    throw: { minRange: 210, maxRange: 780, windFrames: 36, cooldown: 165, proj: "pan", speed: 7.4 },
    score: 160,
    dropChance: 0.32,
  },
  tenant: {
    kind: "tenant",
    name: "Angry Tenant",
    hp: 14,
    speed: 2.9,
    radius: 24,
    height: 188,
    meleeRange: 82,
    telegraph: 24,
    swingFrames: 9,
    recover: 40,
    meleeDmg: DMG_MINOR,
    move: "chase",
    throw: { minRange: 200, maxRange: 740, windFrames: 38, cooldown: 175, proj: "vase", speed: 7.2 },
    score: 180,
    dropChance: 0.35,
  },
  patron: {
    kind: "patron",
    name: "Club Patron",
    hp: 13,
    speed: 3.6,
    radius: 23,
    height: 196,
    meleeRange: 82,
    telegraph: 22,
    swingFrames: 8,
    recover: 36,
    meleeDmg: DMG_MINOR,
    move: "weave",
    throw: { minRange: 220, maxRange: 740, windFrames: 36, cooldown: 185, proj: "stiletto", speed: 8.0 },
    score: 190,
    dropChance: 0.3,
  },
  bouncer: {
    kind: "bouncer",
    name: "Gorilla Bouncer",
    hp: 26,
    speed: 2.55,
    radius: 32,
    height: 232,
    meleeRange: 98,
    telegraph: 30,
    swingFrames: 10,
    recover: 50,
    meleeDmg: DMG_MINOR * 2,
    move: "chase",
    throw: null,
    score: 300,
    dropChance: 0.55,
  },
  mechanic: {
    kind: "mechanic",
    name: "Hyena Mechanic",
    hp: 16,
    speed: 3.75,
    radius: 24,
    height: 186,
    meleeRange: 86,
    telegraph: 22,
    swingFrames: 8,
    recover: 36,
    meleeDmg: DMG_MINOR,
    move: "pack",
    throw: { minRange: 250, maxRange: 760, windFrames: 36, cooldown: 190, proj: "wrench", speed: 7.8 },
    score: 210,
    dropChance: 0.35,
  },
  docker: {
    kind: "docker",
    name: "Dock Worker",
    hp: 24,
    speed: 2.65,
    radius: 30,
    height: 220,
    meleeRange: 94,
    telegraph: 28,
    swingFrames: 10,
    recover: 48,
    meleeDmg: DMG_MINOR * 2,
    move: "chase",
    throw: { minRange: 260, maxRange: 720, windFrames: 42, cooldown: 230, proj: "lamp", speed: 6.8 },
    score: 260,
    dropChance: 0.45,
  },
  sailor: {
    kind: "sailor",
    name: "Ship Crew",
    hp: 18,
    speed: 3.45,
    radius: 24,
    height: 180,
    meleeRange: 84,
    telegraph: 22,
    swingFrames: 8,
    recover: 36,
    meleeDmg: DMG_MINOR,
    move: "pack",
    throw: { minRange: 220, maxRange: 800, windFrames: 34, cooldown: 170, proj: "pin", speed: 8.2 },
    score: 240,
    dropChance: 0.4,
  },
};

export { DMG_MAJOR, DMG_MINOR };
