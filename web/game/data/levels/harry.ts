import type { LevelDef, Obstacle } from "../types";

const wreck = (x: number, y: number, w = 260, h = 130): Obstacle => ({
  kind: "carWreck",
  shape: "rect",
  x,
  y,
  w,
  h,
});

const tires = (x: number, y: number, r = 52): Obstacle => ({
  kind: "tireStack",
  shape: "circle",
  x,
  y,
  r,
});

/** Level 6: Harry's Holy Haulers — industrial chop-shop airplane hangar with car wrecks, oil slicks & sparking wires. */
export const HARRY_LEVEL: LevelDef = {
  id: "harry",
  index: 6,
  title: "HARRY'S HOLY HAULERS",
  subtitle: "The Chop-Shop Hangar — 3:20 AM",
  enemyPlural: "HYENA MECHANICS",
  clearPrompt: "TO THE WINCH CRANE! HARRY'S WAITING",
  width: 1920,
  depth: 2250,
  wallBase: 600,
  playMinY: 160,
  start: { x: 960, y: 2130 },
  bossTrigger: { x: 640, y: 140, w: 640, h: 150 },
  obstacles: [
    wreck(240, 1680, 280, 130),
    wreck(1400, 1680, 280, 130),
    tires(960, 1740, 54),
    tires(420, 1300, 54),
    wreck(820, 1220, 280, 130),
    tires(1500, 1300, 54),
    wreck(240, 820, 280, 130),
    wreck(1400, 820, 280, 130),
    tires(960, 740, 54),
    wreck(480, 420, 260, 120),
    wreck(1180, 420, 260, 120),
  ],
  hazards: [
    { kind: "oil", x: 740, y: 1900, r: 68 },
    { kind: "wire", x: 1240, y: 1500, r: 46 },
    { kind: "oil", x: 600, y: 1080, r: 68 },
    { kind: "wire", x: 1320, y: 1080, r: 46 },
    { kind: "oil", x: 960, y: 560, r: 62 },
  ],
  dancers: [],
  pickups: [
    { kind: "hotdog", x: 180, y: 1460 },
    { kind: "pie", x: 1740, y: 1080 },
    { kind: "hotdog", x: 960, y: 380 },
  ],
  waves: [
    {
      triggerY: 2300,
      spawns: [
        { enemy: "mechanic", x: 660, y: 1760 },
        { enemy: "mechanic", x: 1260, y: 1760 },
        { enemy: "mechanic", x: 960, y: 1520 },
      ],
    },
    {
      triggerY: 1460,
      spawns: [
        { enemy: "mechanic", x: 260, y: 1120 },
        { enemy: "mechanic", x: 1660, y: 1120 },
        { enemy: "mechanic", x: 960, y: 980 },
      ],
    },
    {
      triggerY: 840,
      spawns: [
        { enemy: "mechanic", x: 320, y: 600 },
        { enemy: "mechanic", x: 960, y: 480 },
        { enemy: "mechanic", x: 1600, y: 600 },
      ],
    },
  ],
  lobber: null,
  bossId: "harry",
};
