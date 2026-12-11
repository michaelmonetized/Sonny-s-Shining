/**
 * Top-level scene FSM. DOM-free; the host feeds one InputFrame per fixed step,
 * drains `events`, and persists `save` when `saveDirty` is set.
 */
import type { GameEvent } from "../core/events";
import { emit } from "../core/events";
import { BTN, has, type InputFrame } from "../core/input";
import { START_LIVES } from "../data/difficulty";
import { BERTIE_BOSS, type BossDef } from "../data/bosses/bertie";
import { BERTIE_LEVEL, type LevelDef } from "../data/levels/bertie";
import { createBoss, stepBoss, type BossState } from "./boss";
import { createRoom, stepRoom, type RoomState } from "./room";
import { defaultSave, type SaveData } from "./save";
import { createScore, tickScore, type ScoreState } from "./score";

export type Scene =
  | "title"
  | "intro"
  | "room"
  | "bossCard"
  | "boss"
  | "finisher"
  | "results"
  | "next"
  | "down"
  | "gameover";

export type Panel = null | "controls" | "settings";

export interface GameState {
  scene: Scene;
  sf: number;
  frame: number;
  rng: number;
  paused: boolean;
  menu: number;
  panel: Panel;
  score: ScoreState;
  lives: number;
  checkpoint: "room" | "boss";
  checkpointScore: number;
  room: RoomState | null;
  boss: BossState | null;
  result: "fatal" | "lesser" | null;
  save: SaveData;
  saveDirty: boolean;
  events: GameEvent[];
  stats: { kills: number; catches: number; perfects: number; frames: number };
  quit: boolean;
}

export const LEVEL: LevelDef = BERTIE_LEVEL;
export const BOSS: BossDef = BERTIE_BOSS;

export const INTRO_FRAMES = 300;
export const BOSS_CARD_FRAMES = 170;
export const FATAL_FRAMES = 420;
export const LESSER_FRAMES = 220;
export const DOWN_FRAMES = 110;

export function createGame(seed: number, save: SaveData = defaultSave()): GameState {
  return {
    scene: "title",
    sf: 0,
    frame: 0,
    rng: seed | 0,
    paused: false,
    menu: 0,
    panel: null,
    score: createScore(),
    lives: START_LIVES,
    checkpoint: "room",
    checkpointScore: 0,
    room: null,
    boss: null,
    result: null,
    save,
    saveDirty: false,
    events: [],
    stats: { kills: 0, catches: 0, perfects: 0, frames: 0 },
    quit: false,
  };
}

export function titleItems(g: GameState): string[] {
  const items = ["PLAY"];
  if (g.save.reachedBoss) items.push("CONTINUE: BERTIE");
  items.push("CONTROLS", "SETTINGS");
  return items;
}

export function pauseItems(): string[] {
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

export function startRoom(g: GameState) {
  g.room = createRoom(LEVEL);
  g.boss = null;
  g.checkpoint = "room";
  g.checkpointScore = g.score.score;
  go(g, "room");
}

export function startBoss(g: GameState) {
  g.boss = createBoss(BOSS);
  g.checkpoint = "boss";
  g.checkpointScore = g.score.score;
  if (!g.save.reachedBoss) {
    g.save.reachedBoss = true;
    g.saveDirty = true;
  }
  go(g, "boss");
}

function newRun(g: GameState) {
  g.score = createScore();
  g.score.best = g.save.bestScore;
  g.lives = START_LIVES;
  g.stats = { kills: 0, catches: 0, perfects: 0, frames: 0 };
}

function restartCheckpoint(g: GameState) {
  g.score.score = g.checkpointScore;
  g.score.combo = 0;
  g.score.comboTimer = 0;
  if (g.checkpoint === "boss") startBoss(g);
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
      s.volume = Math.min(1, Math.max(0, Math.round((s.volume + (left ? -0.1 : 0.1)) * 10) / 10));
      if (confirm(input) && s.volume >= 1) s.volume = 0.1;
      break;
    case 2:
      s.shake = s.shake > 0 ? 0 : 1;
      break;
    case 3:
      s.reducedFlashing = !s.reducedFlashing;
      break;
  }
  g.saveDirty = true;
  emit(g, { t: "menu", kind: "select" });
}

function finishLevel(g: GameState) {
  if (g.score.score > g.save.bestScore) g.save.bestScore = g.score.score;
  g.save.clearedBertie = true;
  g.save.levelReached = Math.max(g.save.levelReached, 1);
  g.saveDirty = true;
}

export function stepGame(g: GameState, input: InputFrame) {
  g.frame++;
  g.sf++;
  const inPlay = g.scene === "room" || g.scene === "boss";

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
    const items = pauseItems();
    menuNav(g, input, items.length);
    if (has(input.pressed, BTN.PAUSE) || has(input.pressed, BTN.BACK)) {
      g.paused = false;
      return;
    }
    if (confirm(input)) {
      emit(g, { t: "menu", kind: "select" });
      if (g.menu === 0) g.paused = false;
      else if (g.menu === 1) restartCheckpoint(g);
      else if (g.menu === 2) g.panel = "controls";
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
          newRun(g);
          go(g, "intro");
        } else if (it.startsWith("CONTINUE")) {
          newRun(g);
          go(g, "bossCard");
        } else if (it === "CONTROLS") g.panel = "controls";
        else if (it === "SETTINGS") {
          g.panel = "settings";
          g.menu = 0;
        }
      }
      break;
    }
    case "intro":
      if (g.sf >= INTRO_FRAMES || (g.sf > 20 && (confirm(input) || back(input)))) startRoom(g);
      break;
    case "room": {
      const room = g.room!;
      tickScore(g.score);
      g.stats.frames++;
      stepRoom({ level: LEVEL, rng: g, score: g.score, events: g.events }, room, input);
      if (room.dead) {
        g.stats.kills += room.kills;
        playerDown(g);
      } else if (room.done) {
        g.stats.kills += room.kills;
        g.stats.catches += room.catches;
        g.stats.perfects += room.perfects;
        go(g, "bossCard");
      }
      break;
    }
    case "bossCard":
      if (g.sf >= BOSS_CARD_FRAMES || (g.sf > 45 && confirm(input))) startBoss(g);
      break;
    case "boss": {
      const boss = g.boss!;
      tickScore(g.score);
      g.stats.frames++;
      stepBoss({ def: BOSS, rng: g, score: g.score, events: g.events }, boss, input);
      if (boss.dead) playerDown(g);
      else if (boss.phase === "done") {
        g.stats.catches += boss.catches;
        g.stats.perfects += boss.perfects;
        g.result = boss.result;
        if (boss.result === "fatal") g.score.score += 5000;
        else g.score.score += 1500;
        finishLevel(g);
        go(g, "finisher");
      }
      break;
    }
    case "finisher": {
      const len = g.result === "fatal" ? FATAL_FRAMES : LESSER_FRAMES;
      if (g.sf >= len || (g.sf > 90 && has(input.pressed, BTN.CONFIRM))) go(g, "results");
      break;
    }
    case "results":
      if (g.sf > 40 && confirm(input)) go(g, "next");
      break;
    case "next":
      if (g.sf > 40 && (confirm(input) || back(input))) go(g, "title");
      break;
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
        } else go(g, "title");
      }
      break;
    }
  }
}
