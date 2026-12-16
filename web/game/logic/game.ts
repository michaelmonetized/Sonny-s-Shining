/**
 * Top-level scene FSM across the entire 10-stage campaign.
 * DOM-free & deterministic: single tagged `play` union, zero single-level globals.
 */
import type { GameEvent } from "../core/events";
import { emit } from "../core/events";
import { BTN, has, type InputFrame } from "../core/input";
import { getBoss } from "../data/bosses";
import { BOSS_IDS, CAMPAIGN, getStage } from "../data/campaign";
import { START_LIVES } from "../data/difficulty";
import { getLevel } from "../data/levels";
import type { BossId, StageId } from "../data/types";
import { createBoss, stepBoss, type BossState } from "./boss";
import { computeRainTargets } from "./patterns";
import { createChase, stepChase, type ChaseState } from "./chase";
import { createLabyrinth, stepLabyrinth, type LabyrinthState } from "./labyrinth";
import { createLauncher, type LauncherState } from "./launcher";
import { createRoom, stepRoom, type RoomState } from "./room";
import { checkpointForKind, defaultSave, type CheckpointKind, type SaveData } from "./save";
import { createScore, tickScore, type ScoreState } from "./score";

export type Scene =
  | "title"
  | "levelSelect"
  | "map"
  | "intro"
  | "room"
  | "bossCard"
  | "boss"
  | "finisher"
  | "chase"
  | "labyrinth"
  | "ending"
  | "results"
  | "down"
  | "gameover";

export type Panel = null | "controls" | "settings";

export type PlayState =
  | { kind: "room"; state: RoomState }
  | { kind: "boss"; state: BossState }
  | { kind: "chase"; state: ChaseState }
  | { kind: "labyrinth"; state: LabyrinthState }
  | null;

export interface GameOptions {
  /** Runtime-only jump from ?level=<id> (never persisted to save) */
  initialStage?: StageId | null;
  /** Runtime-only ?boss=1 jump straight into side-view boss fight (never persisted to save) */
  initialBoss?: boolean;
  /** Runtime-only ?fatality=1[&boss=<id>] jump directly into the 3D cinematic fatality preview */
  initialFatality?: BossId | null;
  /** Runtime-only ?unlock=all flag (never persisted to save) */
  unlockAll?: boolean;
}

export interface GameState {
  scene: Scene;
  sf: number;
  frame: number;
  rng: number;
  paused: boolean;
  menu: number;
  panel: Panel;
  stageIndex: number;
  stageId: StageId;
  score: ScoreState;
  lives: number;
  checkpoint: CheckpointKind;
  chaseCheckpoint: number;
  checkpointScore: number;
  checkpointLauncher: { charge: number; shots: number };
  launcher: LauncherState;
  play: PlayState;
  result: "fatal" | "lesser" | null;
  lastBossId: BossId | null;
  justUnlockedLauncher: boolean;
  runtimeUnlockAll: boolean;
  runtimeLevelJump: boolean;
  runtimeFatalityPreview: boolean;
  runtimeSeenFatalities: BossId[];
  previewFinished: boolean;
  save: SaveData;
  saveDirty: boolean;
  events: GameEvent[];
  stats: { kills: number; catches: number; perfects: number; frames: number };
  stageStats: { kills: number; catches: number; perfects: number; frames: number };
  quit: boolean;
}

export const INTRO_FRAMES = 260;
export const BOSS_CARD_FRAMES = 170;
export const FATAL_FRAMES = 390;
export const LESSER_FRAMES = 220;
export const DOWN_FRAMES = 110;
export const ENDING_FRAMES = 720;
export const FATAL_SKIP_GUARD_FRAMES = 24;

/** Single source of truth for scenes that count as active gameplay (pausable, auto-pause on blur). */
export function isPlayScene(scene: Scene): boolean {
  return scene === "room" || scene === "boss" || scene === "chase" || scene === "labyrinth";
}

