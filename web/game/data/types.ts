/** Shared data-layer types for levels, enemies, bosses, projectiles and the 10-stage campaign. */

export type StageId =
  | "bertie"
  | "charlie"
  | "desi"
  | "tippi"
  | "bessie"
  | "chase"
  | "harry"
  | "ivy"
  | "kewpie"
  | "labyrinth";

export type BossId = "bertie" | "charlie" | "desi" | "tippi" | "bessie" | "harry" | "ivy" | "kewpie";

export type StageKind = "level" | "chase" | "labyrinth";

export type EnemyKind =
  | "waitress"
  | "kitchen"
  | "tenant"
  | "patron"
  | "bouncer"
  | "mechanic"
  | "docker"
  | "sailor";

export type ProjKind =
  | "tray"
  | "bottle"
  | "shaker"
  | "glass"
  | "gold"
  | "pan"
  | "foam"
  | "vase"
  | "note"
  | "stiletto"
  | "record"
  | "bass"
  | "wrench"
  | "muffler"
  | "lamp"
  | "pearl"
  | "pin"
  | "smoke"
  | "bowling";

export type ObstacleKind =
  | "table"
  | "stool"
  | "booth"
  | "stage"
  | "plant"
  | "bar"
  | "dumpster"
  | "boxStack"
  | "void"
  | "railing"
  | "cage"
  | "pole"
  | "pillar"
  | "velvetRope"
  | "carWreck"
  | "tireStack"
  | "container"
  | "luxuryCar"
  | "pinRack"
  | "fountain";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Obstacle {
  kind: ObstacleKind;
  shape: "circle" | "rect";
  x: number;
  y: number;
  r?: number;
  w?: number;
  h?: number;
  patrons?: number[];
  label?: string;
}

export type HazardKind = "puddle" | "glass" | "oil" | "wire" | "steam";

export interface HazardDef {
  kind: HazardKind;
  x: number;
  y: number;
  r: number;
  /** for periodic steam vents: cycle frames (default 180) and phase offset */
  period?: number;
  phase?: number;
}

export interface DancerDef {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  speed: number;
  phase: number;
}

export interface WaveDef {
  triggerY: number;
  spawns: { enemy: EnemyKind; x: number; y: number; throwFirst?: boolean }[];
}

export interface LobberDef {
  bossId: BossId;
  projKind: ProjKind;
  x: number;
  y: number;
  activeBelowY: number;
  interval: number;
  flight: number;
}

export interface LevelDef {
  id: BossId;
  index: number;
  title: string;
  subtitle: string;
  enemyPlural: string;
  clearPrompt: string;
  width: number;
  depth: number;
  wallBase: number;
  /** minimum y for enemy soft-lock probes (replaces Bertie's hardcoded 140) */
  playMinY: number;
  start: { x: number; y: number };
  bossTrigger: Rect;
  obstacles: Obstacle[];
  hazards: HazardDef[];
  dancers: DancerDef[];
  pickups: { kind: "hotdog" | "pie"; x: number; y: number }[];
  waves: WaveDef[];
  lobber: LobberDef | null;
  bossId: BossId;
  /** subtle deterministic lateral drift on Kewpie's yacht (0 for all other levels) */
  swayAmp?: number;
  /** render-only lighting flags (never read by sim) */
  darkness?: boolean;
  strobe?: boolean;
  /** optional visual streetlamp light pool anchors for dark wharf */
  lamps?: { x: number; y: number; r: number }[];
}

export type PatternId = "juggle" | "slide" | "fan" | "taunt" | "charge" | "rain" | "swoop" | "wave" | "hook";

export interface JuggleParams {
  projKind: ProjKind;
  volley: number;
  enrageVolley: number;
  flight: number;
  gravity?: number;
}

export interface SlideParams {
  projKind: ProjKind;
  speed: number;
  y: number;
  catchable?: boolean;
}

