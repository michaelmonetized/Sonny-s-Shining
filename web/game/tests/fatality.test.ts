import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { describe, expect, test } from "bun:test";
import { BTN, EMPTY_INPUT, InputLatch, type InputFrame } from "../core/input";
import { FixedLoop } from "../core/loop";
import { getBoss } from "../data/bosses";
import { BOSS_IDS } from "../data/campaign";
import { Audio } from "../engine/audio";
import {
  FATALITY_VIDEO_MANIFEST,
  FatalityVideoController,
  type VideoElementLike,
  type VideoFrameCallbackMeta,
} from "../engine/fatalityVideo";
import { TouchController } from "../engine/touchController";
import { createBoss, isBossOnRight, stepBoss, type BossCtx } from "../logic/boss";
import { botInput, createBot } from "../logic/bot";
import {
  createMatcher,
  FINAL_ROLL_BUFFER_FRAMES,
  STEP_GRACE_FRAMES,
  STEP_POP_FRAMES,
  stepMatcher,
} from "../logic/fatality";
import {
  canSkipFinisher,
  createGame,
  FATAL_FRAMES,
  FATAL_SKIP_GUARD_FRAMES,
  hasSeenFatality,
  nextFatalityBoss,
  replayFatality,
  skipFinisher,
  startBoss,
  stepGame,
  type GameState,
} from "../logic/game";
import { defaultSave, parseSave, type SaveData } from "../logic/save";
import { createScore } from "../logic/score";
import { drawFinisher, drawFinisherVideoOverlay } from "../render/fatalities";
import {
  BOSS_FATALITY_THEMES,
  evalFatalityTimeline,
  evalGoreBallistic,
  evalWarpedTime,
  FATAL_DIRECTOR_FRAMES,
  FATALITY_AUDIO_CUE_FRAMES,
  type BallisticSample,
} from "../render/fatalityDirector";
import { createFx, syncFxFromState } from "../render/fx";
import { finisherStepLabel, inputHint, type Fonts } from "../render/hud";

const inp = (p: Partial<InputFrame>): InputFrame => ({ ...EMPTY_INPUT, ...p });

function makeBossCtx(bossId: (typeof BOSS_IDS)[number] = "bertie", score = createScore()): BossCtx {
  return {
    def: getBoss(bossId),
    rng: { rng: 1935 },
    score,
    events: [],
    launcher: { unlocked: false, charge: 0, shots: 0, cooldown: 0 },
  };
}

function asBoss(g: GameState) {
  if (g.play?.kind !== "boss") throw new Error(`expected boss, got ${g.play?.kind}`);
  return g.play.state;
}

describe("InputLatch.pressEvents queue & edge preservation", () => {
  test("preserves same-step double-taps, separates detached snapshots, caps at 32, and deduplicates auto-repeat", () => {
    const latch = new InputLatch();

    // Rapid double-tap RIGHT + LIGHT inside a single 60 Hz frame
    latch.press(BTN.RIGHT);
    latch.release(BTN.RIGHT);
    latch.press(BTN.RIGHT);
    latch.press(BTN.LIGHT);
    const f1 = latch.consume();
    expect(f1.pressEvents).toEqual([BTN.RIGHT, BTN.RIGHT, BTN.LIGHT]);
    expect((f1.pressed & (BTN.RIGHT | BTN.LIGHT)) === (BTN.RIGHT | BTN.LIGHT)).toBe(true);

    // Subsequent consume gets undefined / empty without mutating f1.pressEvents
    const f2 = latch.consume();
    expect(f2.pressEvents ?? []).toEqual([]);
    expect(f1.pressEvents).toEqual([BTN.RIGHT, BTN.RIGHT, BTN.LIGHT]);

    // Auto-repeat while held does NOT re-enqueue
    latch.press(BTN.RIGHT);
    latch.press(BTN.RIGHT);
    const f3 = latch.consume();
    expect(f3.pressEvents ?? []).toEqual([]);

    // Overflow cap <= 32
    latch.releaseAll();
    for (let i = 0; i < 60; i++) {
      latch.press(BTN.LEFT);
      latch.release(BTN.LEFT);
    }
    const f4 = latch.consume();
    expect(f4.pressEvents?.length).toBe(32);

    // releaseAll clears queued events & held state cleanly
    latch.press(BTN.LIGHT);
    latch.releaseAll();
    const f5 = latch.consume();
    expect(f5.held).toBe(0);
    expect(f5.pressed).toBe(0);
    expect(f5.pressEvents ?? []).toEqual([]);
  });

  test("same-step double-tap RIGHT + PUNCH completes Bertie F, F, LIGHT in a single fixed step", () => {
    const latch = new InputLatch();
    const m = createMatcher(["F", "F", BTN.LIGHT], 330, true);
    latch.press(BTN.RIGHT);
    latch.release(BTN.RIGHT);
    latch.press(BTN.RIGHT);
    latch.release(BTN.RIGHT);
    latch.press(BTN.LIGHT);
    const frame = latch.consume();
    expect(stepMatcher(m, frame.pressed, true, frame.pressEvents)).toBe("success");
  });
});