export function isStageUnlocked(g: GameState, idx: number): boolean {
  if (idx <= 0 || g.runtimeUnlockAll || g.save.completedCampaign) return true;
  if (idx <= g.save.levelReached) return true;
  const prev = CAMPAIGN[idx - 1];
  return prev ? g.save.clearedStages.includes(prev.id) : false;
}

export function createGame(seed: number, save: SaveData = defaultSave(), opts: GameOptions = {}): GameState {
  const g: GameState = {
    scene: "title",
    sf: 0,
    frame: 0,
    rng: seed | 0,
    paused: false,
    menu: 0,
    panel: null,
    stageIndex: 0,
    stageId: "bertie",
    score: createScore(),
    lives: START_LIVES,
    checkpoint: "room",
    chaseCheckpoint: 0,
    checkpointScore: 0,
    checkpointLauncher: { charge: 0, shots: 0 },
    launcher: createLauncher(save.unlockedLauncher),
    play: null,
    result: null,
    lastBossId: null,
    justUnlockedLauncher: false,
    runtimeUnlockAll: opts.unlockAll === true,
    runtimeLevelJump: false,
    runtimeFatalityPreview: false,
    runtimeSeenFatalities: [],
    previewFinished: false,
    save,
    saveDirty: false,
    events: [],
    stats: { kills: 0, catches: 0, perfects: 0, frames: 0 },
    stageStats: { kills: 0, catches: 0, perfects: 0, frames: 0 },
    quit: false,
  };
  g.score.best = save.bestScore;
  if (opts.initialFatality) {
    const bossId: BossId = BOSS_IDS.includes(opts.initialFatality) ? opts.initialFatality : "bertie";
    const entry = getStage(bossId);
    g.runtimeFatalityPreview = true;
    g.stageIndex = entry.index;
    g.stageId = entry.id;
    g.lastBossId = bossId;
    g.result = "fatal";
    g.previewFinished = false;
    if (entry.index >= 4) g.launcher.unlocked = true;
    go(g, "finisher");
    return g;
  }
  const requestedStage = opts.initialStage ?? (opts.initialBoss ? "bertie" : null);
  if (requestedStage) {
    const entry = getStage(requestedStage);
    g.runtimeLevelJump = true;
    g.stageIndex = entry.index;
    g.stageId = entry.id;
    // Runtime unlock of Ball Launcher when jumping directly to stages after Tippi (index >= 4), without persisting
    if (entry.index >= 4) g.launcher.unlocked = true;
    if (opts.initialBoss && entry.kind === "level") startBoss(g, { skipIntro: true });
    else if (entry.kind === "labyrinth") startLabyrinth(g);
    else go(g, "intro");
  }
  return g;
}

export function hasContinue(g: GameState): boolean {
  return g.save.currentStage > 0 || g.save.reachedBoss || g.save.clearedStages.length > 0;
}

export function titleItems(g: GameState): string[] {
  const items = ["PLAY"];
  if (hasContinue(g)) {
    const st = getStage(g.save.currentStage);
    const label = g.save.checkpoint === "boss" && st.kind === "level" ? `CONTINUE: ${st.shortTitle} BOSS` : `CONTINUE: ${st.shortTitle}`;
    items.push(label);
  }
  items.push("LEVEL SELECT", "CONTROLS", "SETTINGS");
  return items;
}

export function pauseItems(g: GameState): string[] {
  if (g.scene === "labyrinth") return ["RESUME", "CONTROLS", "QUIT TO TITLE"];
  return ["RESUME", "RESTART CHECKPOINT", "CONTROLS", "QUIT TO TITLE"];
}

export function gameoverItems(): string[] {
  return ["CONTINUE", "QUIT TO TITLE"];
}

export function settingsItems(g: GameState): string[] {
  const s = g.save.settings;
  return [
    `SOUND: ${s.muted ? "OFF" : "ON"}`,
    `VOLUME: ${Math.round(s.volume * 10)}`,
    `SCREEN SHAKE: ${s.shake > 0 ? "ON" : "OFF"}`,
    `REDUCED FLASHING: ${s.reducedFlashing ? "ON" : "OFF"}`,
    `FILM GRAIN: ${s.filmGrain ? "ON" : "OFF"}`,
    "BACK",
  ];
}

