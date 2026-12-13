import type { LevelDef, Obstacle } from "../types";

const cage = (x: number, y: number, w = 180, h = 150): Obstacle => ({
  kind: "cage",
  shape: "rect",
  x,
  y,
  w,
  h,
});

const pole = (x: number, y: number): Obstacle => ({
  kind: "pole",
  shape: "circle",
  x,
  y,
  r: 36,
});

/** Level 4: Tippi's Tantalizing Tango — crimson cabaret studio with suspended cages, poles & velvet lounges. */
export const TIPPI_LEVEL: LevelDef = {
  id: "tippi",
  index: 3,
  title: "TIPPI'S TANTALIZING TANGO",
  subtitle: "Fourth Floor Studio — 1:18 AM",
  enemyPlural: "CLUB PATRONS",
  clearPrompt: "TO THE ELEVATOR! TIPPI BLOCKS THE WAY",
  width: 1920,
  depth: 2150,
  wallBase: 600,
  playMinY: 160,
  start: { x: 960, y: 2040 },
  bossTrigger: { x: 680, y: 140, w: 560, h: 150 },
  obstacles: [
    // Velvet lounges along side walls
    { kind: "booth", shape: "rect", x: 0, y: 380, w: 155, h: 240 },
    { kind: "booth", shape: "rect", x: 0, y: 1040, w: 155, h: 240 },
    { kind: "booth", shape: "rect", x: 0, y: 1660, w: 155, h: 240 },
    { kind: "booth", shape: "rect", x: 1765, y: 380, w: 155, h: 240 },
    { kind: "booth", shape: "rect", x: 1765, y: 1040, w: 155, h: 240 },
    { kind: "booth", shape: "rect", x: 1765, y: 1660, w: 155, h: 240 },
    // Suspended cages & chrome dance poles
    cage(420, 1520, 190, 150),
    cage(1310, 1520, 190, 150),
    pole(960, 1600),
    pole(660, 1180),
    pole(1260, 1180),
    cage(860, 960, 200, 150),
    pole(440, 740),
    pole(1480, 740),
    cage(420, 420, 190, 150),
    cage(1310, 420, 190, 150),
  ],
  hazards: [
    // Shattered glass where Sonny crashed through the fourth-story window
    { kind: "glass", x: 740, y: 1900, r: 46 },
    { kind: "glass", x: 1180, y: 1900, r: 46 },
    { kind: "glass", x: 540, y: 980, r: 44 },
    { kind: "glass", x: 1380, y: 980, r: 44 },
  ],
  dancers: [],
  pickups: [
    { kind: "hotdog", x: 300, y: 1360 },
    { kind: "pie", x: 1600, y: 1040 },
    { kind: "hotdog", x: 960, y: 600 },
  ],
  waves: [
    {
      triggerY: 2200,
      spawns: [
        { enemy: "patron", x: 760, y: 1660 },
        { enemy: "patron", x: 1160, y: 1660 },
        { enemy: "patron", x: 960, y: 1400 },
      ],
    },
    {
      triggerY: 1420,
      spawns: [
        { enemy: "patron", x: 320, y: 1140 },
        { enemy: "patron", x: 1600, y: 1140 },
        { enemy: "patron", x: 960, y: 820 },
      ],
    },
    {
      triggerY: 820,
      spawns: [
        { enemy: "patron", x: 320, y: 580 },
        { enemy: "patron", x: 960, y: 460 },
        { enemy: "patron", x: 1600, y: 580 },
      ],
    },
  ],
  lobber: null,
  bossId: "tippi",
};
