/**
 * Period 1930s lazy-loaded WebAudio engine with zero-silence procedural synth fallback.
 * Subscribes to sim events & scene state; the deterministic sim never imports audio.
 *
 * Key guarantees:
 * - 0 KB fetched before the user dismisses the start gate
 * - Prioritized concurrency-limited lazy loader (max 3 in-flight) with 10 s AbortController timeouts,
 *   retry cap + cooldown, and post-await ctx/disposed guards
 * - Cross-browser gapless MP3 looping via 100 ms circular pre/post-roll clamped to buffer.duration
 * - 4-stage LRU AudioBuffer eviction (keeps iOS Safari WebAudio PCM RAM lean)
 * - Master DynamicsCompressorNode limiter, 35 ms per-SFX cooldown, 18-voice polyphony cap
 * - Firefox-safe linear gain ramps, iOS "interrupted"/deferred-unlock reconciliation via onstatechange
 */
import type { GameEvent } from "../core/events";
import type { BossId, StageId } from "../data/types";
import type { Scene } from "../logic/game";
import {
  AUDIO_BASE,
  clampLoopBounds,
  CORE_AUDIO_IDS,
  LUCY_GIGGLES,
  MUSIC_BY_STAGE,
  MUSIC_MANIFEST,
  PINNED_AUDIO_IDS,
  STAGE_AUDIO_IDS,
  STINGER_BY_STAGE,
  type AudioId,
  type MusicTrackId,
  type SfxId,
  type StingerId,
} from "./audioManifest";

export interface AudioSceneFlags {
  paused: boolean;
  loading: boolean;
  hidden: boolean;
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface AudioOptions {
  base?: string;
  timeoutMs?: number;
  maxConcurrent?: number;
  /** Maximum number of non-pinned stage buffers retained in WebAudio RAM (default 8 = 4 stages). */
  maxStageBuffers?: number;
  fetchImpl?: FetchLike;
  createAudioContext?: () => AudioContext | null;
  nowMs?: () => number;
}

type GrooveKey = StageId | "title" | "ending";

interface StageGroove {
  bpm: number;
  swing: number;
  roots: readonly number[];
  chords: readonly (readonly number[])[];
  bassWave: OscillatorType;
  chordWave: OscillatorType;
  chordVol: number;
}

const GROOVES: Record<GrooveKey, StageGroove> = {
  title: {
    bpm: 136,
    swing: 0.08,
    roots: [87.31, 73.42, 98.0, 65.41],
    chords: [
      [261.63, 349.23, 440.0],
      [261.63, 293.66, 369.99],
      [233.08, 293.66, 349.23],
      [233.08, 293.66, 329.63],
    ],
    bassWave: "triangle",
    chordWave: "triangle",
    chordVol: 0.075,
  },
  bertie: {
    bpm: 164,
    swing: 0.08,
    roots: [116.54, 98.0, 130.81, 87.31],
    chords: [
      [233.08, 293.66, 349.23],
      [196.0, 233.08, 293.66],
      [261.63, 311.13, 392.0],
      [174.61, 220.0, 261.63, 311.13],
    ],
    bassWave: "triangle",
    chordWave: "square",
    chordVol: 0.065,
  },
  charlie: {
    bpm: 148,
    swing: 0.1,
    roots: [98.0, 116.54, 130.81, 123.47],
    chords: [
      [196.0, 233.08, 293.66],
      [233.08, 293.66, 349.23],
      [261.63, 311.13, 392.0],
      [246.94, 293.66, 369.99],
    ],
    bassWave: "triangle",
    chordWave: "sawtooth",
    chordVol: 0.05,
  },
  desi: {
    bpm: 168,
    swing: 0.02,
    roots: [130.81, 146.83, 155.56, 146.83],
    chords: [
      [261.63, 311.13, 392.0],
      [293.66, 349.23, 440.0],
      [311.13, 392.0, 466.16],
      [293.66, 369.99, 440.0],
    ],
    bassWave: "triangle",
    chordWave: "square",
    chordVol: 0.06,
  },
  tippi: {
    bpm: 128,
    swing: 0.04,
    roots: [110.0, 103.83, 98.0, 82.41],
    chords: [
      [220.0, 261.63, 329.63],
      [207.65, 261.63, 329.63],
      [196.0, 246.94, 293.66],
      [164.81, 207.65, 246.94, 293.66],
    ],
    bassWave: "sine",
    chordWave: "triangle",
    chordVol: 0.085,
  },
  bessie: {
    bpm: 156,
    swing: 0.06,
    roots: [87.31, 87.31, 103.83, 116.54],
    chords: [
      [174.61, 207.65, 261.63],
      [174.61, 207.65, 261.63, 311.13],
      [207.65, 261.63, 311.13],
      [233.08, 293.66, 349.23],
    ],
    bassWave: "sawtooth",
    chordWave: "square",
    chordVol: 0.055,
  },
  chase: {
    bpm: 192,
    swing: 0.03,
    roots: [146.83, 130.81, 116.54, 110.0],
    chords: [
      [293.66, 349.23, 440.0],
      [261.63, 329.63, 392.0],
      [233.08, 293.66, 349.23],
      [220.0, 277.18, 329.63],
    ],
    bassWave: "triangle",
    chordWave: "sawtooth",
    chordVol: 0.06,
  },
  harry: {
    bpm: 146,
    swing: 0.0,
    roots: [82.41, 98.0, 110.0, 92.5],
    chords: [
      [164.81, 196.0, 246.94],
      [196.0, 246.94, 293.66],
      [220.0, 261.63, 329.63],
      [185.0, 220.0, 277.18],
    ],
    bassWave: "sawtooth",
    chordWave: "square",
    chordVol: 0.05,
  },
  ivy: {
    bpm: 116,
    swing: 0.07,
    roots: [103.83, 98.0, 92.5, 82.41],
    chords: [
      [207.65, 246.94, 311.13],
      [196.0, 233.08, 293.66],
      [185.0, 220.0, 277.18],
      [164.81, 207.65, 246.94],
    ],
    bassWave: "sine",
    chordWave: "triangle",
    chordVol: 0.08,
  },
  kewpie: {
    bpm: 174,
    swing: 0.05,
    roots: [123.47, 130.81, 146.83, 110.0],
    chords: [
      [246.94, 293.66, 369.99],
      [261.63, 329.63, 392.0],
      [293.66, 369.99, 440.0],
      [220.0, 277.18, 329.63, 392.0],
    ],
    bassWave: "triangle",
    chordWave: "sawtooth",
    chordVol: 0.06,
  },
  labyrinth: {
    bpm: 84,
    swing: 0.0,
    roots: [65.41, 61.74, 58.27, 55.0],
    chords: [
      [196.0, 246.94],
      [185.0, 233.08],
      [174.61, 220.0],
      [164.81, 207.65],
    ],
    bassWave: "sine",
    chordWave: "sine",
    chordVol: 0.055,
  },
  ending: {
    bpm: 96,
    swing: 0.04,
    roots: [87.31, 73.42, 116.54, 65.41],
    chords: [
      [261.63, 329.63, 440.0],
      [261.63, 349.23, 440.0],
      [293.66, 349.23, 440.0],
      [261.63, 293.66, 329.63],
    ],
    bassWave: "sine",
    chordWave: "triangle",
    chordVol: 0.065,
  },
};

export interface SceneAudioTarget {
  music: MusicTrackId | null;
  groove: GrooveKey;
  rate: number;
  stinger: StingerId | null;
}

/** Exhaustive 14-scene routing table (pure, testable). */
export function resolveSceneAudio(scene: Scene, stageId: StageId, flags: AudioSceneFlags): SceneAudioTarget {
  const stageTrack = MUSIC_BY_STAGE[stageId];
  const groove: GrooveKey =
    scene === "title" || scene === "levelSelect" || scene === "map"
      ? "title"
      : scene === "ending"
        ? "ending"
        : stageId;

  if (flags.hidden || flags.paused || flags.loading) {
    return { music: null, groove, rate: 1, stinger: null };
  }

  switch (scene) {
    case "title":
    case "levelSelect":
    case "map":
      return { music: "music-title.mp3", groove: "title", rate: 1, stinger: null };
    case "intro":
    case "room":
    case "results":
      return { music: stageTrack, groove: stageId, rate: 1, stinger: null };
    case "bossCard":
      return { music: null, groove: stageId, rate: 1, stinger: STINGER_BY_STAGE[stageId] ?? null };
    case "boss":
      return { music: stageTrack, groove: stageId, rate: 1.02, stinger: null };
    case "chase":
      return { music: "music-chase.mp3", groove: "chase", rate: 1, stinger: null };
    case "labyrinth":
      return { music: "music-labyrinth.mp3", groove: "labyrinth", rate: 1, stinger: null };
    case "ending":
      return { music: "music-ending.mp3", groove: "ending", rate: 1, stinger: null };
    case "finisher":
    case "down":
    case "gameover":
      return { music: null, groove: stageId, rate: 1, stinger: null };
  }
}

interface QueueItem {
  id: AudioId;
  priority: number;
}

interface FailState {
  attempts: number;
  nextRetryAt: number;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_CONCURRENT = 3;
const DEFAULT_MAX_STAGE_BUFFERS = 8; // 4 stages x (music + stinger)
const MAX_RETRIES = 2;
const RETRY_COOLDOWN_MS = 15_000;
const SFX_COOLDOWN_MS = 35;
const MAX_SFX_VOICES = 18;
const MUSIC_GAIN_LEVEL = 0.34;
const SYNTH_GAIN_LEVEL = 0.22;

function defaultCreateAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return AC ? new AC() : null;
  } catch {
    return null;
  }
}

