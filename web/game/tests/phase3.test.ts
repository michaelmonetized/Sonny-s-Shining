import { createCanvas } from "@napi-rs/canvas";
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { BTN, EMPTY_INPUT, InputLatch, type InputFrame } from "../core/input";
import { hashState } from "../core/math";
import { ALL_BOSSES, getBoss } from "../data/bosses";
import { CAMPAIGN } from "../data/campaign";
import { ENEMIES } from "../data/enemies";
import { CORE_ASSETS, type Assets } from "../engine/assets";
import { Audio, resolveSceneAudio } from "../engine/audio";
import {
  ALL_AUDIO_IDS,
  ALL_MUSIC_IDS,
  ALL_STINGER_IDS,
  clampLoopBounds,
  CORE_AUDIO_IDS,
  LUCY_GIGGLES,
  MUSIC_BY_STAGE,
  MUSIC_MANIFEST,
  STAGE_AUDIO_IDS,
  STINGER_BY_BOSS,
} from "../engine/audioManifest";
import { DeviceSourceTracker } from "../engine/devices";
import { TouchController } from "../engine/touchController";
import { createBoss, stepBoss, TRANSFORM_FRAMES, type BossCtx } from "../logic/boss";
import { createGame, startBoss, startChase, startLabyrinth, startRoom, stepGame, type Scene } from "../logic/game";
import { checkpointForKind, defaultSave, loadSave, parseSave, serializeSave, writeSave } from "../logic/save";
import { createScore } from "../logic/score";
import { drawGame } from "../render/draw";
import { createFx, fxEvent, MAX_FX_PARTS, stepFx } from "../render/fx";

const input = (p: Partial<InputFrame>): InputFrame => ({ ...EMPTY_INPUT, ...p });

/* ----------------------------------------------------------- fake WebAudio for headless DI tests */

interface MockSource {
  id?: string;
  buffer: AudioBuffer | null;
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  playbackRate: { value: number };
  started: boolean;
  stopped: boolean;
  disconnected: boolean;
  onended: (() => void) | null;
  connect: () => void;
  disconnect: () => void;
  start: (when?: number, offset?: number) => void;
  stop: (when?: number) => void;
}

function makeFakeAudioEnv() {
  const sources: MockSource[] = [];
  const oscillators: Array<{ started: boolean; stopped: boolean }> = [];
  let state: AudioContextState = "running";
  let closed = false;
  let decodeShouldFail = false;

  const makeParam = (init = 1) => {
    const p = {
      value: init,
      cancelScheduledValues: () => undefined,
      setValueAtTime: (v: number) => {
        p.value = v;
      },
      linearRampToValueAtTime: (v: number) => {
        p.value = v;
      },
      exponentialRampToValueAtTime: (v: number) => {
        p.value = v;
      },
    };
    return p;
  };

  const ctx = {
    get state() {
      return state;
    },
    currentTime: 1.0,
    sampleRate: 48_000,
    destination: {},
    onstatechange: null as (() => void) | null,
    createGain: () => ({
      gain: makeParam(1),
      connect: () => undefined,
      disconnect: () => undefined,
    }),
    createDynamicsCompressor: () => ({
      threshold: makeParam(-3),
      knee: makeParam(6),
      ratio: makeParam(8),
      attack: makeParam(0.003),
      release: makeParam(0.12),
      connect: () => undefined,
      disconnect: () => undefined,
    }),
    createBiquadFilter: () => ({
      type: "bandpass",
      frequency: makeParam(1000),
      Q: makeParam(1),
      connect: () => undefined,
      disconnect: () => undefined,
    }),
    createBuffer: (_ch: number, len: number, sr: number) => ({
      duration: len / sr,
      length: len,
      sampleRate: sr,
      numberOfChannels: 1,
      getChannelData: () => new Float32Array(len),
    }),
    createOscillator: () => {
      const o = {
        type: "sine",
        frequency: makeParam(440),
        started: false,
        stopped: false,
        onended: null as (() => void) | null,
        connect: () => undefined,
        disconnect: () => undefined,
        start: () => {
          o.started = true;
        },
        stop: () => {
          o.stopped = true;
        },
      };
      oscillators.push(o);
      return o;
    },
    createBufferSource: () => {
      const s: MockSource = {
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        playbackRate: { value: 1 },
        started: false,
        stopped: false,
        disconnected: false,
        onended: null,
        connect: () => undefined,
        disconnect: () => {
          s.disconnected = true;
        },
        start: () => {
          s.started = true;
        },
        stop: () => {
          s.stopped = true;
        },
      };
      sources.push(s);
      return s;
    },
    decodeAudioData: async () => {
      if (decodeShouldFail) throw "WebKit decode failure";
      if (closed) throw new Error("closed");
      return { duration: 12.2 } as unknown as AudioBuffer;
    },
    resume: async () => {
      if (!closed) state = "running";
    },
    suspend: async () => {
      if (!closed) state = "suspended";
    },
    close: async () => {
      closed = true;
      state = "closed";
    },
  };

  return {
    ctx: ctx as unknown as AudioContext,
    sources,
    oscillators,
    setState(next: AudioContextState) {
      state = next;
      ctx.onstatechange?.();
    },
    setDecodeFail(v: boolean) {
      decodeShouldFail = v;
    },
    isClosed: () => closed,
  };
}