export interface FanParams {
  projKind: ProjKind;
  goldKind: ProjKind;
  speed: number;
  /** frames between fan shots; MUST be >= JUMP_AIRTIME (even when enraged) */
  gap: number;
  shots: { y: number; gold: boolean }[];
}

export interface ChargeParams {
  /** horizontal lunge speed (px/f); overlap with Sonny must stay <= 14f (<15f dodge i-frames) */
  speed: number;
  /** low lunge hitbox height (<= 100 px so Sonny cleanly jumps over it!) */
  hitH: number;
  hitW: number;
  stopX: number;
  dmg: number;
}

export interface RainParams {
  projKind: ProjKind;
  count: number;
  enrageCount: number;
  fallSpeed: number;
  /** guaranteed safe horizontal gap width (>= 140 px) placed within 240 px of Sonny */
  safeGap: number;
}

export interface SwoopParams {
  speed: number;
  /** bottom edge of elevated swoop hitbox (>= 145 px so crouching Sonny at 120 ducks safely) */
  y0: number;
  y1: number;
  dmg: number;
  stopX: number;
  /** optional catchable item dropped during swoop */
  dropKind?: ProjKind;
}

export interface WaveParams {
  projKind: ProjKind;
  goldKind: ProjKind;
  count: number;
  enrageCount: number;
  speed: number;
  /** base y and oscillation amplitude; kept strictly in a single height band so dodge/jump/crouch stays fair */
  baseY: number;
  ampY: number;
  freq: number;
  goldIndex: number;
}

export interface HookParams {
  /** pendulum sweep y-range (lowest y >= 145 px -> crouchable) */
  minY: number;
  swingFrames: number;
  dmg: number;
  /** trailing catchable projectile thrown alongside the hook */
  projKind: ProjKind;
  projSpeed: number;
}

export interface BossPatterns {
  juggle?: JuggleParams;
  slide?: SlideParams;
  fan?: FanParams;
  charge?: ChargeParams;
  rain?: RainParams;
  swoop?: SwoopParams;
  wave?: WaveParams;
  hook?: HookParams;
}

export interface BossFormDef {
  cutoutA: string;
  cutoutB: string;
  heightA: number;
  heightB: number;
  flipA: boolean;
  flipB: boolean;
  sequence: PatternId[];
  beat: number;
  banner: string;
}

export interface BossDef {
  id: BossId;
  name: string;
  titleRole: string;
  cardQuote: string;
  cardTips: [string, string, string];
  enrageText: string;
  enrageSub: string;
  hp: number;
  sequence: PatternId[];
  enrageAt: number;
  beat: number;
  enrageBeat: number;
  telegraph: Partial<Record<PatternId, number>>;
  tauntFrames: number;
  recover: number;
  patterns: BossPatterns;
  meleeTaunt: { light: number; heavy: number };
  meleeChip: number;
  contactDmg: number;
  hurtbox: { w: number; h: number };
  startX: number;
  minX: number;
  maxX: number;
  cutoutA: string;
  cutoutB: string;
  heightA: number;
  heightB: number;
  /** MUST be false for every text-bearing cutout (verified by unit test!) */
  flipA: boolean;
  flipB: boolean;
  /** optional persistent stage anchor (e.g. Bessie's DJ booth) */
  boothCutout?: string;
  /** optional two-form swap on enrage (Kewpie tux -> torn bowling shirt) */
  forms?: [BossFormDef, BossFormDef];
  /** finisher input: "F" = toward boss, "B" = away, else BTN mask */
  finisher: ("F" | "B" | number)[];
  finisherWindow: number;
  finisherName: string;
  /** short flavor line for K.O. (non-fatality) */
  koNote: string;
}

export interface StageEntry {
  id: StageId;
  index: number;
  kind: StageKind;
  title: string;
  shortTitle: string;
  clock: string;
  /** map node coords in 1920x1080 world map space */
  mapX: number;
  mapY: number;
  /** intro narrative card text */
  introHeadline: string;
  introSub: string;
  ensembleCard?: string;
  unlocksLauncher?: boolean;
}
