import { BTN } from "../../core/input";
import { DMG_MAJOR, DMG_MINOR } from "../difficulty";

export type PatternId = "juggle" | "slide" | "fan" | "taunt";

/** Data-driven boss definition. Pattern behaviour lives in logic/boss.ts keyed by PatternId. */
export interface BossDef {
  id: string;
  name: string;
  hp: number;
  sequence: PatternId[];
  enrageAt: number;
  beat: number;
  enrageBeat: number;
  volley: number;
  enrageVolley: number;
  telegraph: Record<PatternId, number>;
  tauntFrames: number;
  recover: number;
  bottleFlight: number;
  slideSpeed: number;
  glassSpeed: number;
  /** frames between fan shots: >= jump airtime so a jumped low shot is never followed by a hit */
  fanGap: number;
  /** fan heights in world px above the floor, with the catchable gold one flagged */
  fan: { y: number; gold: boolean }[];
  returnBase: Record<string, number>;
  meleeTaunt: { light: number; heavy: number };
  meleeChip: number;
  contactDmg: number;
  slideDmg: number;
  bottleDmg: number;
  glassDmg: number;
  hurtbox: { w: number; h: number };
  startX: number;
  minX: number;
  maxX: number;
  /** finisher input: "F" = toward boss, "B" = away, else a button mask */
  finisher: ("F" | "B" | number)[];
  finisherWindow: number;
  finisherName: string;
}

export const BERTIE_BOSS: BossDef = {
  id: "bertie",
  name: "BERTIE",
  hp: 240,
  sequence: ["juggle", "slide", "fan", "taunt", "juggle", "fan", "slide", "taunt"],
  enrageAt: 0.5,
  beat: 26,
  enrageBeat: 18,
  volley: 3,
  enrageVolley: 5,
  telegraph: { juggle: 44, slide: 38, fan: 40, taunt: 0 },
  tauntFrames: 120,
  recover: 40,
  bottleFlight: 58,
  slideSpeed: 12,
  glassSpeed: 11,
  fanGap: 42,
  fan: [
    { y: 46, gold: false },
    { y: 130, gold: true },
    { y: 236, gold: false },
  ],
  returnBase: { bottle: 4, gold: 6, glass: 3, shaker: 5 },
  meleeTaunt: { light: 3, heavy: 7 },
  meleeChip: 1,
  contactDmg: DMG_MINOR,
  slideDmg: DMG_MAJOR,
  bottleDmg: DMG_MINOR * 2,
  glassDmg: DMG_MINOR,
  hurtbox: { w: 230, h: 470 },
  startX: 1420,
  minX: 1150,
  maxX: 1700,
  finisher: ["F", "F", BTN.LIGHT],
  finisherWindow: 210,
  finisherName: "LAST CALL",
};