describe("Phase 2 Verification Fixes — InputLatch, DeviceSourceTracker & TouchController", () => {
  test("InputLatch.releaseAll() clears pressedLatch, releasedLatch, tapped, down, and axes", () => {
    const l = new InputLatch();
    l.press(BTN.CONFIRM | BTN.LIGHT);
    l.release(BTN.LIGHT);
    l.axisX = 0.8;
    l.axisY = -0.7;
    l.releaseAll();
    const f = l.consume();
    expect(f.pressed).toBe(0);
    expect(f.released).toBe(0);
    expect(f.held).toBe(0);
    expect(f.mx).toBe(0);
    expect(f.my).toBe(0);
  });

  test("DeviceSourceTracker handles multi-key/mouse/gamepad aliases and suppresses held gamepad bits across releaseAll()", () => {
    const latch = new InputLatch();
    const tracker = new DeviceSourceTracker(latch);

    // Hold both KeyW and ArrowUp -> releasing ArrowUp keeps BTN.UP held
    tracker.sourceDown("key:KeyW", BTN.UP);
    tracker.sourceDown("key:ArrowUp", BTN.UP);
    expect(latch.consume().held & BTN.UP).toBeTruthy();

    tracker.sourceUp("key:ArrowUp");
    const afterOneUp = latch.consume();
    expect(afterOneUp.held & BTN.UP).toBeTruthy();
    expect(afterOneUp.released & BTN.UP).toBe(0);

    tracker.sourceUp("key:KeyW");
    const afterBothUp = latch.consume();
    expect(afterBothUp.held & BTN.UP).toBe(0);
    expect(afterBothUp.released & BTN.UP).toBeTruthy();

    // Gamepad + keyboard alias: releasing gamepad keeps keyboard alias held
    tracker.sourceDown("key:KeyJ", BTN.LIGHT);
    tracker.setGamepadMask(BTN.LIGHT | BTN.CONFIRM);
    latch.consume();
    tracker.setGamepadMask(0);
    const afterPadUp = latch.consume();
    expect(afterPadUp.held & BTN.LIGHT).toBeTruthy();
    expect(afterPadUp.released & BTN.CONFIRM).toBeTruthy();

    // releaseAll() clears keyboard sources AND suppresses physically-held gamepad bits until physically released
    tracker.setGamepadMask(BTN.CONFIRM);
    latch.consume();
    tracker.releaseAll();
    expect(latch.consume().held).toBe(0);

    // Next gamepad poll with BTN.CONFIRM STILL physically held must NOT emit a phantom press edge!
    tracker.setGamepadMask(BTN.CONFIRM);
    const whileStillHeld = latch.consume();
    expect(whileStillHeld.pressed).toBe(0);
    expect(whileStillHeld.held).toBe(0);

    // Once physically released and pressed again, edge fires cleanly
    tracker.setGamepadMask(0);
    latch.consume();
    tracker.setGamepadMask(BTN.CONFIRM);
    expect(latch.consume().pressed & BTN.CONFIRM).toBeTruthy();
  });

  test("TouchController isolates stick release from held TOWEL/BRAKE, resolves shared BTN.DOWN, ignores 2nd stick finger, supports chevron tap", () => {
    const latch = new InputLatch();
    const events: string[] = [];
    const ctrl = new TouchController(() => ({
      press: (b) => {
        events.push(`p:${b}`);
        if (b !== 0) latch.press(b);
      },
      release: (b) => {
        events.push(`r:${b}`);
        if (b !== 0) latch.release(b);
      },
      setAxis: (x, y) => {
        latch.axisX = x;
        latch.axisY = y;
      },
    }));

    // 1. Center-anchored chevron tap on stickDown immediately presses BTN.UP (menu nav works!)
    const tap = ctrl.stickDown(1, 100, 40, 100, 100, 60);
    expect(tap).not.toBeNull();
    expect(tap!.ay).toBeLessThan(-0.9);
    const fTap = latch.consume();
    expect(fTap.pressed & BTN.UP).toBeTruthy();
    expect(events[0]).toBe("p:0"); // still dismisses start gate

    // 2. Secondary finger attempting to hijack stick is ignored
    expect(ctrl.stickDown(2, 100, 160, 100, 100, 60)).toBeNull();
    expect(latch.consume().held & BTN.UP).toBeTruthy();

    // 3. Hold TOWEL while lifting movement stick -> TOWEL stays held!
    ctrl.buttonDown(10, "towel", BTN.TOWEL);
    latch.consume();
    expect(ctrl.stickUp(1)).toBe(true);
    const afterStickUp = latch.consume();
    expect(afterStickUp.held & BTN.TOWEL).toBeTruthy();
    expect(afterStickUp.released & BTN.UP).toBeTruthy();
    expect(ctrl.getPressedIds().has("towel")).toBe(true);
    ctrl.buttonUp(10);
    latch.consume();

    // 4. Shared BTN.DOWN (Chase BRAKE + stick DOWN): lifting stick DOWN must NOT cancel BRAKE!
    ctrl.buttonDown(20, "brake", BTN.DOWN);
    ctrl.stickDown(3, 100, 160, 100, 100, 60);
    latch.consume();
    ctrl.stickUp(3);
    const afterStickDownUp = latch.consume();
    expect(afterStickDownUp.held & BTN.DOWN).toBeTruthy();
    expect(afterStickDownUp.released & BTN.DOWN).toBe(0);

    // 5. releaseAll() releases BRAKE + PAUSE cleanly
    ctrl.buttonDown(21, "pause", BTN.PAUSE);
    latch.consume();
    ctrl.releaseAll();
    const afterAll = latch.consume();
    expect(afterAll.held).toBe(0);
    expect(ctrl.getPressedIds().size).toBe(0);
  });
});