/** Firefox-safe gain ramp (never calls exponentialRampToValueAtTime(0) or cancelAndHoldAtTime). */
function rampGain(param: AudioParam, now: number, target: number, durSec: number) {
  try {
    const cur = Number.isFinite(param.value) ? param.value : target;
    param.cancelScheduledValues(now);
    param.setValueAtTime(cur, now);
    if (durSec <= 0.001) param.setValueAtTime(target, now);
    else param.linearRampToValueAtTime(target, now + durSec);
  } catch {
    try {
      param.value = target;
    } catch {
      /* ignore mock/closed param errors */
    }
  }
}

export class Audio {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  musicGain: GainNode | null = null;
  sfxGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;

  private readonly base: string;
  private readonly timeoutMs: number;
  private readonly maxConcurrent: number;
  private readonly maxStageBuffers: number;
  private readonly fetchImpl: FetchLike | null;
  private readonly createCtx: () => AudioContext | null;
  private readonly nowMs: () => number;

  private disposed = false;
  private buffers = new Map<AudioId, AudioBuffer>();
  private inFlight = new Map<AudioId, { promise: Promise<AudioBuffer | null>; ac: AbortController }>();
  private queue: QueueItem[] = [];
  private activeLoads = 0;
  private activeTimers = new Set<ReturnType<typeof setTimeout>>();
  private failures = new Map<AudioId, FailState>();

  // Active playback state
  private desiredMusic: MusicTrackId | null = null;
  private desiredRate = 1;
  private desiredGroove: GrooveKey = "title";
  private desiredStinger: StingerId | null = null;
  private sceneInitialized = false;
  private lastScene: Scene = "title";
  private lastStageId: StageId = "bertie";
  private lastFlags: AudioSceneFlags = { paused: false, loading: false, hidden: false };
  private stingerPlayedKey: string | null = null;

  private musicToken = 0;
  private stingerToken = 0;
  private pendingMusicId: MusicTrackId | null = null;
  private activeMusicId: MusicTrackId | null = null;
  private activeMusicNode: AudioBufferSourceNode | null = null;
  private activeMusicFadeGain: GainNode | null = null;
  private activeStingerId: StingerId | null = null;
  private activeStingerNode: AudioBufferSourceNode | null = null;
  private activeStingerGain: GainNode | null = null;
  private activeSfxNodes = new Set<AudioBufferSourceNode>();
  private activeFinisherNodes = new Set<AudioScheduledSourceNode>();
  private cachedNoiseBuf: AudioBuffer | null = null;
  private lastSfxTime = new Map<string, number>();

