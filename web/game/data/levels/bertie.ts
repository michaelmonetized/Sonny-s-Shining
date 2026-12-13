import type { LevelDef, Obstacle } from "../types";

const table = (x: number, y: number, patrons: number[] = []): Obstacle => ({
  kind: "table",
  shape: "circle",
  x,
  y,
  r: 60,
  patrons,
});

const rows: [number, number[]][] = [
  [430, [330, 560, 1250, 1480]],
  [710, [440, 670, 900, 1130, 1360]],
  [990, [300, 780, 1010, 1240, 1470]],
  [1270, [500, 730, 1760]],
  [1550, [300, 530, 760, 1250, 1480, 1710]],
  [1830, [420, 650, 1110, 1340, 1570]],
];

const tables: Obstacle[] = [];
rows.forEach(([y, xs], ri) =>
  xs.forEach((x, i) => {
    const k = ri * 7 + i;
    const jx = ((k * 37) % 49) - 24;
    const jy = ((k * 53) % 41) - 20;
    const seated = k % 5 !== 3;
    const v = (k * 3 + ri) % 4;
    tables.push(table(x + jx, y + jy, seated ? (k % 3 === 0 ? [v, (v + 1 + (ri % 3)) % 4] : [v]) : []));
  }),
);

const booths: Obstacle[] = [250, 520, 790, 1060, 1330, 1600, 1870].map((y, i) => ({
  kind: "booth",
  shape: "rect",
  x: 0,
  y,
  w: 170,
  h: 200,
  patrons: i % 2 === 0 ? [i % 4, (i + 2) % 4] : [(i + 1) % 4],
}));

const stools: Obstacle[] = [540, 660, 780, 900, 1020, 1140, 1260, 1380, 1480].map((x) => ({
  kind: "stool",
  shape: "circle",
  x,
  y: 150,
  r: 20,
}));

export const BERTIE_LEVEL: LevelDef = {
  id: "bertie",
  index: 0,
  title: "BERTIE'S BUSTLING BUBBLES",
  subtitle: "New Year's Eve, 1935 — 11:47 PM",
  enemyPlural: "WAITRESSES",
  clearPrompt: "TO THE BAR! BERTIE'S WAITING",
  width: 1920,
  depth: 2200,
  wallBase: 640,
  playMinY: 140,
  start: { x: 960, y: 2110 },
  bossTrigger: { x: 600, y: 160, w: 720, h: 140 },
  obstacles: [
    { kind: "bar", shape: "rect", x: 398, y: 0, w: 1092, h: 115 },
    { kind: "stage", shape: "rect", x: 1700, y: 300, w: 220, h: 640 },
    { kind: "plant", shape: "circle", x: 372, y: 40, r: 30 },
    ...stools,
    ...booths,
    ...tables,
  ],
  hazards: [
    { kind: "puddle", x: 880, y: 1690, r: 62 },
    { kind: "puddle", x: 1560, y: 840, r: 58 },
    { kind: "puddle", x: 610, y: 570, r: 56 },
    { kind: "glass", x: 420, y: 1410, r: 46 },
    { kind: "glass", x: 1180, y: 860, r: 40 },
  ],
  dancers: [0, 2.1, 4.2].map((phase) => ({ cx: 1290, cy: 1290, rx: 210, ry: 120, speed: 0.011, phase })),
  pickups: [
    { kind: "hotdog", x: 250, y: 1180 },
    { kind: "pie", x: 1620, y: 1130 },
    { kind: "hotdog", x: 1020, y: 570 },
  ],
  waves: [
    {
      triggerY: 2300,
      spawns: [
        { enemy: "waitress", x: 960, y: 1680, throwFirst: true },
        { enemy: "waitress", x: 1850, y: 1960 },
      ],
    },
    {
      triggerY: 1450,
      spawns: [
        { enemy: "waitress", x: 230, y: 1140 },
        { enemy: "waitress", x: 1860, y: 1130 },
        { enemy: "waitress", x: 1300, y: 1090 },
      ],
    },
    {
      triggerY: 860,
      spawns: [
        { enemy: "waitress", x: 230, y: 600 },
        { enemy: "waitress", x: 1620, y: 230 },
        { enemy: "waitress", x: 1600, y: 1080 },
      ],
    },
  ],
  lobber: { bossId: "bertie", projKind: "bottle", x: 1000, y: 40, activeBelowY: 900, interval: 150, flight: 70 },
  bossId: "bertie",
};
