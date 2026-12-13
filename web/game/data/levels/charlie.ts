import type { LevelDef, Obstacle } from "../types";

const dumpster = (x: number, y: number, w = 220, h = 130): Obstacle => ({
  kind: "dumpster",
  shape: "rect",
  x,
  y,
  w,
  h,
});

const boxes = (x: number, y: number, r = 54): Obstacle => ({
  kind: "boxStack",
  shape: "circle",
  x,
  y,
  r,
});

/** Level 2: Charlie's Cracking Cantina — narrow moonlit alley choked with dumpsters, crates & steam vents. */
export const CHARLIE_LEVEL: LevelDef = {
  id: "charlie",
  index: 1,
  title: "CHARLIE'S CRACKING CANTINA",
  subtitle: "The Back Alley — 12:12 AM",
  enemyPlural: "KITCHEN RATS",
  clearPrompt: "TO THE COMPACTOR! CHARLIE'S SNAPPING",
  width: 1920,
  depth: 2200,
  wallBase: 600,
  playMinY: 160,
  start: { x: 960, y: 2080 },
  bossTrigger: { x: 640, y: 140, w: 640, h: 150 },
  obstacles: [
    // Brick alley flanks
    dumpster(0, 260, 170, 240),
    dumpster(0, 820, 170, 240),
    dumpster(0, 1420, 170, 240),
    dumpster(1750, 320, 170, 240),
    dumpster(1750, 960, 170, 240),
    dumpster(1750, 1520, 170, 240),
    // Mid-alley dumpster & crate maze with wide 220+ px corridors
    dumpster(380, 1660, 240, 130),
    dumpster(1260, 1620, 240, 130),
    boxes(960, 1460, 56),
    dumpster(560, 1140, 260, 130),
    boxes(1220, 1160, 56),
    boxes(350, 860, 56),
    dumpster(1060, 740, 250, 130),
    dumpster(430, 440, 240, 130),
    boxes(1360, 460, 54),
  ],
  hazards: [
    { kind: "puddle", x: 960, y: 1840, r: 66 },
    { kind: "steam", x: 320, y: 1320, r: 58, period: 180, phase: 0 },
    { kind: "steam", x: 1520, y: 980, r: 58, period: 180, phase: 90 },
    { kind: "puddle", x: 820, y: 660, r: 64 },
    { kind: "steam", x: 1120, y: 400, r: 54, period: 160, phase: 45 },
  ],
  dancers: [],
  pickups: [
    { kind: "hotdog", x: 290, y: 1520 },
    { kind: "pie", x: 1560, y: 1280 },
    { kind: "hotdog", x: 960, y: 480 },
  ],
  waves: [
    {
      triggerY: 2250,
      spawns: [
        { enemy: "kitchen", x: 760, y: 1640 },
        { enemy: "kitchen", x: 1140, y: 1560 },
        { enemy: "kitchen", x: 960, y: 1880 },
      ],
    },
    {
      triggerY: 1440,
      spawns: [
        { enemy: "kitchen", x: 340, y: 1080 },
        { enemy: "kitchen", x: 980, y: 1020 },
        { enemy: "kitchen", x: 1560, y: 1160 },
      ],
    },
    {
      triggerY: 820,
      spawns: [
        { enemy: "kitchen", x: 340, y: 620 },
        { enemy: "kitchen", x: 880, y: 460 },
        { enemy: "kitchen", x: 1540, y: 600 },
      ],
    },
  ],
  lobber: null,
  bossId: "charlie",
};
