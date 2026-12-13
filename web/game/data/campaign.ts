import type { BossId, StageEntry, StageId } from "./types";

/** The complete 10-stage campaign in canonical GDD / SCRIPT order. */
export const CAMPAIGN: readonly StageEntry[] = [
  {
    id: "bertie",
    index: 0,
    kind: "level",
    title: "BERTIE'S BUSTLING BUBBLES",
    shortTitle: "BERTIE'S",
    clock: "11:47 PM",
    mapX: 210,
    mapY: 790,
    introHeadline: "11:47 PM",
    introSub: "Thirteen minutes to midnight. Lucy slipped out back — and Bertie's grinning.",
    ensembleCard: "ens-waitresses.png",
  },
  {
    id: "charlie",
    index: 1,
    kind: "level",
    title: "CHARLIE'S CRACKING CANTINA",
    shortTitle: "THE ALLEY",
    clock: "12:12 AM",
    mapX: 395,
    mapY: 640,
    introHeadline: "THE BACK ALLEY",
    introSub: "Steam, garbage, a distant giggle — and a giant crab steered by a mouse.",
    ensembleCard: "ens-kitchen.png",
  },
  {
    id: "desi",
    index: 2,
    kind: "level",
    title: "DESI'S DARLING DWELLINGS",
    shortTitle: "DESI'S",
    clock: "12:41 AM",
    mapX: 575,
    mapY: 430,
    introHeadline: "UP THE FIRE ESCAPE",
    introSub: "Lucy laughs on the rooftop against the moon. Every tenant's awake and furious.",
    ensembleCard: "ens-tenants.png",
  },
  {
    id: "tippi",
    index: 3,
    kind: "level",
    title: "TIPPI'S TANTALIZING TANGO",
    shortTitle: "TIPPI'S",
    clock: "1:18 AM",
    mapX: 770,
    mapY: 300,
    introHeadline: "FOURTH FLOOR CRASH",
    introSub: "Towel around the power line, straight through the glass into Tippi's studio.",
    ensembleCard: "ens-patrons.png",
    unlocksLauncher: true,
  },
  {
    id: "bessie",
    index: 4,
    kind: "level",
    title: "BESSIE'S BOUNCING BALLROOM",
    shortTitle: "BESSIE'S",
    clock: "2:05 AM",
    mapX: 965,
    mapY: 470,
    introHeadline: "GROUND FLOOR FREEFALL",
    introSub: "The elevator bursts open. Lucy walks out — and Bessie swallows the front-door key.",
    ensembleCard: "ens-bouncer.png",
  },
  {
    id: "chase",
    index: 5,
    kind: "chase",
    title: "THE MIDNIGHT CHASE",
    shortTitle: "THE CHASE",
    clock: "2:44 AM",
    mapX: 1135,
    mapY: 680,
    introHeadline: "FOLLOW THAT LIMO!",
    introSub: "You commandeer a cab after Kewpie's bowling-pin limo. Watch the cross streets.",
  },
  {
    id: "harry",
    index: 6,
    kind: "level",
    title: "HARRY'S HOLY HAULERS",
    shortTitle: "HARRY'S",
    clock: "3:20 AM",
    mapX: 1325,
    mapY: 560,
    introHeadline: "WRONG TURN, FRIEND",
    introSub: "T-boned through the fence into Harry's chop-shop hangar. Crawl out swinging.",
    ensembleCard: "ens-mechanics.png",
  },
  {
    id: "ivy",
    index: 7,
    kind: "level",
    title: "IVY'S ILLUMINATING IMPORTS",
    shortTitle: "THE WHARF",
    clock: "4:08 AM",
    mapX: 1525,
    mapY: 400,
    introHeadline: "DOCKS AT FOUR A.M.",
    introSub: "Salt, diesel, shipping containers — and Ivy hurling priceless Tiffany lamps above.",
    ensembleCard: "ens-dockers.png",
  },
  {
    id: "kewpie",
    index: 8,
    kind: "level",
    title: "KEWPIE'S KICKING KLIPPER",
    shortTitle: "THE YACHT",
    clock: "4:55 AM",
    mapX: 1715,
    mapY: 280,
    introHeadline: "ALL ABOARD — LET'S ROLL",
    introSub: "Ten bowling lanes swaying on the deck. Kewpie's waiting below in the engine room.",
    ensembleCard: "ens-sailors.png",
  },
  {
    id: "labyrinth",
    index: 9,
    kind: "labyrinth",
    title: "BELOW DECK — DAWN",
    shortTitle: "LABYRINTH",
    clock: "5:30 AM",
    mapX: 1790,
    mapY: 190,
    introHeadline: "SHE SAW EVERYTHING",
    introSub: "The adrenaline fades. Follow her footsteps through Kewpie's hall of excess to the stern.",
  },
] as const;

export const STAGE_IDS: readonly StageId[] = CAMPAIGN.map((s) => s.id);
export const BOSS_IDS: readonly BossId[] = ["bertie", "charlie", "desi", "tippi", "bessie", "harry", "ivy", "kewpie"];

export function getStage(indexOrId: number | StageId): StageEntry {
  if (typeof indexOrId === "number") {
    return CAMPAIGN[Math.max(0, Math.min(CAMPAIGN.length - 1, indexOrId))];
  }
  return CAMPAIGN.find((s) => s.id === indexOrId) ?? CAMPAIGN[0];
}

export function findStageByQuery(raw: string | null | undefined): StageEntry | null {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase();
  const byId = CAMPAIGN.find((s) => s.id === clean);
  if (byId) return byId;
  const n = Number(clean);
  if (Number.isInteger(n) && n >= 0 && n < CAMPAIGN.length) return CAMPAIGN[n];
  return null;
}

export function isValidStageId(id: string): id is StageId {
  return STAGE_IDS.includes(id as StageId);
}