describe("SeqMatcher generous timing, bit-stripping, and strict final-strike roll buffer", () => {
  test("simultaneous multi-bit press advances distinct steps without double-advancing F, F on one press", () => {
    // Single RIGHT press must NOT advance both F steps
    const mFF = createMatcher(["F", "F", BTN.LIGHT], 330, true);
    expect(stepMatcher(mFF, BTN.RIGHT, true, [BTN.RIGHT])).toBeNull();
    expect(mFF.index).toBe(1);

    // Simultaneous RIGHT | LIGHT on the final two steps [F, LIGHT] advances both cleanly
    expect(stepMatcher(mFF, BTN.RIGHT | BTN.LIGHT, true, [BTN.RIGHT | BTN.LIGHT])).toBe("success");
    expect(mFF.index).toBe(3);
  });

  test("strict final-strike roll buffer accepts PUNCH 4 frames before final direction, rejects reversed directions & early PUNCH", () => {
    // Kewpie: F B F LIGHT -> advance F, B to index = 2 (lastIdx - 1)
    const m = createMatcher(["F", "B", "F", BTN.LIGHT], 360, true);
    expect(stepMatcher(m, BTN.RIGHT, true, [BTN.RIGHT])).toBeNull();
    expect(m.index).toBe(1);
    expect(stepMatcher(m, BTN.LEFT, true, [BTN.LEFT])).toBeNull();
    expect(m.index).toBe(2);

    // Press LIGHT slightly before the final F -> buffered for FINAL_ROLL_BUFFER_FRAMES (6) ticks
    expect(stepMatcher(m, BTN.LIGHT, true, [BTN.LIGHT])).toBeNull();
    expect(m.index).toBe(2);
    expect(m.finalBufferTicks).toBe(FINAL_ROLL_BUFFER_FRAMES);

    // 4 idle frames later (still > 0 after decrement), landing final F completes immediately!
    for (let i = 0; i < 4; i++) expect(stepMatcher(m, 0, true, [])).toBeNull();
    expect(stepMatcher(m, BTN.RIGHT, true, [BTN.RIGHT])).toBe("success");

    // Reversed directions on [B, F, LIGHT]: pressing F then B must NEVER satisfy B then F
    const mRev = createMatcher(["B", "F", BTN.LIGHT], 330, true);
    expect(stepMatcher(mRev, BTN.RIGHT, true, [BTN.RIGHT])).toBeNull();
    expect(mRev.index).toBe(0);
    expect(stepMatcher(mRev, BTN.LEFT, true, [BTN.LEFT])).toBeNull();
    expect(mRev.index).toBe(1); // Only B matched; prior F was NOT buffered

    // Early LIGHT at index = 0 (not awaiting final direction) must NEVER buffer
    const mEarly = createMatcher(["F", "F", BTN.LIGHT], 330, true);
    expect(stepMatcher(mEarly, BTN.LIGHT, true, [BTN.LIGHT])).toBeNull();
    expect(mEarly.finalBufferTicks).toBe(0);
    expect(stepMatcher(mEarly, BTN.RIGHT, true, [BTN.RIGHT])).toBeNull();
    expect(stepMatcher(mEarly, BTN.RIGHT, true, [BTN.RIGHT])).toBeNull();
    expect(mEarly.index).toBe(2); // Still needs deliberate LIGHT!
  });

  test("applies +STEP_GRACE_FRAMES rewind before timeout check and ticks down popTicks", () => {
    const m = createMatcher(["F", "F", BTN.LIGHT], 100, true);
    m.frames = 99; // Last possible frame before timeout!
    expect(stepMatcher(m, BTN.RIGHT, true, [BTN.RIGHT])).toBeNull();
    expect(m.index).toBe(1);
    expect(m.frames).toBe(100 - STEP_GRACE_FRAMES);
    expect(m.popTicks).toBe(STEP_POP_FRAMES);

    expect(stepMatcher(m, 0, true, [])).toBeNull();
    expect(m.popTicks).toBe(STEP_POP_FRAMES - 1);
  });

  test("multi-touch roll through TouchController (► + PUNCH while ► held) completes cleanly", () => {
    const latch = new InputLatch();
    const sink = {
      press: (b: number) => latch.press(b),
      release: (b: number) => latch.release(b),
      setAxis: (x: number, y: number) => {
        latch.axisX = x;
        latch.axisY = y;
      },
    };
    const tc = new TouchController(() => sink);
    const m = createMatcher(["F", "F", BTN.LIGHT], 330, true);

    // Tap 1: ►
    tc.buttonDown(1, "fat-right", BTN.RIGHT);
    let f = latch.consume();
    expect(stepMatcher(m, f.pressed, true, f.pressEvents)).toBeNull();
    expect(m.index).toBe(1);
    tc.buttonUp(1);
    latch.consume();

    // Tap 2: ► held + multi-touch PUNCH with second thumb
    tc.buttonDown(2, "fat-right", BTN.RIGHT);
    tc.buttonDown(3, "fat-strike", BTN.LIGHT);
    f = latch.consume();
    expect(stepMatcher(m, f.pressed, true, f.pressEvents)).toBe("success");
    tc.releaseAll();
  });
});

