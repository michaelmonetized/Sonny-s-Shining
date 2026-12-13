import type { LevelDef, Obstacle } from "../types";

const pillar = (x: number, y: number): Obstacle => ({
  kind: "pillar",
  shape: "circle",
  x,
  y,
  r: 52,
});

const rope = (x: number, y: number, w: number): Obstacle => ({
  kind: "velvetRope",
  shape: "rect",
  x,
  y,
  w,
  h: 36,
});

const table = (x: number, y: number, patrons: number[]): Obstacle => ({
  kind: "table",
  shape: "circle",
  x,
  y,
  r: 58,
  patrons,
});

/** Level 5: Bessie's Bouncing Ballroom — Art Deco nightclub with pillars, velvet ropes, patrons & Gorilla Bouncers. */
export const BESSIE_LEVEL: LevelDef = {
  id: "bessie",
  index: 4,
  title: "BESSIE'S BOUNCING BALLROOM",
  subtitle: "The Nightclub Floor — 2:05 AM",
  enemyPlural: "BOUNCERS",
  clearPrompt: "TO THE DJ BOOTH! BESSIE HAS THE KEY",
  width: 1920,
  depth: 2300,
  wallBase: 610,
  playMinY: 170,
  start: { x: 960, y: 2180 },
  bossTrigger: { x: 640, y: 150, w: 640, h: 150 },
  strobe: true,
  obstacles: [
    // Wide 200+ px lanes for Gorilla Bouncer (radius 32)
    pillar(340, 1780),
    pillar(1580, 1780),
    rope(560, 1740, 260),
    rope(1100, 1740, 260),
    table(340, 1360, [0, 2]),
    table(1580, 1360, [1, 3]),
    pillar(680, 1220),
    pillar(1240, 1220),
    rope(220, 920, 260),
    rope(1440, 920, 260),
    pillar(680, 700),
    pillar(1240, 700),
    table(360, 480, [2]),
    table(1560, 480, [0]),
  ],
  hazards: [
    { kind: "puddle", x: 960, y: 1520, r: 64 },
    { kind: "glass", x: 480, y: 1060, r: 44 },
    { kind: "puddle", x: 1440, y: 1080, r: 60 },
  ],
  dancers: [0, 3.14].map((phase) => ({ cx: 960, cy: 1000, rx: 190, ry: 110, speed: 0.014, phase })),
  pickups: [
    { kind: "hotdog", x: 220, y: 1580 },
    { kind: "pie", x: 1700, y: 1120 },
    { kind: "hotdog", x: 960, y: 540 },
  ],
  waves: [
    {
      triggerY: 2350,
      spawns: [
        { enemy: "patron", x: 620, y: 1940 },
        { enemy: "patron", x: 1300, y: 1940 },
        { enemy: "bouncer", x: 960, y: 1620 },
      ],
    },
    {
      triggerY: 1480,
      spawns: [
        { enemy: "bouncer", x: 480, y: 1200 },
        { enemy: "patron", x: 960, y: 1260 },
        { enemy: "patron", x: 1460, y: 1200 },
      ],
    },
    {
      triggerY: 840,
      spawns: [
        { enemy: "bouncer", x: 960, y: 580 },
        { enemy: "bouncer", x: 520, y: 420 },
        { enemy: "patron", x: 1400, y: 420 },
      ],
    },
  ],
  lobber: null,
  bossId: "bessie",
};