function go(g: GameState, scene: Scene) {
  g.scene = scene;
  g.sf = 0;
  g.menu = 0;
  g.paused = false;
  g.panel = null;
  emit(g, { t: "scene", scene });
}

const confirm = (i: InputFrame) => has(i.pressed, BTN.CONFIRM) || has(i.pressed, BTN.LIGHT);
const back = (i: InputFrame) => has(i.pressed, BTN.BACK) || has(i.pressed, BTN.PAUSE);

function menuNav(g: GameState, input: InputFrame, count: number) {
  if (has(input.pressed, BTN.UP)) {
    g.menu = (g.menu + count - 1) % count;
    emit(g, { t: "menu", kind: "move" });
  }
  if (has(input.pressed, BTN.DOWN)) {
    g.menu = (g.menu + 1) % count;
    emit(g, { t: "menu", kind: "move" });
  }
}

function setStage(g: GameState, index: number) {
  const entry = getStage(index);
  g.stageIndex = entry.index;
  g.stageId = entry.id;
  g.stageStats = { kills: 0, catches: 0, perfects: 0, frames: 0 };
  g.justUnlockedLauncher = false;
  if (g.save.unlockedLauncher || (g.runtimeLevelJump && entry.index >= 4)) {
    g.launcher.unlocked = true;
  }
}

function canPersistProgress(g: GameState): boolean {
  return !g.runtimeLevelJump && !g.runtimeUnlockAll && !g.runtimeFatalityPreview;
}

export function hasSeenFatality(g: GameState, bossId: BossId): boolean {
  return g.save.seenFatalities.includes(bossId) || g.runtimeSeenFatalities.includes(bossId);
}

export function canSkipFinisher(g: GameState): boolean {
  if (g.scene !== "finisher") return false;
  if (g.result !== "fatal") return g.sf > 90;
  if (g.previewFinished) return false;
  const bossId: BossId = g.lastBossId ?? (g.stageId as BossId);
  return g.sf >= FATAL_SKIP_GUARD_FRAMES && hasSeenFatality(g, bossId);
}

/**
 * Record that a boss's 3D cinematic fatality has been watched once.
 * - Normal play & pure `?fatality=1` preview persist `seenFatalities` (never mutating campaign progress on preview!).
 * - `?unlock=all` and `?level=` keep seen state runtime-only so persisted saves remain 100% untouched.
 */
export function markFatalitySeen(g: GameState, bossId: BossId) {
  if (!g.runtimeSeenFatalities.includes(bossId)) {
    g.runtimeSeenFatalities.push(bossId);
  }
  if (!g.runtimeUnlockAll && !g.runtimeLevelJump) {
    if (!g.save.seenFatalities.includes(bossId)) {
      const next = new Set<BossId>(g.save.seenFatalities);
      next.add(bossId);
      g.save.seenFatalities = BOSS_IDS.filter((id) => next.has(id));
      g.saveDirty = true;
    }
  }
}

export function skipFinisher(g: GameState): boolean {
  if (!canSkipFinisher(g)) return false;
  if (g.runtimeFatalityPreview && g.result === "fatal") {
    g.sf = FATAL_FRAMES;
    g.previewFinished = true;
    return true;
  }
  go(g, "results");
  return true;
}

export function replayFatality(g: GameState) {
  if (!g.runtimeFatalityPreview) return;
  g.result = "fatal";
  g.previewFinished = false;
  go(g, "finisher");
}