  // Synth fallback state
  private nextNote = 0;
  private step = 0;
  private musicOn = false;
  private coreSfxRequested = false;

  // Non-repeating 4-giggle cycle & subtle combat pitch detune index
  private lastGiggleIdx = -1;
  private giggleCounter = 0;
  private pitchCounter = 0;

  volume = 0.8;
  muted = false;

  constructor(opts: AudioOptions = {}) {
    this.base = opts.base ?? AUDIO_BASE;
    this.timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxConcurrent = Math.max(1, opts.maxConcurrent ?? DEFAULT_MAX_CONCURRENT);
    this.maxStageBuffers = Math.max(2, opts.maxStageBuffers ?? DEFAULT_MAX_STAGE_BUFFERS);
    this.fetchImpl = opts.fetchImpl ?? (typeof fetch === "function" ? fetch.bind(globalThis) : null);
    this.createCtx = opts.createAudioContext ?? defaultCreateAudioContext;
    this.nowMs = opts.nowMs ?? (() => Date.now());
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (this.ctx && this.ctx.state !== "closed") return this.ctx;
    try {
      const c = this.createCtx();
      if (!c) return null;
      this.ctx = c;
      this.master = c.createGain();
      if (typeof c.createDynamicsCompressor === "function") {
        const lim = c.createDynamicsCompressor();
        lim.threshold.value = -3;
        lim.knee.value = 6;
        lim.ratio.value = 8;
        lim.attack.value = 0.003;
        lim.release.value = 0.12;
        this.limiter = lim;
        this.master.connect(lim);
        lim.connect(c.destination);
      } else {
        this.master.connect(c.destination);
      }
      this.musicGain = c.createGain();
      this.musicGain.gain.value = MUSIC_GAIN_LEVEL;
      this.musicGain.connect(this.master);

      this.sfxGain = c.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.master);

      c.onstatechange = () => {
        if (!this.disposed && this.ctx === c && c.state === "running") {
          this.reconcilePlayback();
        }
      };
      this.apply();
      return c;
    } catch {
      this.ctx = null;
      this.master = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.limiter = null;
      return null;
    }
  }

  resume() {
    if (this.disposed) return;
    const c = this.ensureContext();
    if (!c) return;
    this.apply();
    try {
      const p = c.resume?.();
      if (p && typeof p.then === "function") {
        void p.then(
          () => {
            if (!this.disposed && this.ctx === c && c.state === "running") {
              this.reconcilePlayback();
            }
          },
          () => undefined,
        );
      } else if (c.state === "running") {
        this.reconcilePlayback();
      }
    } catch {
      /* ignore resume error */
    }
  }

  close() {
    this.disposed = true;
    this.musicToken++;
    this.stingerToken++;
    this.pendingMusicId = null;
    this.desiredStinger = null;
    this.stopMusicNode(0);
    this.stopStingerNode();
    this.stopFinisherCues();
    this.cachedNoiseBuf = null;
    for (const n of this.activeSfxNodes) {
      try {
        n.onended = null;
        n.stop();
        n.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.activeSfxNodes.clear();
    for (const t of this.activeTimers) clearTimeout(t);
    this.activeTimers.clear();
    for (const entry of this.inFlight.values()) {
      try {
        entry.ac.abort();
      } catch {
        /* ignore */
      }
    }
    this.inFlight.clear();
    this.queue.length = 0;
    this.waiters.clear();
    this.buffers.clear();
    this.failures.clear();
    this.musicOn = false;
    this.nextNote = 0;

    const c = this.ctx;
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.limiter = null;
    if (c) {
      try {
        c.onstatechange = null;
      } catch {
        /* ignore */
      }
      try {
        const res = c.close?.();
        if (res && typeof res.catch === "function") void res.catch(() => undefined);
      } catch {
        /* ignore */
      }
    }
  }

  apply() {
    if (!this.master) return;
    const target = this.muted ? 0 : this.volume * 0.72;
    if (this.ctx && this.ctx.state === "running") {
      rampGain(this.master.gain, this.ctx.currentTime, target, 0.03);
    } else {
      this.master.gain.value = target;
    }
  }

  /** Lazy-load shared Foley SFX + 4 Lucy giggles (called only after start gate opens). */
  ensureCoreSfx() {
    if (this.disposed || this.coreSfxRequested) return;
    this.coreSfxRequested = true;
    for (const id of CORE_AUDIO_IDS) this.enqueueLoad(id, 1);
  }

  /** Opportunistically prefetch a stage's music loop and boss stinger at low priority. */
  prefetchStage(stageId: StageId) {
    if (this.disposed) return;
    for (const id of STAGE_AUDIO_IDS[stageId]) this.enqueueLoad(id, 2);
  }

  /** Legacy helper retained for compatibility; prefer setScene(). */
  setStage(stageId: StageId) {
    if (this.lastStageId !== stageId) {
      this.lastStageId = stageId;
      this.step = 0;
      this.nextNote = 0;
    }
  }

  /** Legacy helper retained for compatibility; prefer setScene(). */
  setMusic(on: boolean) {
    if (!on && this.musicOn) this.nextNote = 0;
    this.musicOn = on;
  }

  /** Exhaustive scene-driven audio router (handles all 14 Scene values + pause/loading/hidden). */
  setScene(scene: Scene, stageId: StageId, flags: AudioSceneFlags) {
    if (this.disposed) return;
    if (
      this.sceneInitialized &&
      scene === this.lastScene &&
      stageId === this.lastStageId &&
      flags.paused === this.lastFlags.paused &&
      flags.loading === this.lastFlags.loading &&
      flags.hidden === this.lastFlags.hidden
    ) {
      return;
    }
    this.sceneInitialized = true;
    const target = resolveSceneAudio(scene, stageId, flags);
    this.lastScene = scene;
    this.lastStageId = stageId;
    this.lastFlags = flags;

    if (this.desiredGroove !== target.groove) {
      this.desiredGroove = target.groove;
      this.step = 0;
      this.nextNote = 0;
    }

    // Stop any active fatality cues as soon as we leave finisher, pause, or hide the tab
    if (scene !== "finisher" || flags.hidden || flags.paused) {
      this.stopFinisherCues();
    }

    // Stop any active or in-flight boss stinger as soon as we leave bossCard or hide the tab
    if (scene !== "bossCard" || flags.hidden) {
      this.stingerToken++;
      if (this.activeStingerNode) this.stopStingerNode();
      if (scene !== "bossCard") this.stingerPlayedKey = null;
      this.desiredStinger = null;
    }

    // Trigger bossCard stinger ONCE per stage entry into active bossCard (!loading && !paused && !hidden)
    if (scene === "bossCard" && target.stinger) {
      const key = `${stageId}:bossCard`;
      if (this.stingerPlayedKey !== key) {
        this.stingerPlayedKey = key;
        this.desiredStinger = target.stinger;
        this.triggerStinger(target.stinger);
      }
    }

    const musicChanged = this.desiredMusic !== target.music;
    this.desiredMusic = target.music;
    this.desiredRate = target.rate;
    this.musicOn = target.music !== null;

    if (!target.music) {
      this.musicToken++;
      this.pendingMusicId = null;
      this.nextNote = 0;
      this.stopMusicNode(flags.hidden ? 0 : 0.08);
      if (flags.hidden && this.ctx && this.ctx.state === "running") {
        try {
          void this.ctx.suspend?.().catch(() => undefined);
        } catch {
          /* ignore */
        }
      }
      return;
    }

    if (musicChanged) {
      this.musicToken++;
      this.pendingMusicId = null;
      this.stopMusicNode(0.12);
    } else if (this.activeMusicNode && this.activeMusicId === target.music) {
      try {
        if (this.activeMusicNode.playbackRate.value !== target.rate) {
          this.activeMusicNode.playbackRate.value = target.rate;
        }
      } catch {
        /* ignore */
      }
    }

    this.reconcilePlayback();
  }

  /** Reconcile desired music / pending stinger whenever AudioContext becomes running. */
  private reconcilePlayback() {
    if (this.disposed) return;
    if (this.lastFlags.hidden || this.lastFlags.paused || this.lastFlags.loading) return;
    if (!this.running()) return;

    if (this.desiredStinger && !this.activeStingerNode && this.lastScene === "bossCard") {
      const st = this.desiredStinger;
      this.desiredStinger = null;
      this.triggerStinger(st);
    }

    if (!this.desiredMusic) return;
    if (this.activeMusicNode && this.activeMusicId === this.desiredMusic) return;

    const trackId = this.desiredMusic;
    if (this.pendingMusicId === trackId) return;

    const token = ++this.musicToken;
    const cached = this.touchBuffer(trackId);
    if (cached) {
      this.pendingMusicId = null;
      this.startMusicBuffer(trackId, cached, this.desiredRate);
      return;
    }
    this.pendingMusicId = trackId;
    this.enqueueLoad(trackId, 0, (buf) => {
      if (this.pendingMusicId === trackId) this.pendingMusicId = null;
      if (this.disposed || token !== this.musicToken) return;
      if (this.desiredMusic !== trackId || !this.running()) return;
      if (this.lastFlags.hidden || this.lastFlags.paused || this.lastFlags.loading) return;
      if (buf) this.startMusicBuffer(trackId, buf, this.desiredRate);
    });
  }

  private running(): boolean {
    return !this.disposed && !!this.ctx && this.ctx.state === "running" && !!this.master;
  }

  /* --------------------------------------------------------- LRU buffer cache & prioritized queue */

  private touchBuffer(id: AudioId): AudioBuffer | null {
    const buf = this.buffers.get(id);
    if (!buf) return null;
    // Promote to most-recently-used position in Map iteration order
    this.buffers.delete(id);
    this.buffers.set(id, buf);
    return buf;
  }

  private storeBuffer(id: AudioId, buf: AudioBuffer) {
    this.buffers.delete(id);
    this.buffers.set(id, buf);
    this.evictLru();
  }

  private evictLru() {
    let stageCount = 0;
    for (const k of this.buffers.keys()) {
      if (!PINNED_AUDIO_IDS.has(k)) stageCount++;
    }
    if (stageCount <= this.maxStageBuffers) return;
    for (const k of Array.from(this.buffers.keys())) {
      if (stageCount <= this.maxStageBuffers) break;
      if (PINNED_AUDIO_IDS.has(k)) continue;
      if (k === this.activeMusicId || k === this.desiredMusic || k === this.activeStingerId || k === this.desiredStinger) {
        continue;
      }
      this.buffers.delete(k);
      stageCount--;
    }
  }

  /** Exposed for tests/diagnostics: number of decoded AudioBuffers currently cached. */
  cachedBufferCount(): number {
    return this.buffers.size;
  }

  hasCachedBuffer(id: AudioId): boolean {
    return this.buffers.has(id);
  }

  private enqueueLoad(id: AudioId, priority: number, onReady?: (buf: AudioBuffer | null) => void) {
    if (this.disposed || !this.fetchImpl) return;
    const existingBuf = this.touchBuffer(id);
    if (existingBuf) {
      onReady?.(existingBuf);
      return;
    }
    const fail = this.failures.get(id);
    if (fail && (fail.attempts >= MAX_RETRIES || this.nowMs() < fail.nextRetryAt)) {
      onReady?.(null);
      return;
    }
    const flight = this.inFlight.get(id);
    if (flight) {
      if (onReady) void flight.promise.then((b) => onReady(b), () => onReady(null));
      return;
    }
    const q = this.queue.find((item) => item.id === id);
    if (q) {
      if (priority < q.priority) q.priority = priority;
    } else {
      this.queue.push({ id, priority });
    }
    if (onReady) {
      // Attach callback by starting/awaiting load when dequeued via polling in pumpQueue
      this.waiters.set(id, [...(this.waiters.get(id) ?? []), onReady]);
    }
    this.pumpQueue();
  }

  private waiters = new Map<AudioId, Array<(buf: AudioBuffer | null) => void>>();

  private pumpQueue() {
    if (this.disposed) return;
    while (this.activeLoads < this.maxConcurrent && this.queue.length > 0) {
      this.queue.sort((a, b) => a.priority - b.priority);
      const next = this.queue.shift()!;
      const already = this.buffers.get(next.id);
      if (already) {
        const list = this.waiters.get(next.id);
        if (list) {
          this.waiters.delete(next.id);
          for (const fn of list) fn(already);
        }
        continue;
      }
      if (this.inFlight.has(next.id)) continue;
      this.activeLoads++;
      const p = this.fetchAndDecode(next.id).finally(() => {
        this.activeLoads = Math.max(0, this.activeLoads - 1);
        this.inFlight.delete(next.id);
        this.pumpQueue();
      });
      void p.then(
        (buf) => {
          const list = this.waiters.get(next.id);
          if (list) {
            this.waiters.delete(next.id);
            for (const fn of list) fn(buf);
          }
        },
        () => {
          const list = this.waiters.get(next.id);
          if (list) {
            this.waiters.delete(next.id);
            for (const fn of list) fn(null);
          }
        },
      );
    }
  }

  private async fetchAndDecode(id: AudioId): Promise<AudioBuffer | null> {
    if (this.disposed || !this.fetchImpl) return null;
    const targetCtx = this.ensureContext();
    if (!targetCtx || targetCtx.state === "closed") return null;

    const isDead = () => this.disposed || this.ctx !== targetCtx || (targetCtx.state as string) === "closed";
    const ac = new AbortController();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const p = (async (): Promise<AudioBuffer | null> => {
      try {
        timer = setTimeout(() => {
          try {
            ac.abort();
          } catch {
            /* ignore */
          }
        }, this.timeoutMs);
        this.activeTimers.add(timer);

        const res = await this.fetchImpl!(this.base + id, { signal: ac.signal });
        if (isDead()) return null;
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const arr = await res.arrayBuffer();
        if (isDead()) return null;

        const decoded = await targetCtx.decodeAudioData(arr);
        if (isDead()) return null;

        this.failures.delete(id);
        this.storeBuffer(id, decoded);
        return decoded;
      } catch {
        if (!this.disposed) {
          const prev = this.failures.get(id);
          const attempts = (prev?.attempts ?? 0) + 1;
          this.failures.set(id, { attempts, nextRetryAt: this.nowMs() + RETRY_COOLDOWN_MS });
        }
        return null;
      } finally {
        if (timer !== null) {
          clearTimeout(timer);
          this.activeTimers.delete(timer);
        }
      }
    })();

    this.inFlight.set(id, { promise: p, ac });
    return p;
  }

  /* --------------------------------------------------------- music & stinger playback */

  private startMusicBuffer(trackId: MusicTrackId, buf: AudioBuffer, rate: number) {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.musicGain) return;
    this.stopMusicNode(0.08);
    // Halt synth lookahead scheduling the moment decoded MP3 music takes over
    this.nextNote = 0;

    const meta = MUSIC_MANIFEST[trackId];
    const bounds = clampLoopBounds(meta, buf.duration);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = bounds.loopStart;
    src.loopEnd = bounds.loopEnd;
    src.playbackRate.value = rate;

    const fade = c.createGain();
    const now = c.currentTime;
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(1, now + 0.14);

    src.connect(fade);
    fade.connect(this.musicGain);
    src.onended = () => {
      try {
        src.disconnect();
        fade.disconnect();
      } catch {
        /* ignore */
      }
      if (this.activeMusicNode === src) {
        this.activeMusicNode = null;
        this.activeMusicFadeGain = null;
        this.activeMusicId = null;
      }
    };

    try {
      src.start(now, bounds.offset);
      this.activeMusicNode = src;
      this.activeMusicFadeGain = fade;
      this.activeMusicId = trackId;
    } catch {
      try {
        src.disconnect();
        fade.disconnect();
      } catch {
        /* ignore */
      }
    }
  }

  private stopMusicNode(fadeSec: number) {
    const src = this.activeMusicNode;
    const fade = this.activeMusicFadeGain;
    this.activeMusicNode = null;
    this.activeMusicFadeGain = null;
    this.activeMusicId = null;
    if (!src) return;
    const c = this.ctx;
    if (c && fade && fadeSec > 0.005 && c.state === "running") {
      const now = c.currentTime;
      rampGain(fade.gain, now, 0, fadeSec);
      try {
        src.stop(now + fadeSec + 0.02);
      } catch {
        /* ignore */
      }
    } else {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
        fade?.disconnect();
      } catch {
        /* ignore */
      }
    }
  }

  private triggerStinger(stingerId: StingerId) {
    this.stopStingerNode();
    const token = ++this.stingerToken;
    if (!this.running()) return;
    // Clear desiredStinger once actively triggered so post-stinger clicks/taps never replay it!
    this.desiredStinger = null;
    const cached = this.touchBuffer(stingerId);
    if (cached) {
      this.playStingerBuffer(stingerId, cached);
      return;
    }
    this.enqueueLoad(stingerId, 0, (buf) => {
      if (this.disposed || token !== this.stingerToken) return;
      if (this.lastScene !== "bossCard" || !this.running()) return;
      if (this.lastFlags.hidden || this.lastFlags.paused || this.lastFlags.loading) return;
      if (buf) this.playStingerBuffer(stingerId, buf);
      else this.playFallbackStinger();
    });
  }

  private playStingerBuffer(id: StingerId, buf: AudioBuffer) {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.sfxGain) return;
    this.stopStingerNode();
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = 0.78;
    src.connect(g);
    g.connect(this.sfxGain);
    src.onended = () => {
      try {
        src.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
      if (this.activeStingerNode === src) {
        this.activeStingerNode = null;
        this.activeStingerGain = null;
        this.activeStingerId = null;
      }
    };
    try {
      src.start(c.currentTime);
      this.activeStingerNode = src;
      this.activeStingerGain = g;
      this.activeStingerId = id;
    } catch {
      try {
        src.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    }
  }

  private stopStingerNode() {
    const src = this.activeStingerNode;
    const g = this.activeStingerGain;
    this.activeStingerNode = null;
    this.activeStingerGain = null;
    this.activeStingerId = null;
    if (!src) return;
    try {
      src.onended = null;
      src.stop();
      src.disconnect();
      g?.disconnect();
    } catch {
      /* ignore */
    }
  }

  private playFallbackStinger() {
    [293.66, 369.99, 440.0, 587.33].forEach((f, i) => this.tone(f, 0.28, "sawtooth", 0.14, 0, i * 0.08));
  }

  /* --------------------------------------------------------- SFX & giggle playback */

  /** Pick the next Lucy giggle ID without ever repeating the previous index back-to-back. */
  nextLucyGiggleId(): AudioId {
    const n = LUCY_GIGGLES.length;
    const step = 1 + (this.giggleCounter % (n - 1));
    this.giggleCounter++;
    const idx = this.lastGiggleIdx < 0 ? 0 : (this.lastGiggleIdx + step) % n;
    this.lastGiggleIdx = idx;
    return LUCY_GIGGLES[idx];
  }

  private playOneShot(id: AudioId, gainVal = 0.75, jitterPitch = false): boolean {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.sfxGain) return false;

    const now = this.nowMs();
    const prev = this.lastSfxTime.get(id) ?? -Infinity;
    if (now - prev < SFX_COOLDOWN_MS) return true; // throttled duplicate on same sim tick
    this.lastSfxTime.set(id, now);

    const buf = this.touchBuffer(id);
    if (!buf) {
      this.enqueueLoad(id, 1);
      return false;
    }
    if (this.activeSfxNodes.size >= MAX_SFX_VOICES) return true;

    const src = c.createBufferSource();
    src.buffer = buf;
    if (jitterPitch) {
      const offsets = [0.97, 1.0, 1.03, 0.985, 1.015];
      src.playbackRate.value = offsets[this.pitchCounter++ % offsets.length];
    }
    const g = c.createGain();
    g.gain.value = gainVal;
    src.connect(g);
    g.connect(this.sfxGain);
    this.activeSfxNodes.add(src);
    src.onended = () => {
      this.activeSfxNodes.delete(src);
      try {
        src.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    };
    try {
      src.start(c.currentTime);
      return true;
    } catch {
      this.activeSfxNodes.delete(src);
      try {
        src.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
      return false;
    }
  }

  /** Immediately silence all active cinematic fatality DSP / foley tails (called on skip, replay, pause, hide, scene exit). */
  stopFinisherCues() {
    for (const n of this.activeFinisherNodes) {
      try {
        n.onended = null;
        n.stop();
        n.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.activeFinisherNodes.clear();
  }

  private getNoiseBuffer(): AudioBuffer | null {
    const c = this.ctx;
    if (!c) return null;
    if (this.cachedNoiseBuf && this.cachedNoiseBuf.sampleRate === c.sampleRate) {
      return this.cachedNoiseBuf;
    }
    const len = Math.max(1, Math.floor(c.sampleRate * 0.65));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let seed = 19351935;
    for (let i = 0; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      d[i] = (seed / 2147483648 - 1) * (1 - (i / len) * 0.45);
    }
    this.cachedNoiseBuf = buf;
    return buf;
  }

  private trackFinisherTone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    slide = 0,
    when = 0,
  ) {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.master) return;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(22, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.sfxGain ?? this.master);
    this.activeFinisherNodes.add(o);
    o.onended = () => {
      this.activeFinisherNodes.delete(o);
      try {
        o.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    };
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private trackFinisherNoise(
    dur: number,
    vol: number,
    freqStart: number,
    freqEnd: number,
    q = 1.4,
    when = 0,
  ) {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.master) return;
    const buf = this.getNoiseBuffer();
    if (!buf) return;
    const t = c.currentTime + when;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(Math.max(80, freqStart), t);
    if (freqEnd !== freqStart) {
      f.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), t + dur);
    }
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain ?? this.master);
    this.activeFinisherNodes.add(src);
    src.onended = () => {
      this.activeFinisherNodes.delete(src);
      try {
        src.disconnect();
        f.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    };
    src.start(t, 0, Math.min(dur, buf.duration));
  }

  /** Legacy compatibility helper (retained for phase3.test.ts). */
  cueFinisherPanel(panel: 1 | 2 | 3) {
    if (!this.running()) return;
    if (panel === 1) this.cueFinisherBeat("bertie", 42);
    else if (panel === 2) this.cueFinisherBeat("bertie", 106);
    else this.cueFinisherBeat("bertie", 312);
  }

  /**
   * Synchronized 6-shot cinematic gore & impact audio choreography.
   * Called strictly on fixed-60 Hz frame edges (`g.sf !== prevSf`) inside host.ts (never in rAF!).
   */
  cueFinisherBeat(bossId: BossId, sf: number) {
    if (!this.running()) return;
    const bossFoley = () => {
      if (bossId === "bertie" || bossId === "bessie" || bossId === "ivy") {
        this.playOneShot("sfx-glass-shatter.mp3", 0.78, true);
      } else if (bossId === "charlie") {
        this.playOneShot("sfx-steam.mp3", 0.82, false);
      } else if (bossId === "desi") {
        this.playOneShot("sfx-towel-snap.mp3", 0.8, true);
      } else if (bossId === "kewpie") {
        this.playOneShot("sfx-bowling-fire.mp3", 0.88, false);
      } else {
        this.playOneShot("sfx-crash.mp3", 0.82, true);
      }
    };

    switch (sf) {
      case 1:
        // Shot 1: Ominous sub-bass dread boom
        this.trackFinisherTone(68, 0.72, "sine", 0.42, 0.38);
        this.trackFinisherTone(104, 0.48, "triangle", 0.2, 0.45);
        this.trackFinisherNoise(0.28, 0.16, 260, 120, 0.9);
        break;
      case 42:
        // Shot 2A: Hard cut whip-whoosh into Sonny's snarl close-up
        this.trackFinisherNoise(0.18, 0.28, 1900, 480, 1.8);
        this.trackFinisherTone(140, 0.14, "triangle", 0.16, 0.55);
        break;
      case 56:
        // Shot 2B: Weapon macro lock-in metallic glint
        this.trackFinisherTone(1560, 0.16, "triangle", 0.12, 1.15);
        this.trackFinisherTone(2340, 0.12, "sine", 0.08, 0.92, 0.02);
        this.trackFinisherNoise(0.08, 0.24, 3400, 1600, 2.4);
        break;
      case 72:
        // Shot 3: 180° Boss terror close-up dissonant 1930s horror tritone sting
        this.trackFinisherTone(466.16, 0.36, "sawtooth", 0.075, 1.04);
        this.trackFinisherTone(493.88, 0.36, "triangle", 0.08, 1.02, 0.02);
        this.trackFinisherTone(659.25, 0.32, "sine", 0.065, 0.98, 0.04);
        break;
      case 106:
        // Shot 4: MASSIVE IMPACT CRUNCH + 3 STAGGERED BONE SNAPS + WET ARTERIAL BURST + SLOW-MO DIVE!
        this.playOneShot("sfx-boss-hit.mp3", 0.92, false);
        bossFoley();
        this.trackFinisherTone(118, 0.48, "sine", 0.48, 0.24);
        this.trackFinisherTone(86, 0.65, "sawtooth", 0.22, 0.42, 0.04);
        // 3 staggered crisp bone-snap transient cracks (0, 18, 42 ms)
        this.trackFinisherNoise(0.045, 0.52, 4200, 1400, 3.2, 0.0);
        this.trackFinisherNoise(0.04, 0.44, 3600, 1100, 3.0, 0.018);
        this.trackFinisherNoise(0.05, 0.48, 4600, 1300, 3.4, 0.042);
        // Wet swept arterial squelch spray
        this.trackFinisherNoise(0.42, 0.38, 2200, 360, 1.8, 0.03);
        break;
      case 124:
        // Thick wet camera-lens blood splat pop
        this.trackFinisherNoise(0.16, 0.34, 1500, 320, 2.2);
        this.trackFinisherTone(190, 0.09, "sine", 0.22, 0.35);
        break;
      case 196:
      case 228:
      case 258:
        // Shot 5 quick-cut whip transitions
        this.trackFinisherNoise(0.11, 0.22, 2200, 620, 1.6);
        break;
      case 203:
      case 235:
      case 265: {
        // Shot 5A / 5B / 5C rapid boss-flavored carnage crunches & arterial rips
        const climax = sf === 265;
        bossFoley();
        this.trackFinisherTone(climax ? 105 : 130, climax ? 0.42 : 0.24, "sine", climax ? 0.46 : 0.34, 0.28);
        this.trackFinisherNoise(0.05, 0.48, 3900, 1200, 2.8);
        this.trackFinisherNoise(climax ? 0.38 : 0.24, climax ? 0.4 : 0.3, 1950, 340, 1.9, 0.02);
        if (climax) {
          this.playOneShot("sfx-crash.mp3", 0.9, false);
        }
        break;
      }
      case 296:
        // Shot 6: Heavy wet body collapse thud
        this.trackFinisherTone(76, 0.38, "sine", 0.38, 0.36);
        this.trackFinisherNoise(0.22, 0.26, 900, 240, 1.4, 0.02);
        break;
      case 312:
        // Shot 6: Dark ominous FATALITY brass/organ stamp chord + slow lens drip pings
        this.playOneShot("sfx-finisher.mp3", 0.72, false);
        this.trackFinisherTone(65.41, 0.95, "sawtooth", 0.16, 0.98);
        this.trackFinisherTone(98.0, 0.9, "triangle", 0.14, 0.99, 0.02);
        this.trackFinisherTone(155.56, 0.85, "sawtooth", 0.1, 0.97, 0.04);
        this.trackFinisherTone(880, 0.05, "sine", 0.07, 0.55, 0.48);
        this.trackFinisherTone(740, 0.05, "sine", 0.06, 0.52, 0.84);
        break;
      default:
        break;
    }
  }

  /* --------------------------------------------------------- procedural synth fallback */

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, when = 0, dest?: AudioNode) {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.master) return;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest ?? this.sfxGain ?? this.master);
    o.onended = () => {
      try {
        o.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    };
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, q = 1, when = 0) {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.master) return;
    const t = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain ?? this.master);
    src.onended = () => {
      try {
        src.disconnect();
        f.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    };
    src.start(t);
  }

  event(e: GameEvent) {
    if (!this.running()) return;
    const playOr = (id: SfxId, gainVal: number, jitter: boolean, fallback: () => void) => {
      if (!this.playOneShot(id, gainVal, jitter)) fallback();
    };

    switch (e.t) {
      case "hit":
        playOr(e.power > 0 ? "sfx-punch-heavy.mp3" : "sfx-punch-light.mp3", 0.78, true, () => {
          this.tone(140 + e.power * 20, 0.12, "square", 0.22, 0.5);
          this.noise(0.08, 0.35, 900, 0.8);
        });
        break;
      case "bossHit":
        playOr("sfx-boss-hit.mp3", 0.85, true, () => {
          this.tone(90, 0.25, "square", 0.32, 0.5);
          this.noise(0.15, 0.45, 600, 0.6);
        });
        break;
      case "hurt":
        playOr("sfx-hurt.mp3", 0.78, false, () => {
          this.tone(420, 0.3, "sawtooth", 0.18, 0.4);
        });
        break;
      case "catch":
        if (e.q === "perfect") {
          playOr("sfx-catch-perfect.mp3", 0.82, false, () => {
            this.tone(988, 0.12, "triangle", 0.28);
            this.tone(1319, 0.25, "triangle", 0.28, 0, 0.08);
          });
        } else {
          playOr("sfx-catch-good.mp3", 0.72, false, () => {
            this.tone(784, 0.15, "triangle", 0.24);
          });
        }
        break;
      case "throw":
      case "dodge":
      case "swing":
        playOr("sfx-towel-snap.mp3", e.t === "swing" && e.heavy ? 0.72 : 0.55, true, () => {
          this.noise(0.14, 0.18, 1800, 2);
        });
        break;
      case "shatter":
        playOr("sfx-glass-shatter.mp3", 0.78, true, () => {
          this.noise(0.25, 0.32, 5000, 1.5);
          this.tone(2400, 0.06, "square", 0.05, 1.3);
        });
        break;
      case "ko":
        playOr("sfx-ko.mp3", 0.76, false, () => {
          this.tone(900, 0.45, "sine", 0.22, 0.25);
        });
        break;
      case "pickup":
        playOr("sfx-pickup.mp3", 0.72, false, () => {
          [523, 659, 784].forEach((f, i) => this.tone(f, 0.1, "triangle", 0.14, 0, i * 0.06));
        });
        break;
      case "telegraph":
        this.tone(1100, 0.045, "triangle", 0.12);
        this.tone(1320, 0.045, "triangle", 0.1, 0, 0.09);
        break;
      case "slip":
        playOr("sfx-slip.mp3", 0.7, false, () => {
          this.tone(300, 0.32, "sine", 0.18, 2.5);
        });
        break;
      case "announce":
        [392, 494, 587].forEach((f) => this.tone(f, 0.28, "triangle", 0.09));
        break;
      case "finisherStep": {
        const pitch = 520 + e.index * 165;
        this.tone(pitch, 0.11, "triangle", 0.22, 1.08);
        this.noise(0.04, 0.18, 2600, 2.2);
        break;
      }
      case "finisher":
        if (e.fatal) {
          // Dark execution-lock bass hit (avoid playing upbeat sfx-finisher fanfare over Shot 1!)
          this.trackFinisherTone(112, 0.32, "sine", 0.42, 0.35);
          this.trackFinisherNoise(0.1, 0.3, 1800, 500, 2.0);
        } else {
          playOr("sfx-ko.mp3", 0.82, false, () => {
            this.tone(420, 0.42, "sine", 0.24, 0.3);
          });
        }
        break;
      case "launcher":
        playOr("sfx-bowling-fire.mp3", 0.86, false, () => {
          this.tone(120, 0.28, "sawtooth", 0.3, 0.35);
          this.noise(0.22, 0.42, 500, 0.7);
        });
        break;
      case "launcherReady":
        playOr("sfx-unlock.mp3", 0.72, false, () => {
          [587, 784, 1046].forEach((f, i) => this.tone(f, 0.12, "triangle", 0.2, 0, i * 0.055));
        });
        break;
      case "transform":
        playOr("sfx-transform.mp3", 0.86, false, () => {
          this.tone(160, 0.55, "sawtooth", 0.22, 2.2);
          this.noise(0.35, 0.35, 1200, 0.9, 0.1);
        });
        break;
      case "crow":
        playOr("sfx-crow.mp3", 0.72, true, () => {
          this.tone(840, 0.16, "sawtooth", 0.14, 0.65);
          this.tone(740, 0.14, "sawtooth", 0.12, 0.7, 0.18);
        });
        break;
      case "crash":
        playOr("sfx-crash.mp3", 0.88, false, () => {
          this.noise(0.45, 0.5, 700, 0.6);
          this.tone(110, 0.4, "square", 0.3, 0.35);
        });
        break;
      case "steam":
        playOr("sfx-steam.mp3", 0.65, true, () => {
          this.noise(0.32, 0.22, 3400, 1.2);
        });
        break;
      case "giggle": {
        const gid = this.nextLucyGiggleId();
        if (!this.playOneShot(gid, 0.8, false)) {
          [920, 1120, 980, 1240].forEach((f, i) => this.tone(f, 0.07, "sine", 0.12, 1.05, i * 0.065));
        }
        break;
      }
      case "unlock":
        playOr("sfx-unlock.mp3", 0.82, false, () => {
          [440, 554.37, 659.25, 880].forEach((f, i) => this.tone(f, 0.22, "triangle", 0.2, 0, i * 0.09));
        });
        break;
      case "menu":
        this.tone(e.kind === "move" ? 660 : e.kind === "back" ? 440 : 880, 0.055, "triangle", 0.09);
        break;
      default:
        break;
    }
  }

  /**
   * Lookahead synth fallback scheduler: runs ONLY while a decoded MP3 loop isn't yet playing
   * (zero silence during network download or offline fallback; halts immediately once MP3 starts).
   */
  tickMusic() {
    const c = this.ctx;
    if (
      !c ||
      c.state !== "running" ||
      !this.musicGain ||
      !this.musicOn ||
      !this.desiredMusic ||
      this.activeMusicNode !== null ||
      this.lastFlags.hidden ||
      this.lastFlags.paused ||
      this.lastFlags.loading
    ) {
      this.nextNote = 0;
      return;
    }
    const g = GROOVES[this.desiredGroove] ?? GROOVES.bertie;
    const beat = 60 / (g.bpm * this.desiredRate);
    if (this.nextNote < c.currentTime) this.nextNote = c.currentTime + 0.05;
    while (this.nextNote < c.currentTime + 0.18) {
      const bar = Math.floor(this.step / 4) % g.roots.length;
      const b = this.step % 4;
      const when = this.nextNote - c.currentTime;
      const root = g.roots[bar];
      const chord = g.chords[bar];
      const synthScale = SYNTH_GAIN_LEVEL / MUSIC_GAIN_LEVEL;
      if (b % 2 === 0) {
        this.tone(b === 0 ? root : root * 1.5, beat * 0.85, g.bassWave, 0.4 * synthScale, 0, when, this.musicGain);
      } else {
        chord.forEach((f) =>
          this.tone(f, beat * 0.42, g.chordWave, g.chordVol * synthScale, 0, when + beat * g.swing, this.musicGain!),
        );
      }
      this.step++;
      this.nextNote += b % 2 === 0 ? beat * (1 + g.swing) : beat * (1 - g.swing);
    }
  }
}