describe("Phase 2 Verification Fixes — settings.extra, ?unlock=all isolation, Chase FxSpace & Kewpie Form 2 replay", () => {
  test("nested settings.extra round-trips flattened through parseSave/serializeSave/writeSave and survives non-object settings", () => {
    const raw = JSON.stringify({
      version: 1,
      currentStage: 2,
      checkpoint: "boss",
      clearedStages: ["bertie", "charlie"],
      settings: {
        volume: 0.6,
        muted: false,
        shake: 1,
        reducedFlashing: false,
        futureMusicMix: 0.75,
        touchLayout: "compact",
      },
    });
    const parsed = parseSave(raw);
    expect(parsed.checkpoint).toBe("boss"); // level stage keeps "boss" checkpoint intact
    expect(parsed.settings.extra).toEqual({ futureMusicMix: 0.75, touchLayout: "compact" });

    // Round-trip through writeSave / loadSave must flatten nested settings keys in place (not nested under settings.extra!)
    const store = new Map<string, string>();
    const kv = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    writeSave(kv, parsed);
    const writtenObj = JSON.parse(store.get("sonnys-shining/save/v1")!) as { settings: Record<string, unknown> };
    expect(writtenObj.settings.futureMusicMix).toBe(0.75);
    expect(writtenObj.settings.touchLayout).toBe("compact");
    expect(writtenObj.settings.extra).toBeUndefined();
    expect(loadSave(kv)).toEqual(parsed);

    // Non-object settings does not crash and known settings override conflicting extra keys
    expect(parseSave(JSON.stringify({ settings: "broken" })).settings.volume).toBe(defaultSave().settings.volume);
    expect(checkpointForKind("level")).toBe("room");
    expect(checkpointForKind("chase")).toBe("chase");
    expect(checkpointForKind("labyrinth")).toBe("labyrinth");
  });

  test("?unlock=all never mutates save or sets saveDirty across Tippi clear (Launcher), Chase clear, and Labyrinth completion", () => {
    const baseSave = defaultSave();
    baseSave.bestScore = 1500;
    const beforeJson = serializeSave(baseSave);

    // 1. Clear Level 4 Tippi (which unlocks Ball Launcher at runtime)
    const gTippi = createGame(33, parseSave(beforeJson), { unlockAll: true });
    gTippi.stageIndex = 3;
    gTippi.stageId = "tippi";
    startBoss(gTippi);
    if (gTippi.play?.kind === "boss") {
      gTippi.play.state.phase = "done";
      gTippi.play.state.result = "fatal";
    }
    stepGame(gTippi, EMPTY_INPUT);
    expect(gTippi.scene).toBe("finisher");
    expect(gTippi.launcher.unlocked).toBe(true); // runtime unlock works
    expect(gTippi.save.unlockedLauncher).toBe(false); // persisted save untouched!
    expect(gTippi.saveDirty).toBe(false);
    expect(serializeSave(gTippi.save)).toBe(beforeJson);

    // 2. Clear Bonus Chase
    const gChase = createGame(44, parseSave(beforeJson), { unlockAll: true });
    gChase.stageIndex = 5;
    gChase.stageId = "chase";
    startChase(gChase, 0);
    if (gChase.play?.kind === "chase") {
      gChase.play.state.checkpoint = 2;
      gChase.play.state.done = true;
    }
    stepGame(gChase, EMPTY_INPUT);
    expect(gChase.scene).toBe("results");
    expect(gChase.saveDirty).toBe(false);
    expect(serializeSave(gChase.save)).toBe(beforeJson);

    // 3. Complete Labyrinth -> Dawn Ending
    const gLab = createGame(55, parseSave(beforeJson), { unlockAll: true });
    gLab.stageIndex = 9;
    gLab.stageId = "labyrinth";
    startLabyrinth(gLab);
    if (gLab.play?.kind === "labyrinth") gLab.play.state.done = true;
    stepGame(gLab, EMPTY_INPUT);
    expect(gLab.scene).toBe("ending");
    expect(gLab.save.completedCampaign).toBe(false);
    expect(gLab.saveDirty).toBe(false);
    expect(serializeSave(gLab.save)).toBe(beforeJson);
  });

  test("Kewpie Form 1 -> Form 2 deterministic boss replay explicitly reaches form === 1 with identical state hash", () => {
    const runKewpie = () => {
      const def = getBoss("kewpie");
      const s = createBoss(def);
      const ctx: BossCtx = {
        def,
        rng: { rng: 1935 },
        score: createScore(),
        events: [],
        launcher: { unlocked: true, charge: 0, shots: 3, cooldown: 0 },
      };
      s.phase = "fight";
      // Position near threshold so recorded inputs drive Form 1 -> Form 2 transform -> Form 2 patterns
      s.boss.hp.hp = Math.ceil(def.hp * def.enrageAt) + 12;
      let sawForm1 = false;
      for (let f = 0; f < TRANSFORM_FRAMES + 180; f++) {
        const inp = f === 5 ? input({ pressed: BTN.SPECIAL, held: BTN.SPECIAL }) : f % 60 === 20 ? input({ held: BTN.LEFT, mx: -1 }) : EMPTY_INPUT;
        stepBoss(ctx, s, inp);
        if (s.boss.form === 1) sawForm1 = true;
      }
      return { s, sawForm1 };
    };

    const a = runKewpie();
    const b = runKewpie();
    expect(a.sawForm1).toBe(true);
    expect(a.s.boss.form).toBe(1);
    expect(a.s.boss.phase).not.toBe("transform");
    expect(hashState(b.s)).toBe(hashState(a.s));
  });

  test("Chase FxSpace, comic ring FX cap (<=160), enemy hit-reaction & BossCard/Fatality flourishes render cleanly (reducedFlashing ON & OFF)", () => {
    const fx = createFx();
    // Populate chase space with hit, crash, pickup, shatter
    fxEvent(fx, { t: "hit", x: 820, y: 600, power: 1 }, "chase", 1, false);
    fxEvent(fx, { t: "crash", x: 960, y: 820 }, "chase", 1, false);
    fxEvent(fx, { t: "pickup", x: 540, y: 780 }, "chase", 1, false);
    fxEvent(fx, { t: "shatter", x: 960, y: 820 }, "chase", 1, false);
    expect(fx.parts.some((p) => p.space === "chase" && p.kind === "ring")).toBe(true);
    expect(fx.parts.every((p) => p.space === "chase")).toBe(true);

    // Enforce MAX_FX_PARTS = 160 cap even under heavy spam, and verify reducedFlashing ON sets zero flash
    const fxReduced = createFx();
    fxEvent(fxReduced, { t: "hurt", x: 500, y: 200 }, "boss", 1, true);
    fxEvent(fxReduced, { t: "crash", x: 960, y: 820 }, "chase", 1, true);
    fxEvent(fxReduced, { t: "transform", name: "KEWPIE" }, "boss", 1, true);
    for (let i = 0; i < 40; i++) fxEvent(fxReduced, { t: "bossHit", x: 1200, y: 200, power: 1 }, "boss", 1, true);
    expect(fxReduced.parts.length).toBeLessThanOrEqual(MAX_FX_PARTS);
    expect(fxReduced.flash).toBe(0); // reducedFlashing ON never flashes

    const canvas = createCanvas(1920, 1080);
    const ctx = canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
    const emptyA: Assets = {};
    const F = { display: "serif", hand: "sans-serif" };
    const dbg = new Set<string>();

    for (const reduced of [false, true]) {
      const save = defaultSave();
      save.settings.reducedFlashing = reduced;
      const g = createGame(7, save, { unlockAll: true });

      // Chase with active chase FX
      g.stageIndex = 5;
      g.stageId = "chase";
      startChase(g, 0);
      stepFx(fx);
      expect(() => drawGame(ctx, g, emptyA, fx, F, 40, dbg)).not.toThrow();

      // BossCard animation frames 0, 20, 50
      g.stageIndex = 8;
      g.stageId = "kewpie";
      g.scene = "bossCard";
      for (const sf of [0, 20, 50]) {
        g.sf = sf;
        expect(() => drawGame(ctx, g, emptyA, fx, F, sf, dbg)).not.toThrow();
      }

      // Finisher animation frames 0, 120, 250, 340
      g.scene = "finisher";
      g.lastBossId = "kewpie";
      g.result = "fatal";
      for (const sf of [0, 120, 250, 340]) {
        g.sf = sf;
        expect(() => drawGame(ctx, g, emptyA, fx, F, sf, dbg)).not.toThrow();
      }

      // Room enemies in hurt + hitFlash across ALL 8 enemy classes (including waitress & patron)
      g.stageIndex = 0;
      g.stageId = "bertie";
      startRoom(g);
      if (g.play?.kind === "room") {
        const kinds = Object.keys(ENEMIES) as Array<keyof typeof ENEMIES>;
        g.play.state.enemies = kinds.map((kind, i) => ({
          id: i + 1,
          kind,
          x: 300 + i * 160,
          y: 1200,
          vx: i % 2 === 0 ? 5 : -5,
          vy: 0,
          facing: "front",
          state: "hurt",
          sf: 4,
          hp: { hp: 8, max: 12 },
          throwCool: 99,
          throwFirst: false,
          stuck: 0,
          detour: 0,
          detourDir: 1,
          lastX: 300 + i * 160,
          lastY: 1200,
          walkT: 10,
          hitFlash: 5,
        }));
      }
      expect(() => drawGame(ctx, g, emptyA, fx, F, 80, dbg)).not.toThrow();
    }
  });
});