export function nextFatalityBoss(g: GameState) {
  if (!g.runtimeFatalityPreview) return;
  const cur: BossId = g.lastBossId ?? (g.stageId as BossId);
  const idx = BOSS_IDS.indexOf(cur);
  const nextBoss = BOSS_IDS[(idx + 1 + BOSS_IDS.length) % BOSS_IDS.length];
  const entry = getStage(nextBoss);
  g.stageIndex = entry.index;
  g.stageId = entry.id;
  g.lastBossId = nextBoss;
  g.result = "fatal";
  g.previewFinished = false;
  if (entry.index >= 4) g.launcher.unlocked = true;
  go(g, "finisher");
}

function snapshotCheckpoint(g: GameState, kind: CheckpointKind) {
  g.checkpoint = kind;
  g.checkpointScore = g.score.score;
  g.checkpointLauncher = { charge: g.launcher.charge, shots: g.launcher.shots };
  if (canPersistProgress(g)) {
    g.save.currentStage = g.stageIndex;
    g.save.checkpoint = kind;
    if (kind === "chase") g.save.chaseCheckpoint = g.chaseCheckpoint;
    g.save.levelReached = Math.min(CAMPAIGN.length - 1, Math.max(g.save.levelReached, g.stageIndex));
    g.saveDirty = true;
  }
}

export function startRoom(g: GameState) {
  const level = getLevel(g.stageId as BossId);
  g.play = { kind: "room", state: createRoom(level) };
  g.result = null;
  snapshotCheckpoint(g, "room");
  go(g, "room");
}

export function startBoss(g: GameState, opts: { skipIntro?: boolean } = {}) {
  const bossDef = getBoss(g.stageId as BossId);
  const state = createBoss(bossDef);
  if (opts.skipIntro) {
    state.phase = "fight";
    state.phaseFrames = 0;
    if (state.boss.pattern === "rain" && bossDef.patterns.rain) {
      state.boss.rainTargets = computeRainTargets(
        { def: bossDef, rng: g, score: g.score, events: g.events, launcher: g.launcher },
        state,
        bossDef.patterns.rain.count,
      );
    }
  }
  g.play = { kind: "boss", state };
  g.lastBossId = bossDef.id;
  g.result = null;
  if (canPersistProgress(g) && !g.save.reachedBoss) {
    g.save.reachedBoss = true;
    g.saveDirty = true;
  }
  snapshotCheckpoint(g, "boss");
  go(g, "boss");
}

export function startChase(g: GameState, cp = 0) {
  g.chaseCheckpoint = cp;
  g.play = { kind: "chase", state: createChase(g.rng, cp) };
  g.result = null;
  snapshotCheckpoint(g, "chase");
  go(g, "chase");
}

export function startLabyrinth(g: GameState) {
  g.play = { kind: "labyrinth", state: createLabyrinth() };
  g.result = null;
  snapshotCheckpoint(g, "labyrinth");
  go(g, "labyrinth");
}

function newRun(g: GameState, startIdx = 0) {
  g.runtimeLevelJump = false;
  g.score = createScore();
  g.score.best = g.save.bestScore;
  g.lives = START_LIVES;
  g.stats = { kills: 0, catches: 0, perfects: 0, frames: 0 };
  g.launcher = createLauncher(g.save.unlockedLauncher || startIdx >= 4);
  g.checkpointLauncher = { charge: 0, shots: 0 };
  g.chaseCheckpoint = 0;
  setStage(g, startIdx);
}

function restartCheckpoint(g: GameState) {
  g.score.score = g.checkpointScore;
  g.score.combo = 0;
  g.score.comboTimer = 0;
  g.result = null;
  g.launcher.charge = g.checkpointLauncher.charge;
  g.launcher.shots = g.checkpointLauncher.shots;
  g.launcher.cooldown = 0;
  if (g.checkpoint === "boss") startBoss(g);
  else if (g.checkpoint === "chase") startChase(g, g.chaseCheckpoint);
  else if (g.checkpoint === "labyrinth") startLabyrinth(g);
  else startRoom(g);
}

function playerDown(g: GameState) {
  g.lives--;
  if (g.lives > 0) go(g, "down");
  else go(g, "gameover");
}

