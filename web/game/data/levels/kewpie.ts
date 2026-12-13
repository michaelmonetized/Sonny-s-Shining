import type { LevelDef, Obstacle } from "../types";

const pinRack = (x: number, y: number, w = 170, h = 95): Obstacle => ({
  kind: "pinRack",
  shape: "rect",
  x,
  y,
  w,
  h,
});

const fountain = (x: number, y: number): Obstacle => ({
  kind: "fountain",
  shape: "circle",
  x,
  y,
  r: 62,
});

/** Level 8: Kewpie's Kicking Klipper — ten-lane opulent bowling yacht deck with subtle deterministic ship sway. */
export const KEWPIE_LEVEL: LevelDef = {
  id: "kewpie",
  index: 8,
  title: "KEWPIE'S KICKING KLIPPER",
  subtitle: "Ten-Lane Yacht Deck — 4:55 AM",
  enemyPlural: "SHIP CREW",
  clearPrompt: "BELOW DECK! KEWPIE'S WAITING",
  width: 1920,
  depth: 2350,
  wallBase: 610,
  playMinY: 170,
  start: { x: 960, y: 2220 },
  bossTrigger: { x: 660, y: 150, w: 600, h: 150 },
  swayAmp: 0.24,
  obstacles: [
    // Yacht teak railings along port and starboard
    { kind: "railing", shape: "rect", x: 0, y: 0, w: 120, h: 2350 },
    { kind: "railing", shape: "rect", x: 1800, y: 0, w: 120, h: 2350 },
    // Pin racks & champagne fountains down the 10-lane bowling deck
    pinRack(340, 1780),
    pinRack(1410, 1780),
    fountain(960, 1760),
    pinRack(640, 1340),
    pinRack(1110, 1340),
    fountain(360, 1140),
    fountain(1560, 1140),
    pinRack(340, 760),
    pinRack(1410, 760),
    fountain(960, 760),
    pinRack(640, 400),
    pinRack(1110, 400),
  ],
  hazards: [
    // Oiled bowling lanes (slick)
    { kind: "puddle", x: 640, y: 1940, r: 66 },
    { kind: "puddle", x: 1280, y: 1940, r: 66 },
    { kind: "puddle", x: 960, y: 1120, r: 72 },
    { kind: "glass", x: 640, y: 980, r: 42 },
    { kind: "puddle", x: 1280, y: 600, r: 66 },
  ],
  dancers: [],
  pickups: [
    { kind: "hotdog", x: 240, y: 1520 },
    { kind: "pie", x: 1680, y: 1380 },
    { kind: "pie", x: 960, y: 480 },
  ],
  waves: [
    {
      triggerY: 2400,
      spawns: [
        { enemy: "sailor", x: 640, y: 1880 },
        { enemy: "sailor", x: 1280, y: 1880 },
        { enemy: "sailor", x: 960, y: 1580 },
      ],
    },
    {
      triggerY: 1520,
      spawns: [
        { enemy: "sailor", x: 300, y: 1340 },
        { enemy: "sailor", x: 960, y: 1240 },
        { enemy: "sailor", x: 1620, y: 1340 },
      ],
    },
    {
      triggerY: 880,
      spawns: [
        { enemy: "sailor", x: 340, y: 540 },
        { enemy: "sailor", x: 960, y: 560 },
        { enemy: "sailor", x: 1580, y: 540 },
      ],
    },
  ],
  lobber: null,
  bossId: "kewpie",
};