describe("Period 1930s Audio Engine (headless DI tests, routing, LRU, failure resilience)", () => {
  test("zero throws when AudioContext and fetch are absent; 0 KB fetched before start gate", () => {
    const a = new Audio({ createAudioContext: () => null, fetchImpl: undefined });
    expect(() => a.resume()).not.toThrow();
    expect(() => a.ensureCoreSfx()).not.toThrow();
    expect(() => a.setScene("room", "bertie", { paused: false, loading: false, hidden: false })).not.toThrow();
    expect(() => a.event({ t: "hit", x: 10, y: 10, power: 1 })).not.toThrow();
    expect(() => a.event({ t: "giggle" })).not.toThrow();
    expect(() => a.cueFinisherPanel(2)).not.toThrow();
    expect(() => a.tickMusic()).not.toThrow();
    expect(() => a.close()).not.toThrow();

    // 0 KB fetched on construction before user dismisses gate
    const requested: string[] = [];
    const a2 = new Audio({
      createAudioContext: () => makeFakeAudioEnv().ctx,
      fetchImpl: async (url) => {
        requested.push(String(url));
        return new Response(new Uint8Array(8), { status: 200 });
      },
    });
    expect(requested.length).toBe(0);
    a2.close();
  });

  test("exhaustive 14-scene routing + bossCard stinger only when active + hidden/paused/loading silence", () => {
    const scenes: Scene[] = [
      "title",
      "levelSelect",
      "map",
      "intro",
      "room",
      "bossCard",
      "boss",
      "finisher",
      "chase",
      "labyrinth",
      "ending",
      "results",
      "down",
      "gameover",
    ];
    for (const sc of scenes) {
      const hiddenRes = resolveSceneAudio(sc, "bertie", { paused: false, loading: false, hidden: true });
      expect(hiddenRes.music).toBeNull();
      expect(hiddenRes.stinger).toBeNull();

      const pausedRes = resolveSceneAudio(sc, "bertie", { paused: true, loading: false, hidden: false });
      expect(pausedRes.music).toBeNull();

      const loadRes = resolveSceneAudio(sc, "bertie", { paused: false, loading: true, hidden: false });
      expect(loadRes.music).toBeNull();
      expect(loadRes.stinger).toBeNull();
    }
    expect(resolveSceneAudio("title", "bertie", { paused: false, loading: false, hidden: false }).music).toBe("music-title.mp3");
    expect(resolveSceneAudio("bossCard", "kewpie", { paused: false, loading: false, hidden: false }).stinger).toBe("stinger-kewpie.mp3");
    expect(resolveSceneAudio("bossCard", "chase", { paused: false, loading: false, hidden: false }).stinger).toBeNull();
    expect(resolveSceneAudio("boss", "kewpie", { paused: false, loading: false, hidden: false }).rate).toBe(1.02);
    expect(resolveSceneAudio("ending", "labyrinth", { paused: false, loading: false, hidden: false }).music).toBe("music-ending.mp3");
  });

  test("handles 404, decode failure, timeout, retry cap (no fetch storm), synth fallback & close() mid-fetch cancellation", async () => {
    const env = makeFakeAudioEnv();
    let now = 1000;
    const requested: string[] = [];
    const fetchMock = async (inputUrl: string | URL | Request, init?: RequestInit) => {
      const u = String(inputUrl);
      requested.push(u);
      if (u.endsWith("sfx-punch-light.mp3")) return new Response("not found", { status: 404 });
      if (u.endsWith("music-charlie.mp3")) {
        // Hang until aborted by timeout
        return await new Promise<Response>((_res, rej) => {
          init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")));
        });
      }
      return new Response(new Uint8Array(16), { status: 200 });
    };

    const a = new Audio({
      timeoutMs: 25,
      fetchImpl: fetchMock,
      createAudioContext: () => env.ctx,
      nowMs: () => now,
    });
    a.resume();

    // 404 triggers synth fallback immediately & cooldown prevents fetch storm on rapid repeated hits
    a.event({ t: "hit", x: 0, y: 0, power: 0 });
    await new Promise((r) => setTimeout(r, 10));
    now += 50;
    a.event({ t: "hit", x: 0, y: 0, power: 0 });
    now += 50;
    a.event({ t: "hit", x: 0, y: 0, power: 0 });
    expect(requested.filter((u) => u.endsWith("sfx-punch-light.mp3")).length).toBe(1);
    expect(env.oscillators.length).toBeGreaterThan(0);

    // Timeout on hanging music track cancels cleanly without throwing and falls back to synth tickMusic()
    a.setScene("room", "charlie", { paused: false, loading: false, hidden: false });
    a.tickMusic();
    await new Promise((r) => setTimeout(r, 45));
    expect(a.hasCachedBuffer("music-charlie.mp3")).toBe(false);

    // decodeAudioData failure swallows non-Error WebKit rejection cleanly
    env.setDecodeFail(true);
    a.setScene("room", "bertie", { paused: false, loading: false, hidden: false });
    await new Promise((r) => setTimeout(r, 15));
    expect(a.hasCachedBuffer("music-bertie.mp3")).toBe(false);

    // close() aborts in-flight requests and clears onstatechange before closing context
    a.close();
    expect(env.isClosed()).toBe(true);
    expect(env.ctx.onstatechange).toBeNull();
  });

  test("rapid scene transitions prevent music/stinger overlap, LRU evicts old stages while protecting active/pinned, 4-giggle non-repeating cycle", async () => {
    const env = makeFakeAudioEnv();
    const fetchMock = async () => new Response(new Uint8Array(16), { status: 200 });
    const a = new Audio({
      maxStageBuffers: 2, // force LRU eviction after 2 non-pinned buffers
      fetchImpl: fetchMock,
      createAudioContext: () => env.ctx,
    });
    a.resume();

    // Non-repeating 4-giggle cycle: no back-to-back repeats, visits all 4
    const seen = new Set<string>();
    let prev = "";
    for (let i = 0; i < 20; i++) {
      const id = a.nextLucyGiggleId();
      expect(id).not.toBe(prev);
      prev = id;
      seen.add(id);
    }
    expect(seen.size).toBe(LUCY_GIGGLES.length);

    // Rapid scene transitions: bossCard -> boss stops stinger and applies 1.02x boss lift with zero overlap
    a.setScene("bossCard", "bertie", { paused: false, loading: false, hidden: false });
    await new Promise((r) => setTimeout(r, 15));
    a.setScene("boss", "bertie", { paused: false, loading: false, hidden: false });
    await new Promise((r) => setTimeout(r, 15));
    const activeLoop = env.sources.filter((s) => s.loop && s.started && !s.stopped);
    expect(activeLoop.length).toBe(1);
    expect(activeLoop[0].playbackRate.value).toBe(1.02);
    const activeStingers = env.sources.filter((s) => !s.loop && s.started && !s.stopped);
    expect(activeStingers.length).toBe(0);

    // Pin music-title + load 3 stage tracks -> LRU evicts oldest non-active stage track, keeps pinned title & active track!
    a.setScene("title", "bertie", { paused: false, loading: false, hidden: false });
    await new Promise((r) => setTimeout(r, 15));
    a.setScene("room", "charlie", { paused: false, loading: false, hidden: false });
    await new Promise((r) => setTimeout(r, 15));
    a.setScene("room", "desi", { paused: false, loading: false, hidden: false });
    await new Promise((r) => setTimeout(r, 15));
    a.setScene("room", "harry", { paused: false, loading: false, hidden: false });
    await new Promise((r) => setTimeout(r, 15));

    expect(a.hasCachedBuffer("music-title.mp3")).toBe(true); // pinned
    expect(a.hasCachedBuffer("music-harry.mp3")).toBe(true); // active
    expect(a.hasCachedBuffer("music-bertie.mp3")).toBe(false); // evicted by LRU!

    a.close();
  });

  test("60 fps setScene() during slow fetch does not churn waiters/sources, and post-stinger resume() on bossCard never replays stinger", async () => {
    const env = makeFakeAudioEnv();
    let releaseMusicFetch: ((r: Response) => void) | null = null;
    let musicFetches = 0;
    const fetchMock = async (url: string | URL | Request) => {
      const u = String(url);
      if (u.endsWith("music-bertie.mp3")) {
        musicFetches++;
        return await new Promise<Response>((res) => {
          releaseMusicFetch = res;
        });
      }
      return new Response(new Uint8Array(16), { status: 200 });
    };

    const a = new Audio({ fetchImpl: fetchMock, createAudioContext: () => env.ctx });
    a.resume();

    // Call setScene() 60 times while music-bertie.mp3 is still downloading
    for (let i = 0; i < 60; i++) {
      a.setScene("room", "bertie", { paused: false, loading: false, hidden: false });
    }
    expect(musicFetches).toBe(1);
    releaseMusicFetch!(new Response(new Uint8Array(16), { status: 200 }));
    await new Promise((r) => setTimeout(r, 20));
    const loops = env.sources.filter((s) => s.loop && s.started && !s.stopped);
    expect(loops.length).toBe(1);

    // BossCard stinger plays ONCE; after it finishes, tapping/clicking (audio.resume()) must NOT replay it!
    a.setScene("bossCard", "bertie", { paused: false, loading: false, hidden: false });
    await new Promise((r) => setTimeout(r, 20));
    const stingers1 = env.sources.filter((s) => !s.loop && s.started);
    expect(stingers1.length).toBe(1);
    // Simulate stinger finishing naturally
    stingers1[0].onended?.();
    // Simulate player clicking/tapping on bossCard -> host calls audio.resume()
    a.resume();
    await new Promise((r) => setTimeout(r, 15));
    expect(env.sources.filter((s) => !s.loop && s.started).length).toBe(1);

    a.close();
  });
});