function settingsSelect(g: GameState, input: InputFrame) {
  const s = g.save.settings;
  const items = settingsItems(g);
  menuNav(g, input, items.length);
  const left = has(input.pressed, BTN.LEFT);
  const right = has(input.pressed, BTN.RIGHT);
  if (back(input) || (confirm(input) && g.menu === items.length - 1)) {
    g.panel = null;
    g.menu = 0;
    emit(g, { t: "menu", kind: "back" });
    return;
  }
  if (!(confirm(input) || left || right)) return;
  switch (g.menu) {
    case 0:
      s.muted = !s.muted;
      break;
    case 1:
      if (confirm(input)) {
        s.volume = s.volume >= 1 ? 0.1 : Math.min(1, Math.round((s.volume + 0.1) * 10) / 10);
      } else {
        s.volume = Math.min(1, Math.max(0, Math.round((s.volume + (left ? -0.1 : 0.1)) * 10) / 10));
      }
      break;
    case 2:
      s.shake = s.shake > 0 ? 0 : 1;
      break;
    case 3:
      s.reducedFlashing = !s.reducedFlashing;
      break;
    case 4:
      s.filmGrain = !s.filmGrain;
      break;
  }
  g.saveDirty = true;
  emit(g, { t: "menu", kind: "select" });
}

function markStageCleared(g: GameState) {
  const entry = getStage(g.stageIndex);

  if (entry.unlocksLauncher && !g.launcher.unlocked) {
    g.launcher.unlocked = true;
    g.justUnlockedLauncher = true;
    emit(g, { t: "unlock", what: "BALL LAUNCHER" });
  }

  if (canPersistProgress(g)) {
    if (g.score.score > g.save.bestScore) g.save.bestScore = g.score.score;
    const prevBest = g.save.stageBest[entry.id] ?? 0;
    if (g.score.score > prevBest) g.save.stageBest[entry.id] = g.score.score;
    if (!g.save.clearedStages.includes(entry.id)) g.save.clearedStages.push(entry.id);
    if (entry.id === "bertie") g.save.clearedBertie = true;
    if (entry.unlocksLauncher) g.save.unlockedLauncher = true;
    const nextIdx = Math.min(CAMPAIGN.length - 1, g.stageIndex + 1);
    g.save.levelReached = Math.min(CAMPAIGN.length - 1, Math.max(g.save.levelReached, nextIdx));
    g.save.currentStage = nextIdx;
    g.save.checkpoint = checkpointForKind(getStage(nextIdx).kind);
    g.save.chaseCheckpoint = 0;
    g.saveDirty = true;
  }
}

function finishCampaign(g: GameState) {
  if (canPersistProgress(g)) {
    if (g.score.score > g.save.bestScore) g.save.bestScore = g.score.score;
    if (!g.save.clearedStages.includes("labyrinth")) g.save.clearedStages.push("labyrinth");
    g.save.completedCampaign = true;
    g.save.levelReached = CAMPAIGN.length - 1;
    // Reset Continue cleanly to stage 0 so Continue doesn't loop in the Labyrinth forever
    g.save.currentStage = 0;
    g.save.checkpoint = "room";
    g.save.chaseCheckpoint = 0;
    g.saveDirty = true;
  }
}

function advanceStageFromMap(g: GameState) {
  const entry = getStage(g.stageIndex);
  if (entry.kind === "labyrinth") startLabyrinth(g);
  else go(g, "intro");
}