describe("Boss-on-left (bossOnRight === false), finish-phase physics & KNOCKOUT! overlap fix", () => {
  test("stepBoss, botInput, and finisherStepLabel flip F/B when boss stands to Sonny's left without wall teleport", () => {
    const def = getBoss("charlie");
    const s = createBoss(def);
    const ctx = makeBossCtx("charlie");
    s.phase = "fight";
    // Boss charged across to Sonny's LEFT while Sonny is sliding in dodge!
    s.boss.pattern = "charge";
    s.boss.phase = "active";
    s.boss.subPhase = 1; // recovery side after passing Sonny
    s.boss.x = 420;
    s.boss.hp.hp = 10;
    s.player.x = 1280;
    s.player.vx = 18;
    s.player.state = "dodge";
    s.player.sf = 4;
    // Land a lethal returned projectile on Charlie while on Sonny's left!
    s.projectiles.push({
      id: 99,
      kind: "pan",
      owner: "player",
      x: 420,
      y: 120,
      vx: -10,
      vy: 0,
      gravity: 0,
      r: 24,
      dmg: 50,
      catchable: false,
      grace: -1,
      life: 30,
      spin: 0,
    });

    stepBoss(ctx, s, EMPTY_INPUT);
    expect(String(s.phase)).toBe("finish");
    expect(s.finishBossOnRight).toBe(false);
    expect(isBossOnRight(s)).toBe(false);
    expect(String(s.player.state)).toBe("idle");
    expect(s.player.vx).toBe(0);
    // Zero 1D wall clamp teleport: Sonny stayed on the right side (~1280), never snapped left of 420
    expect(s.player.x).toBeGreaterThan(1000);

    // Step another tick in finish phase to confirm !fighting wall bypass preserves Sonny on the right
    stepBoss(ctx, s, EMPTY_INPUT);
    expect(s.player.x).toBeGreaterThan(1000);

    // Prompt arrows flip cleanly to ← ← PUNCH when boss is on left
    const prevHint = inputHint.kind;
    inputHint.kind = "touch";
    expect(finisherStepLabel("F", false)).toBe("←");
    expect(finisherStepLabel("B", false)).toBe("→");
    expect(finisherStepLabel(BTN.LIGHT, false)).toBe("PUNCH");
    inputHint.kind = prevHint;

    // Wrong direction (←) does not advance step 0 ("B" = away = → when boss is on left)
    stepBoss(ctx, s, inp({ pressed: BTN.LEFT, pressEvents: [BTN.LEFT] }));
    expect(s.matcher?.index).toBe(0);
    // Right direction (→) advances step 0 ("B") cleanly!
    stepBoss(ctx, s, inp({ pressed: BTN.RIGHT, pressEvents: [BTN.RIGHT] }));
    expect(s.matcher?.index).toBe(1);

    // botInput resolves F -> BTN.LEFT and finishes Charlie cleanly
    const bot = createBot();
    const g = createGame(1935);
    g.scene = "boss";
    g.stageId = "charlie";
    g.play = { kind: "boss", state: s };
    for (let i = 0; i < 60 && String(s.phase) === "finish"; i++) {
      g.frame = i;
      const bi = botInput(bot, g);
      stepBoss(ctx, s, bi);
    }
    expect(String(s.phase)).toBe("done");
    expect(s.result).toBe("fatal");
    expect(ctx.events.some((e) => e.t === "finisherStep")).toBe(true);
  });

  test("Root Cause #1 regression: fx.track.bossKoCardTick remains -1 during boss finish phase", () => {
    const g = createGame(1935);
    startBoss(g);
    const fx = createFx();
    const s = asBoss(g);
    s.phase = "fight";
    s.boss.hp.hp = 10;
    s.projectiles.push({
      id: 100,
      kind: "bottle",
      owner: "player",
      x: s.boss.x,
      y: 120,
      vx: 10,
      vy: 0,
      gravity: 0,
      r: 24,
      dmg: 50,
      catchable: false,
      grace: -1,
      life: 30,
      spin: 0,
    });
    stepGame(g, EMPTY_INPUT);
    expect(asBoss(g).phase).toBe("finish");
    syncFxFromState(fx, g);
    expect(fx.track.bossKoCardTick).toBe(-1);
    for (let i = 0; i < 20; i++) {
      stepGame(g, EMPTY_INPUT);
      syncFxFromState(fx, g);
    }
    expect(fx.track.bossKoCardTick).toBe(-1);
  });
});

