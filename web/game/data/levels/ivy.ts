import type { LevelDef, Obstacle } from "../types";

const container = (x: number, y: number, w = 310, h = 140, label = "IMPORTS"): Obstacle => ({
  kind: "container",
  shape: "rect",
  x,
  y,
  w,
  h,
  label,
});

const car = (x: number, y: number, w = 230, h = 115): Obstacle => ({
  kind: "luxuryCar",
  shape: "rect",
  x,
  y,
  w,
  h,
});

/** Level 7: Ivy's Illuminating Imports — dark night wharf container maze illuminated by sparse streetlamps. */
export const IVY_LEVEL: LevelDef = {
  id: "ivy",
  index: 7,
  title: "IVY'S ILLUMINATING IMPORTS",
  subtitle: "Night Wharf & Container Tower — 4:08 AM",
  enemyPlural: "DOCK WORKERS",
  clearPrompt: "TO THE TOWER! IVY'S ABOVE",
  width: 1920,
  depth: 2300,
  wallBase: 610,
  playMinY: 170,
  start: { x: 960, y: 2180 },
  bossTrigger: { x: 640, y: 150, w: 640, h: 150 },
  darkness: true,
  lamps: [
    { x: 960, y: 2060, r: 300 },
    { x: 420, y: 1540, r: 280 },
    { x: 1500, y: 1540, r: 280 },
    { x: 960, y: 1080, r: 300 },
    { x: 460, y: 620, r: 280 },
    { x: 1460, y: 620, r: 280 },
    { x: 960, y: 220, r: 340 },
  ],
  obstacles: [
    container(180, 1740, 320, 140),
    container(1420, 1740, 320, 140),
    car(845, 1660, 230, 115),
    container(520, 1260, 320, 140),
    container(1080, 1260, 320, 140),
    car(200, 960, 230, 115),
    car(1490, 960, 230, 115),
    container(220, 560, 320, 140),
    container(1380, 560, 320, 140),
    car(845, 580, 230, 115),
  ],
  hazards: [
    { kind: "puddle", x: 700, y: 1960, r: 66 },
    { kind: "glass", x: 1220, y: 1500, r: 44 },
    { kind: "puddle", x: 960, y: 1040, r: 68 },
    { kind: "glass", x: 700, y: 800, r: 44 },
  ],
  dancers: [],
  pickups: [
    { kind: "hotdog", x: 260, y: 1480 },
    { kind: "pie", x: 1660, y: 1200 },
    { kind: "hotdog", x: 960, y: 400 },
  ],
  waves: [
    {
      triggerY: 2350,
      spawns: [
        { enemy: "docker", x: 640, y: 1780 },
        { enemy: "docker", x: 1280, y: 1780 },
      ],
    },
    {
      triggerY: 1500,
      spawns: [
        { enemy: "docker", x: 300, y: 1260 },
        { enemy: "docker", x: 960, y: 1060 },
        { enemy: "docker", x: 1620, y: 1260 },
      ],
    },
    {
      triggerY: 860,
      spawns: [
        { enemy: "docker", x: 640, y: 440 },
        { enemy: "docker", x: 1280, y: 440 },
        { enemy: "docker", x: 960, y: 820 },
      ],
    },
  ],
  lobber: { bossId: "ivy", projKind: "lamp", x: 960, y: 40, activeBelowY: 980, interval: 145, flight: 74 },
  bossId: "ivy",
};