export function stepGame(g: GameState, input: InputFrame) {
  g.frame++;
  g.sf++;
  const inPlay = isPlayScene(g.scene);

  if (g.panel === "controls") {
    if (back(input) || confirm(input)) {
      g.panel = null;
      emit(g, { t: "menu", kind: "back" });
    }
    return;
  }
  if (g.panel === "settings") {
    settingsSelect(g, input);
    return;
  }

  if (inPlay && g.paused) {
    const items = pauseItems(g);
    menuNav(g, input, items.length);
    if (has(input.pressed, BTN.PAUSE) || has(input.pressed, BTN.BACK)) {
      g.paused = false;
      return;
    }
    if (confirm(input)) {
      const choice = items[g.menu];
      emit(g, { t: "menu", kind: "select" });
      if (choice === "RESUME") g.paused = false;
      else if (choice === "RESTART CHECKPOINT") restartCheckpoint(g);
      else if (choice === "CONTROLS") g.panel = "controls";
      else go(g, "title");
    }
    return;
  }
  if (inPlay && has(input.pressed, BTN.PAUSE)) {
    g.paused = true;
    g.menu = 0;
    emit(g, { t: "menu", kind: "select" });
    return;
  }

  switch (g.scene) {
    case "title": {
      const items = titleItems(g);
      menuNav(g, input, items.length);
      if (g.sf > 10 && (confirm(input) || has(input.pressed, BTN.PAUSE))) {
        const it = items[g.menu];
        emit(g, { t: "menu", kind: "select" });
        if (it === "PLAY") {
          newRun(g, 0);
          go(g, "intro");
        } else if (it.startsWith("CONTINUE")) {
          const stIdx = g.save.currentStage;
          newRun(g, stIdx);
          const cp = g.save.checkpoint;
          const st = getStage(stIdx);
          if (cp === "boss" && st.kind === "level") go(g, "bossCard");
          else if (cp === "chase" && st.kind === "chase") startChase(g, g.save.chaseCheckpoint);
          else if (cp === "labyrinth" || st.kind === "labyrinth") startLabyrinth(g);
          else go(g, "map");
        } else if (it === "LEVEL SELECT") {
          go(g, "levelSelect");
          g.menu = g.save.currentStage;
        } else if (it === "CONTROLS") {
          g.panel = "controls";
        } else if (it === "SETTINGS") {
          g.panel = "settings";
          g.menu = 0;
        }
      }
      break;
    }

    case "levelSelect": {
      menuNav(g, input, CAMPAIGN.length);
      if (g.sf > 15 && back(input)) {
        emit(g, { t: "menu", kind: "back" });
        go(g, "title");
        break;
      }
      if (g.sf > 15 && confirm(input)) {
        if (isStageUnlocked(g, g.menu)) {
          emit(g, { t: "menu", kind: "select" });
          newRun(g, g.menu);
          advanceStageFromMap(g);
        } else {
          emit(g, { t: "menu", kind: "back" });
        }
      }
      break;
    }

    case "map": {
      if (g.sf === 15) emit(g, { t: "giggle" });
      if (g.sf > 30 && back(input)) {
        emit(g, { t: "menu", kind: "back" });
        go(g, "title");
        break;
      }
      if (g.sf > 30 && confirm(input)) {
        emit(g, { t: "menu", kind: "select" });
        advanceStageFromMap(g);
      }
      break;
    }

    case "intro": {
      const entry = getStage(g.stageIndex);
      if (g.sf >= INTRO_FRAMES || (g.sf > 20 && (confirm(input) || back(input)))) {
        if (entry.kind === "chase") startChase(g, 0);
        else if (entry.kind === "labyrinth") startLabyrinth(g);
        else startRoom(g);
      }
      break;
    }

    case "room": {
      if (g.play?.kind !== "room") break;
      const room = g.play.state;
      const level = getLevel(room.levelId);
      tickScore(g.score);
      g.stats.frames++;
      g.stageStats.frames++;
      stepRoom({ level, rng: g, score: g.score, events: g.events, launcher: g.launcher }, room, input);
      if (room.dead) {
        // Do NOT inflate campaignStats kills on failed room attempts
        playerDown(g);
      } else if (room.done) {
        g.stats.kills += room.kills;
        g.stats.catches += room.catches;
        g.stats.perfects += room.perfects;
        g.stageStats.kills += room.kills;
        g.stageStats.catches += room.catches;
        g.stageStats.perfects += room.perfects;
        go(g, "bossCard");
      }
      break;
    }

    case "bossCard":
      if (g.sf >= BOSS_CARD_FRAMES || (g.sf > 45 && confirm(input))) startBoss(g);
      break;

    case "boss": {
      if (g.play?.kind !== "boss") break;
      const boss = g.play.state;
      const def = getBoss(boss.bossId);
      tickScore(g.score);
      g.stats.frames++;
      g.stageStats.frames++;
      stepBoss({ def, rng: g, score: g.score, events: g.events, launcher: g.launcher }, boss, input);
      if (boss.dead) {
        playerDown(g);
      } else if (boss.phase === "done") {
        g.stats.catches += boss.catches;
        g.stats.perfects += boss.perfects;
        g.stageStats.catches += boss.catches;
        g.stageStats.perfects += boss.perfects;
        g.result = boss.result;
        g.score.score += boss.result === "fatal" ? 5000 : 1500;
        markStageCleared(g);
        go(g, "finisher");
      }
      break;
    }

    case "finisher": {
      const skipPressed = has(input.pressed, BTN.CONFIRM) || has(input.pressed, BTN.DODGE);
      if (g.result === "fatal") {
        const bossId: BossId = g.lastBossId ?? (g.stageId as BossId);
        if (g.runtimeFatalityPreview) {
          if (g.previewFinished) {
            g.sf = FATAL_FRAMES;
          } else if (g.sf >= FATAL_FRAMES) {
            markFatalitySeen(g, bossId);
            g.previewFinished = true;
            g.sf = FATAL_FRAMES;
          } else if (canSkipFinisher(g) && skipPressed) {
            skipFinisher(g);
          }
        } else {
          if (g.sf >= FATAL_FRAMES) {
            markFatalitySeen(g, bossId);
            go(g, "results");
          } else if (canSkipFinisher(g) && skipPressed) {
            go(g, "results");
          }
        }
      } else {
        if (g.sf >= LESSER_FRAMES || (g.sf > 90 && skipPressed)) go(g, "results");
      }
      break;
    }

    case "chase": {
      if (g.play?.kind !== "chase") break;
      const ch = g.play.state;
      tickScore(g.score);
      g.stats.frames++;
      g.stageStats.frames++;
      stepChase({ score: g.score, events: g.events }, ch, input);
      if (ch.checkpoint > g.chaseCheckpoint) {
        g.chaseCheckpoint = ch.checkpoint;
        snapshotCheckpoint(g, "chase");
      }
      if (ch.dead) {
        playerDown(g);
      } else if (ch.done) {
        g.score.score += 2500;
        markStageCleared(g);
        go(g, "results");
      }
      break;
    }

    case "results": {
      if (g.sf > 40 && confirm(input)) {
        emit(g, { t: "menu", kind: "select" });
        const nextIdx = g.stageIndex + 1;
        if (nextIdx < CAMPAIGN.length) {
          setStage(g, nextIdx);
          go(g, "map");
        } else {
          go(g, "title");
        }
      }
      break;
    }

    case "labyrinth": {
      if (g.play?.kind !== "labyrinth") break;
      const lab = g.play.state;
      g.stats.frames++;
      stepLabyrinth(g.events, lab, input);
      if (lab.done) {
        finishCampaign(g);
        go(g, "ending");
      }
      break;
    }

    case "ending": {
      if (g.sf >= ENDING_FRAMES || (g.sf > 90 && (confirm(input) || back(input)))) {
        emit(g, { t: "menu", kind: "select" });
        go(g, "title");
      }
      break;
    }

    case "down":
      if (g.sf >= DOWN_FRAMES) restartCheckpoint(g);
      break;

    case "gameover": {
      const items = gameoverItems();
      menuNav(g, input, items.length);
      if (g.sf > 30 && confirm(input)) {
        emit(g, { t: "menu", kind: "select" });
        if (g.menu === 0) {
          // unlimited continues (GDD §4.2)
          g.lives = START_LIVES;
          restartCheckpoint(g);
        } else {
          go(g, "title");
        }
      }
      break;
    }
  }
}