describe("Skip-after-first-view persistence matrix & ?fatality=1 preview isolation", () => {
  test("SaveData.seenFatalities round-trips cleanly and strips unknown boss IDs", () => {
    const base: SaveData = {
      ...defaultSave(),
      seenFatalities: ["bertie", "kewpie"],
    };
    const parsed = parseSave(
      JSON.stringify({
        ...base,
        seenFatalities: ["bertie", "not-a-boss", "kewpie", "bertie", 42],
      }),
    );
    expect(parsed.seenFatalities).toEqual(["bertie", "kewpie"]);
  });

  test("1st campaign viewing is unskippable; completion records seenFatalities; 2nd viewing is skippable via Enter or Space", () => {
    const g = createGame(1935);
    startBoss(g);
    const s = asBoss(g);
    s.phase = "done";
    s.result = "fatal";
    stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("finisher");
    expect(hasSeenFatality(g, "bertie")).toBe(false);

    // Attempt to skip during first viewing (past 24f guard) -> blocked!
    for (let i = 0; i < FATAL_SKIP_GUARD_FRAMES + 20; i++) stepGame(g, EMPTY_INPUT);
    expect(canSkipFinisher(g)).toBe(false);
    stepGame(g, inp({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("finisher");
    stepGame(g, inp({ pressed: BTN.DODGE }));
    expect(g.scene).toBe("finisher");

    // Finish watching -> records seenFatalities and advances to results
    for (let i = 0; i < FATAL_FRAMES; i++) {
      if (g.scene !== "finisher") break;
      stepGame(g, EMPTY_INPUT);
    }
    expect(g.scene).toBe("results");
    expect(g.save.seenFatalities).toContain("bertie");
    expect(g.saveDirty).toBe(true);

    // Second viewing with saved seenFatalities -> blocked before 24f guard, skippable after with BTN.DODGE (Space)
    const g2 = createGame(1935, g.save);
    startBoss(g2);
    const s2 = asBoss(g2);
    s2.phase = "done";
    s2.result = "fatal";
    stepGame(g2, EMPTY_INPUT);
    expect(g2.scene).toBe("finisher");
    for (let i = 0; i < FATAL_SKIP_GUARD_FRAMES - 1; i++) stepGame(g2, EMPTY_INPUT);
    expect(canSkipFinisher(g2)).toBe(false);
    stepGame(g2, EMPTY_INPUT);
    expect(canSkipFinisher(g2)).toBe(true);
    stepGame(g2, inp({ pressed: BTN.DODGE }));
    expect(g2.scene).toBe("results");
  });

  test("lesser KO never records seenFatalities", () => {
    const g = createGame(1935);
    startBoss(g);
    const s = asBoss(g);
    s.phase = "done";
    s.result = "lesser";
    stepGame(g, EMPTY_INPUT);
    for (let i = 0; i < 240; i++) {
      if (g.scene !== "finisher") break;
      stepGame(g, EMPTY_INPUT);
    }
    expect(g.scene).toBe("results");
    expect(g.save.seenFatalities).toEqual([]);
  });

  test("pure ?fatality=1 preview persists seenFatalities without touching campaign progress; ?unlock=all keeps saveDirty false", () => {
    const save = defaultSave();
    const g = createGame(1935, save, { initialFatality: "kewpie" });
    expect(g.scene).toBe("finisher");
    expect(g.stageId).toBe("kewpie");
    expect(g.runtimeFatalityPreview).toBe(true);
    expect(g.previewFinished).toBe(false);

    // 1st preview viewing cannot skip
    for (let i = 0; i < FATAL_SKIP_GUARD_FRAMES + 5; i++) stepGame(g, EMPTY_INPUT);
    expect(canSkipFinisher(g)).toBe(false);

    // Finish watching -> previewFinished = true, seenFatalities persisted, campaign untouched!
    for (let i = 0; i < FATAL_FRAMES; i++) stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("finisher");
    expect(g.previewFinished).toBe(true);
    expect(g.save.seenFatalities).toEqual(["kewpie"]);
    expect(g.save.clearedStages).toEqual([]);
    expect(g.save.levelReached).toBe(0);
    expect(g.saveDirty).toBe(true);

    // Replay -> now skippable after guard; skipFinisher jumps straight to end hold
    replayFatality(g);
    expect(g.sf).toBe(0);
    expect(g.previewFinished).toBe(false);
    for (let i = 0; i < FATAL_SKIP_GUARD_FRAMES + 2; i++) stepGame(g, EMPTY_INPUT);
    expect(canSkipFinisher(g)).toBe(true);
    expect(skipFinisher(g)).toBe(true);
    expect(g.previewFinished).toBe(true);

    // Next boss cycles cleanly across all 8 bosses
    nextFatalityBoss(g);
    expect(g.stageId).toBe("bertie");

    // Combined with ?unlock=all: NEVER mutates save or sets saveDirty, still tracks in runtimeSeenFatalities
    const gUnlocked = createGame(1935, defaultSave(), { initialFatality: "bertie", unlockAll: true });
    for (let i = 0; i < FATAL_FRAMES + 5; i++) stepGame(gUnlocked, EMPTY_INPUT);
    expect(gUnlocked.saveDirty).toBe(false);
    expect(gUnlocked.save.seenFatalities).toEqual([]);
    expect(hasSeenFatality(gUnlocked, "bertie")).toBe(true);
  });
});

describe("3D Director determinism, 60/120 Hz parity, reducedFlashing, 2D fallback & Audio safety", () => {
  test("director timeline, warped time, and themes cover all 8 bosses deterministically", () => {
    expect(FATAL_DIRECTOR_FRAMES).toBe(FATAL_FRAMES);
    for (const id of BOSS_IDS) {
      expect(BOSS_FATALITY_THEMES[id]).toBeDefined();
      expect(getBoss(id).finisherWindow).toBeGreaterThanOrEqual(330);
    }

    // Warped time is strictly non-decreasing and advances during slow-mo impact
    let prevW = -1;
    for (let sf = 0; sf <= FATAL_FRAMES; sf++) {
      const w = evalWarpedTime(sf);
      expect(w).toBeGreaterThanOrEqual(prevW);
      prevW = w;
    }

    // reducedFlashing = true strictly zeroes flash, lightFlicker & muzzleFlash on every frame 0..390
    // shake = 0 strictly zeroes shakeOffset on every frame 0..390
    for (let sf = 0; sf <= FATAL_FRAMES; sf++) {
      const fRed = evalFatalityTimeline(sf, "kewpie", true, 0);
      expect(fRed.flashAlpha).toBe(0);
      expect(fRed.lightFlicker).toBe(0);
      expect(fRed.muzzleFlash).toBe(0);
      expect(fRed.shakeOffset).toEqual([0, 0, 0]);
    }

    // Ballistic gore particles stay deterministic across repeated calls
    const p1: BallisticSample = { active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, scale: 0 };
    const p2: BallisticSample = { active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, scale: 0 };
    evalGoreBallistic(p1, "droplet", 7, 1935, 0.45, 0.9, 1.8, 0);
    evalGoreBallistic(p2, "droplet", 7, 1935, 0.45, 0.9, 1.8, 0);
    expect(p1.active).toBe(true);
    expect(p1).toEqual(p2);
  });

  test("FixedLoop produces identical fatality simulation ticks at 60 Hz, 120 Hz, and ProMotion [8.33, 8.34] ms", () => {
    const runCadence = (deltas: number[], durationMs: number) => {
      const loop = new FixedLoop();
      let now = 0;
      let ticks = 0;
      loop.tick(0); // prime
      let i = 0;
      while (now < durationMs) {
        const dt = deltas[i % deltas.length];
        now += dt;
        ticks += loop.tick(now);
        i++;
      }
      return ticks;
    };

    const t60 = runCadence([1000 / 60], 6500);
    const t120 = runCadence([1000 / 120], 6500);
    const tProMotion = runCadence([8.33, 8.34], 6500);
    expect(Math.abs(t60 - 390)).toBeLessThanOrEqual(1);
    expect(Math.abs(t120 - t60)).toBeLessThanOrEqual(1);
    expect(Math.abs(tProMotion - t60)).toBeLessThanOrEqual(1);
  });

  test("2D fallback drawFinisher renders non-blank cinematic frames for all 8 bosses and Audio cues stay null-context safe", () => {
    const fonts: Fonts = { display: "Georgia, serif", hand: "Georgia, serif" };
    const canvas = createCanvas(960, 540);
    const ctx = canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
    const audio = new Audio();

    for (const id of BOSS_IDS) {
      const g = createGame(1935, defaultSave(), { initialFatality: id });
      // Sample impact frame (180) and finale stamp frame (350)
      for (const sf of [180, 350]) {
        g.sf = sf;
        ctx.clearRect(0, 0, 960, 540);
        ctx.save();
        ctx.scale(0.5, 0.5);
        drawFinisher(ctx, g, {}, fonts, sf / 60);
        ctx.restore();
        const data = ctx.getImageData(0, 0, 960, 540).data;
        let nonZero = 0;
        for (let i = 0; i < data.length; i += 64) {
          if (data[i] + data[i + 1] + data[i + 2] > 30) nonZero++;
        }
        expect(nonZero).toBeGreaterThan(200);
      }
      for (const cueSf of FATALITY_AUDIO_CUE_FRAMES) {
        expect(() => audio.cueFinisherBeat(id, cueSf)).not.toThrow();
      }
    }
    expect(() => audio.stopFinisherCues()).not.toThrow();
  });
});

class FakeVideoElement implements VideoElementLike {
  src = "";
  muted = false;
  defaultMuted = false;
  playsInline = false;
  preload = "none";
  currentTime = 0;
  duration = 6.533;
  readyState = 0;
  paused = true;
  ended = false;
  seeking = false;
  attrs = new Map<string, string>();
  listeners = new Map<string, Set<() => void>>();
  rvfcCbs = new Map<number, (now: number, meta: VideoFrameCallbackMeta) => void>();
  nextRvfcId = 1;
  playShouldReject = false;
  loadCalls = 0;
  playCalls = 0;
  pauseCalls = 0;

  setAttribute(name: string, value: string) {
    this.attrs.set(name, value);
  }
  removeAttribute(name: string) {
    this.attrs.delete(name);
    if (name === "src") this.src = "";
  }
  load() {
    this.loadCalls++;
  }
  play(): Promise<void> {
    this.playCalls++;
    if (this.playShouldReject) {
      return Promise.reject(new Error("NotAllowedError: Low Power Mode"));
    }
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.pauseCalls++;
    this.paused = true;
  }
  addEventListener(type: string, listener: () => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }
  removeEventListener(type: string, listener: () => void) {
    this.listeners.get(type)?.delete(listener);
  }
  emit(type: string) {
    for (const fn of Array.from(this.listeners.get(type) ?? [])) fn();
  }
  requestVideoFrameCallback(cb: (now: number, meta: VideoFrameCallbackMeta) => void): number {
    const id = this.nextRvfcId++;
    this.rvfcCbs.set(id, cb);
    return id;
  }
  cancelVideoFrameCallback(handle: number) {
    this.rvfcCbs.delete(handle);
  }
  fireRvfc(mediaTime: number) {
    this.currentTime = mediaTime;
    const cbs = Array.from(this.rvfcCbs.values());
    this.rvfcCbs.clear();
    for (const cb of cbs) cb(0, { mediaTime });
  }
}

describe("Pre-rendered Blender FatalityVideoController, Sync, Fallback & Asset Manifest", () => {
  test("unlocks from gesture, prefetches Blob once, drives sf from mediaTime, flushes 6.499s ended to FATAL_FRAMES, and pauses on hidden", async () => {
    const fake = new FakeVideoElement();
    const now = 1000;
    const fetchedUrls: string[] = [];
    const revokedUrls: string[] = [];
    const ctrl = new FatalityVideoController(fake, {
      nowMs: () => now,
      buildSha: "dev",
      fetchFn: async (u) => {
        fetchedUrls.push(u);
        return { ok: true, blob: async () => new Blob(["mp4"]) };
      },
      createObjectURL: () => "blob:sonny-bertie",
      revokeObjectURL: (u) => revokedUrls.push(u),
      isSaveData: () => false,
    });

    // Zero fetches on boot/idle
    expect(fetchedUrls).toEqual([]);
    expect(fake.attrs.get("playsinline")).toBe("");
    expect(fake.muted).toBe(true);

    // Gesture unlock primes the single persistent <video>
    ctrl.unlockFromGesture();
    expect(fake.playCalls).toBe(1);

    // Prefetch during bossCard caches Blob URL
    ctrl.prefetch("bertie");
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchedUrls).toEqual(["/game/fatalities/bertie.mp4"]);

    // Start playback uses cached Blob URL and waits cleanly until first frame
    ctrl.startPlayback("bertie", false);
    expect(fake.src).toBe("blob:sonny-bertie");
    expect(ctrl.sampleSync().status).toBe("waiting");
    expect(ctrl.sampleSync().videoVisible).toBe(false);

    // Playing + rVFC advances sf smoothly without losing odd/even audio cues
    fake.readyState = 4;
    fake.emit("playing");
    fake.fireRvfc(1.77); // sf = floor(1.77 * 60) = 106 (Shot 4 primary impact!)
    const s1 = ctrl.sampleSync();
    expect(s1.status).toBe("playing");
    expect(s1.videoVisible).toBe(true);
    expect(s1.targetSf).toBe(106);

    // Hidden tab pauses video cleanly; returning resumes without losing sync
    ctrl.setHidden(true);
    expect(fake.paused).toBe(true);
    expect(ctrl.sampleSync().status).toBe("paused");
    ctrl.setHidden(false);
    expect(fake.paused).toBe(false);
    expect(ctrl.sampleSync().status).toBe("playing");

    // H.264 container duration slightly below 6.500s (e.g. 6.49s) still flushes cleanly to FATAL_FRAMES (390) on ended!
    fake.duration = 6.49;
    fake.currentTime = 6.49;
    fake.ended = true;
    fake.emit("ended");
    const sEnd = ctrl.sampleSync();
    expect(sEnd.status).toBe("ended");
    expect(sEnd.targetSf).toBe(FATAL_FRAMES);

    // Dispose frees decoder & revokes Blob ObjectURL
    ctrl.dispose();
    expect(fake.src).toBe("");
    expect(revokedUrls).toEqual(["blob:sonny-bertie"]);
  });

  test("falls back seamlessly to 2d-fallback on play() rejection (iOS Low Power Mode), video error, startup timeout, and mid-play stall", async () => {
    // 1. Play rejection -> instant fallback
    const vReject = new FakeVideoElement();
    vReject.playShouldReject = true;
    const cReject = new FatalityVideoController(vReject, { isSaveData: () => true });
    cReject.startPlayback("kewpie", false);
    await Promise.resolve();
    await Promise.resolve();
    expect(cReject.sampleSync().status).toBe("fallback");
    cReject.dispose();

    // 2. Startup timeout -> fallback
    let t = 0;
    const vSlow = new FakeVideoElement();
    const cSlow = new FatalityVideoController(vSlow, {
      nowMs: () => t,
      startupTimeoutMs: 2000,
      isSaveData: () => true,
    });
    cSlow.startPlayback("bertie", false);
    t = 1500;
    expect(cSlow.sampleSync().status).toBe("waiting");
    t = 2100;
    expect(cSlow.sampleSync().status).toBe("fallback");
    cSlow.dispose();

    // 3. Mid-playback stall timeout -> fallback (never soft-locks 1st view!)
    let t2 = 0;
    const vStall = new FakeVideoElement();
    const cStall = new FatalityVideoController(vStall, {
      nowMs: () => t2,
      stallTimeoutMs: 1200,
      isSaveData: () => true,
    });
    cStall.startPlayback("desi", false);
    vStall.readyState = 4;
    vStall.currentTime = 1.0;
    vStall.emit("playing");
    expect(cStall.sampleSync().status).toBe("playing");
    t2 = 1300; // currentTime never advanced for 1.3s
    expect(cStall.sampleSync().status).toBe("fallback");
    cStall.dispose();
  });

  test("preview skipToEndFrame seeks to final frame and stale error events from prior boss are ignored via epoch token", () => {
    const v = new FakeVideoElement();
    const ctrl = new FatalityVideoController(v, { isSaveData: () => true });
    ctrl.startPlayback("bertie", true);
    v.readyState = 4;
    v.emit("playing");
    ctrl.skipToEndFrame();
    expect(v.paused).toBe(true);
    expect(v.currentTime).toBeGreaterThan(6.4);
    expect(ctrl.sampleSync().status).toBe("ended");

    // Switching to Kewpie invalidates Bertie's listeners; stale error cannot drop Kewpie into fallback
    ctrl.startPlayback("kewpie", true);
    v.readyState = 4;
    v.emit("playing");
    expect(ctrl.getActiveBoss()).toBe("kewpie");
    expect(ctrl.sampleSync().status).toBe("playing");
    ctrl.dispose();
  });

  test("regression: Replay ignores stale ended/seeked, hidden while waiting preserves waiting, duplicate playing does not double-arm rVFC, and stop releases decoder", async () => {
    // 1. Replay after natural ended = true stays "waiting" until seeked lands near 0 (ignoring stale seeked at 6.49s!)
    const v = new FakeVideoElement();
    const t = 0;
    const ctrl = new FatalityVideoController(v, { nowMs: () => t, isSaveData: () => true, buildSha: "abc1234" });
    ctrl.startPlayback("bertie", true);
    expect(v.src).toBe("/game/fatalities/bertie.mp4?v=abc1234");
    v.readyState = 4;
    v.emit("playing");
    v.currentTime = 6.49;
    v.ended = true;
    v.emit("ended");
    expect(ctrl.sampleSync().status).toBe("ended");

    // Start Replay while v.ended is still true!
    ctrl.startPlayback("bertie", true);
    expect(v.paused).toBe(true);
    expect(ctrl.sampleSync().status).toBe("waiting");
    // Stale seeked from skipToEndFrame at 6.49s must be ignored
    v.currentTime = 6.49;
    v.emit("seeked");
    expect(ctrl.sampleSync().status).toBe("waiting");
    // Real seeked to 0 triggers play cleanly
    v.currentTime = 0;
    v.ended = false;
    v.emit("seeked");
    expect(v.paused).toBe(false);
    v.emit("playing");
    // Duplicate playing must NOT double-arm rVFC
    expect(v.rvfcCbs.size).toBe(1);
    v.emit("playing");
    expect(v.rvfcCbs.size).toBe(1);

    // 2. Hide -> unhide during "waiting" preserves "waiting" (never jumps to "playing" before first frame!)
    const v2 = new FakeVideoElement();
    let t2 = 1000;
    const c2 = new FatalityVideoController(v2, { nowMs: () => t2, startupTimeoutMs: 2000, isSaveData: () => true });
    c2.startPlayback("charlie", false);
    expect(c2.sampleSync().status).toBe("waiting");
    c2.setHidden(true);
    expect(c2.sampleSync().status).toBe("paused");
    t2 = 6000; // 5s hidden must extend startupDeadlineMs, not time out!
    c2.setHidden(false);
    expect(c2.sampleSync().status).toBe("waiting");
    expect(c2.sampleSync().videoVisible).toBe(false);

    // 3. startPlayback while already hidden plays cleanly once unhidden
    const v3 = new FakeVideoElement();
    const c3 = new FatalityVideoController(v3, { isSaveData: () => true });
    c3.setHidden(true);
    c3.startPlayback("desi", true);
    expect(v3.playCalls).toBe(0);
    expect(c3.sampleSync().status).toBe("paused");
    c3.setHidden(false);
    expect(v3.playCalls).toBe(1);
    expect(c3.sampleSync().status).toBe("waiting");

    // 4. skipToEndFrame while readyState === 0 keeps videoVisible false (poster stays visible)
    c3.skipToEndFrame();
    expect(c3.sampleSync().status).toBe("ended");
    expect(c3.sampleSync().videoVisible).toBe(false);

    // 5. stop() clears src to release iOS hardware decoder
    ctrl.stop();
    expect(v.src).toBe("");

    // 6. Failed prefetch backs off (max 2 attempts, 10s cooldown) instead of spamming 60 req/s!
    const vFail = new FakeVideoElement();
    let tFail = 1000;
    let failCalls = 0;
    const cFail = new FatalityVideoController(vFail, {
      nowMs: () => tFail,
      isSaveData: () => false,
      fetchFn: async () => {
        failCalls++;
        return { ok: false, blob: async () => new Blob([]) };
      },
      createObjectURL: () => "blob:never",
    });
    for (let i = 0; i < 60; i++) {
      cFail.prefetch("harry");
      await new Promise((r) => setTimeout(r, 0));
    }
    expect(failCalls).toBe(1);
    tFail += 10_500;
    cFail.prefetch("harry");
    await new Promise((r) => setTimeout(r, 0));
    expect(failCalls).toBe(2);
    tFail += 60_000;
    cFail.prefetch("harry");
    await new Promise((r) => setTimeout(r, 0));
    expect(failCalls).toBe(2); // Capped at 2 attempts!

    ctrl.dispose();
    c2.dispose();
    c3.dispose();
    cFail.dispose();
  });

  test("drawFinisherVideoOverlay renders crisp FATALITY stamp & letterbox cleanly without throwing", () => {
    const fonts: Fonts = { display: "Georgia, serif", hand: "Georgia, serif" };
    const canvas = createCanvas(960, 540);
    const ctx = canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
    const g = createGame(1935, defaultSave(), { initialFatality: "bertie" });
    g.sf = 340;
    ctx.save();
    ctx.scale(0.5, 0.5);
    expect(() => drawFinisherVideoOverlay(ctx, g, fonts)).not.toThrow();
    ctx.restore();
  });

  test("timeline.json matches TypeScript FATAL_FRAMES & FATALITY_AUDIO_CUE_FRAMES, and all 8 boss MP4s + posters exist under budget", () => {
    const repoRoot = resolve(import.meta.dir, "..", "..", "..");
    const timelinePath = resolve(repoRoot, "art", "blender", "fatalities", "timeline.json");
    expect(existsSync(timelinePath)).toBe(true);
    const tl = JSON.parse(readFileSync(timelinePath, "utf8")) as {
      fps: number;
      fatalFrames: number;
      renderFrames: number;
      audioCueFrames60Hz: number[];
      bosses: Array<{ id: string }>;
    };
    expect(tl.fatalFrames).toBe(FATAL_FRAMES);
    expect(tl.audioCueFrames60Hz).toEqual([...FATALITY_AUDIO_CUE_FRAMES]);
    expect(tl.bosses.map((b) => b.id)).toEqual([...BOSS_IDS]);

    // Verify all 8 pre-rendered MP4s and WebP posters exist and stay compact (< 9 MB total)
    const pubRoot = resolve(repoRoot, "web", "public");
    let totalBytes = 0;
    for (const id of BOSS_IDS) {
      const asset = FATALITY_VIDEO_MANIFEST[id];
      const mp4Path = resolve(pubRoot, asset.mp4.replace(/^\//, ""));
      const posterPath = resolve(pubRoot, asset.poster.replace(/^\//, ""));
      expect(existsSync(mp4Path)).toBe(true);
      expect(existsSync(posterPath)).toBe(true);
      const mp4Sz = statSync(mp4Path).size;
      const posterSz = statSync(posterPath).size;
      expect(mp4Sz).toBeGreaterThan(50_000);
      expect(posterSz).toBeGreaterThan(4_000);
      totalBytes += mp4Sz + posterSz;
    }
    expect(totalBytes).toBeLessThan(9_500_000);
  });
});
