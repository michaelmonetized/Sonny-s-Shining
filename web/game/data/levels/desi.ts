import type { LevelDef, Obstacle } from "../types";

const openSky = (x: number, y: number, w: number, h: number): Obstacle => ({
  kind: "void",
  shape: "rect",
  x,
  y,
  w,
  h,
});

const rail = (x: number, y: number, w: number, h: number): Obstacle => ({
  kind: "railing",
  shape: "rect",
  x,
  y,
  w,
  h,
});

/**
 * Level 3: Desi's Darling Dwellings — straight-on zigzag iron fire escape ascending toward Desi at the roof.
 * Void bands render as open night sky / brick brownstone facade with warm lit windows behind iron landings.
 */
export const DESI_LEVEL: LevelDef = {
  id: "desi",
  index: 2,
  title: "DESI'S DARLING DWELLINGS",
  subtitle: "The Fire Escape — 12:41 AM",
  enemyPlural: "TENANTS",
  clearPrompt: "CLIMB TO THE ROOF! DESI'S CROWING",
  width: 1920,
  depth: 2200,
  wallBase: 580,
  playMinY: 150,
  start: { x: 420, y: 2040 },
  bossTrigger: { x: 640, y: 130, w: 640, h: 150 },
  obstacles: [
    // Left and right open-sky shafts framing the building face
    openSky(0, 0, 120, 2200),
    openSky(1800, 0, 120, 2200),
    // Switchback 1 -> 2 (stair ramp open on RIGHT: x = 1480..1800)
    openSky(120, 1580, 1360, 180),
    rail(620, 1860, 160, 56),
    rail(1120, 1860, 160, 56),
    // Switchback 2 -> 3 (stair ramp open on LEFT: x = 120..440)
    openSky(440, 1020, 1360, 180),
    rail(760, 1320, 160, 56),
    rail(1280, 1320, 160, 56),
    // Switchback 3 -> Roof (stair ramp open on RIGHT: x = 1480..1800)
    openSky(120, 480, 1360, 170),
    rail(640, 770, 160, 56),
    rail(1140, 770, 160, 56),
  ],
  hazards: [
    { kind: "glass", x: 920, y: 1960, r: 44 },
    { kind: "puddle", x: 1020, y: 1400, r: 58 },
    { kind: "glass", x: 880, y: 840, r: 44 },
  ],
  dancers: [],
  pickups: [
    { kind: "hotdog", x: 1640, y: 1960 },
    { kind: "pie", x: 280, y: 1380 },
    { kind: "hotdog", x: 1640, y: 820 },
  ],
  waves: [
    {
      triggerY: 2250,
      spawns: [
        { enemy: "tenant", x: 960, y: 1860 },
        { enemy: "tenant", x: 1420, y: 1980 },
        { enemy: "tenant", x: 1640, y: 1780 },
      ],
    },
    {
      triggerY: 1560,
      spawns: [
        { enemy: "tenant", x: 1320, y: 1440 },
        { enemy: "tenant", x: 640, y: 1420 },
        { enemy: "tenant", x: 280, y: 1260 },
      ],
    },
    {
      triggerY: 1000,
      spawns: [
        { enemy: "tenant", x: 540, y: 860 },
        { enemy: "tenant", x: 1360, y: 860 },
        { enemy: "tenant", x: 960, y: 340 },
      ],
    },
  ],
  lobber: { bossId: "desi", projKind: "vase", x: 960, y: 40, activeBelowY: 1040, interval: 145, flight: 72 },
  bossId: "desi",
};