describe("Audio manifest, disk integrity, MPEG headers, LICENSES.md & payload budgets", () => {
  test("all 42 MP3s exist non-empty with valid MPEG frame sync, LICENSES.md exists, 0 audio in CORE_ASSETS, budgets hold", () => {
    const dir = join(import.meta.dir, "..", "..", "public", "game", "audio");
    expect(ALL_AUDIO_IDS.length).toBe(42);
    expect(existsSync(join(dir, "LICENSES.md"))).toBe(true);
    expect(statSync(join(dir, "LICENSES.md")).size).toBeGreaterThan(300);

    // Zero audio files in CORE_ASSETS (0 KB fetched before start gate)
    expect((CORE_ASSETS as readonly string[]).some((id) => id.endsWith(".mp3"))).toBe(false);

    // Every CAMPAIGN stage has music; every boss has a stinger
    for (const st of CAMPAIGN) {
      expect(MUSIC_BY_STAGE[st.id]).toBeDefined();
      expect(STAGE_AUDIO_IDS[st.id].length).toBeGreaterThan(0);
    }
    for (const b of ALL_BOSSES) {
      expect(STINGER_BY_BOSS[b.id]).toBeDefined();
      expect(ALL_STINGER_IDS.includes(STINGER_BY_BOSS[b.id])).toBe(true);
    }

    // Valid loop bounds & short-buffer clamp safety
    for (const id of ALL_MUSIC_IDS) {
      const m = MUSIC_MANIFEST[id];
      expect(m.loopStart).toBeGreaterThanOrEqual(0);
      expect(m.loopEnd).toBeGreaterThan(m.loopStart + 1);
      const shortClamped = clampLoopBounds(m, 0.18);
      expect(shortClamped.loopStart).toBe(0);
      expect(shortClamped.loopEnd).toBeGreaterThan(shortClamped.loopStart);
      const normalClamped = clampLoopBounds(m, m.loopEnd + 0.1);
      expect(normalClamped.loopStart).toBe(m.loopStart);
      expect(normalClamped.loopEnd).toBeCloseTo(m.loopEnd, 4);
    }

    let totalBytes = 0;
    let coreAudioBytes = 0;
    for (const id of ALL_AUDIO_IDS) {
      const full = join(dir, id);
      expect({ id, exists: existsSync(full) }).toEqual({ id, exists: true });
      const data = readFileSync(full);
      expect(data.length).toBeGreaterThan(1000);
      // Verify raw MPEG audio frame sync header (built with -id3v2_version 0)
      expect({ id, sync: data[0] === 0xff && (data[1] & 0xe0) === 0xe0 }).toEqual({ id, sync: true });
      totalBytes += data.length;
      if ((CORE_AUDIO_IDS as readonly string[]).includes(id)) coreAudioBytes += data.length;
    }

    for (const st of CAMPAIGN) {
      const stageBytes = STAGE_AUDIO_IDS[st.id].reduce((sum, id) => sum + statSync(join(dir, id)).size, 0);
      expect({ stage: st.id, ok: stageBytes < 220_000 }).toEqual({ stage: st.id, ok: true });
    }
    expect(coreAudioBytes).toBeLessThan(160_000);
    expect(totalBytes).toBeLessThan(1_800_000);
  });
});
