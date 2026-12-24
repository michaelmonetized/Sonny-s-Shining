/**
 * Pure, DI-testable pre-rendered Blender fatality video controller.
 *
 * Ownership & iOS Safari guarantees:
 * - Video media clock is the master timeline (`requestVideoFrameCallback` when available,
 *   else `video.currentTime`), driving `g.sf = floor(mediaTime * 60)` so WebAudio SFX beats
 *   (`audio.cueFinisherBeat`) never drift early on mobile decode latency.
 * - Prefetches active boss MP4 into a Blob ObjectURL during `bossCard`/`boss` (0 KB on Title/Map/Room),
 *   revoking prior ObjectURLs cleanly (never revoking an actively bound src) and skipping prefetch under
 *   `navigator.connection.saveData`.
 * - Single persistent `<video>` unlocked on real iOS activation gestures (`touchend`/`click`/`pointerup`)
 *   and kept rendered (`display: block; opacity: 0` while waiting) so WebKit decodes frame 0 cleanly.
 * - Bounded startup (2.4s normal / 5.5s preview) and mid-play stall (1.5s) deadlines fall back
 *   seamlessly to the existing 2D canvas cinematic (`2d-fallback`) with zero 1st-view soft-locks.
 * - `ended` flush guarantees H.264 durations like 6.499s always reach `FATAL_FRAMES` (390) without
 *   falsely ending Replays while seeking back to `t = 0`.
 * - Monotonic epoch `token` guards all async events across Replay, Next Boss, exit, and dispose.
 */
import { BUNDLED_BUILD_SHA } from "../core/buildVersion";
import type { BossId } from "../data/types";
import { FATAL_DIRECTOR_FRAMES } from "../render/fatalityDirector";

export interface FatalityVideoAsset {
  bossId: BossId;
  mp4: string;
  poster: string;
  fps: number;
  renderFrames: number;
  durationSec: number;
}

export const FATALITY_VIDEO_MANIFEST: Record<BossId, FatalityVideoAsset> = {
  bertie: {
    bossId: "bertie",
    mp4: "/game/fatalities/bertie.mp4",
    poster: "/game/fatalities/bertie-poster.webp",
    fps: 30,
    renderFrames: 196,
    durationSec: 6.533,
  },
  charlie: {
    bossId: "charlie",
    mp4: "/game/fatalities/charlie.mp4",
    poster: "/game/fatalities/charlie-poster.webp",
    fps: 30,
    renderFrames: 196,
    durationSec: 6.533,
  },
  desi: {
    bossId: "desi",
    mp4: "/game/fatalities/desi.mp4",
    poster: "/game/fatalities/desi-poster.webp",
    fps: 30,
    renderFrames: 196,
    durationSec: 6.533,
  },
  tippi: {
    bossId: "tippi",
    mp4: "/game/fatalities/tippi.mp4",
    poster: "/game/fatalities/tippi-poster.webp",
    fps: 30,
    renderFrames: 196,
    durationSec: 6.533,
  },
  bessie: {
    bossId: "bessie",
    mp4: "/game/fatalities/bessie.mp4",
    poster: "/game/fatalities/bessie-poster.webp",
    fps: 30,
    renderFrames: 196,
    durationSec: 6.533,
  },
  harry: {
    bossId: "harry",
    mp4: "/game/fatalities/harry.mp4",
    poster: "/game/fatalities/harry-poster.webp",
    fps: 30,
    renderFrames: 196,
    durationSec: 6.533,
  },
  ivy: {
    bossId: "ivy",
    mp4: "/game/fatalities/ivy.mp4",
    poster: "/game/fatalities/ivy-poster.webp",
    fps: 30,
    renderFrames: 196,
    durationSec: 6.533,
  },
  kewpie: {
    bossId: "kewpie",
    mp4: "/game/fatalities/kewpie.mp4",
    poster: "/game/fatalities/kewpie-poster.webp",
    fps: 30,
    renderFrames: 196,
    durationSec: 6.533,
  },
};

export function versionedFatalityUrl(url: string, buildSha = BUNDLED_BUILD_SHA): string {
  const v = buildSha && buildSha !== "dev" ? buildSha : "";
  if (!v) return url;
  return `${url}?v=${encodeURIComponent(v)}`;
}

export type FatalityVideoStatus =
  | "idle"
  | "prefetching"
  | "waiting"
  | "playing"
  | "paused"
  | "ended"
  | "fallback";

export interface VideoFrameCallbackMeta {
  mediaTime: number;
}

/** Minimal HTMLVideoElement contract for DOM-free Bun DI unit tests. */
export interface VideoElementLike {
  src: string;
  muted: boolean;
  defaultMuted?: boolean;
  playsInline?: boolean;
  preload?: string;
  currentTime: number;
  readonly duration: number;
  readonly readyState: number;
  readonly paused: boolean;
  readonly ended: boolean;
  readonly seeking?: boolean;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  load(): void;
  play(): Promise<void> | void;
  pause(): void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
  requestVideoFrameCallback?: (cb: (now: number, meta: VideoFrameCallbackMeta) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
}

export interface FatalityVideoDeps {
  fetchFn?: (url: string, init?: RequestInit) => Promise<{ ok: boolean; blob(): Promise<Blob> }>;
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
  nowMs?: () => number;
  isSaveData?: () => boolean;
  buildSha?: string;
  startupTimeoutMs?: number;
  previewStartupTimeoutMs?: number;
  stallTimeoutMs?: number;
}

export interface VideoSyncSample {
  status: FatalityVideoStatus;
  /** True when `<video>` has decoded at least one frame and should be opaque on stage. */
  videoVisible: boolean;
  /** Target 60 Hz sim frame derived from mediaTime (0..FATAL_DIRECTOR_FRAMES). */
  targetSf: number;
  mediaTime: number;
}

export class FatalityVideoController {
  private video: VideoElementLike | null;
  private deps: Required<
    Pick<
      FatalityVideoDeps,
      "nowMs" | "isSaveData" | "buildSha" | "startupTimeoutMs" | "previewStartupTimeoutMs" | "stallTimeoutMs"
    >
  > &
    Pick<FatalityVideoDeps, "fetchFn" | "createObjectURL" | "revokeObjectURL">;

  private status: FatalityVideoStatus = "idle";
  private pausedFromStatus: "waiting" | "playing" | null = null;
  private hiddenAtMs: number | null = null;
  private activeBoss: BossId | null = null;
  private token = 0;
  private disposed = false;
  private unlocked = false;
  private hidden = false;
  private hasFirstFrame = false;
  private seekingToStart = false;
  private startupDeadlineMs = 0;
  private lastAdvanceMs = 0;
  private lastMediaTime = 0;
  private latestRvfcMediaTime: number | null = null;
  private rvfcHandle: number | null = null;

  // Prefetched Blob ObjectURL cache (1 active boss at a time to keep RAM tiny on iPhone!)
  private blobBoss: BossId | null = null;
  private blobUrl: string | null = null;
  private pendingRevokeUrls: string[] = [];
  private prefetchBoss: BossId | null = null;
  private prefetchAbort: AbortController | null = null;
  private prefetchFailures = new Map<BossId, { attempts: number; retryAfterMs: number }>();

  private boundListeners: Array<[string, () => void]> = [];

  constructor(video: VideoElementLike | null, deps: FatalityVideoDeps = {}) {
    this.video = video;
    this.deps = {
      fetchFn: deps.fetchFn ?? (typeof fetch === "function" ? (u, i) => fetch(u, i) : undefined),
      createObjectURL:
        deps.createObjectURL ??
        (typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? (b) => URL.createObjectURL(b) : undefined),
      revokeObjectURL:
        deps.revokeObjectURL ??
        (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function" ? (u) => URL.revokeObjectURL(u) : undefined),
      nowMs: deps.nowMs ?? (() => (typeof performance !== "undefined" ? performance.now() : Date.now())),
      isSaveData:
        deps.isSaveData ??
        (() => {
          try {
            const nav = navigator as unknown as { connection?: { saveData?: boolean } };
            return Boolean(nav?.connection?.saveData);
          } catch {
            return false;
          }
        }),
      buildSha: deps.buildSha ?? BUNDLED_BUILD_SHA,
      startupTimeoutMs: deps.startupTimeoutMs ?? 2400,
      previewStartupTimeoutMs: deps.previewStartupTimeoutMs ?? 5500,
      stallTimeoutMs: deps.stallTimeoutMs ?? 1500,
    };

    if (this.video) {
      this.applySafariAttributes(this.video);
    }
  }

  private applySafariAttributes(v: VideoElementLike) {
    v.muted = true;
    if ("defaultMuted" in v) v.defaultMuted = true;
    if ("playsInline" in v) v.playsInline = true;
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    v.setAttribute("webkit-playsinline", "");
    v.setAttribute("disablepictureinpicture", "");
    v.setAttribute("disableremoteplayback", "");
  }

  getStatus(): FatalityVideoStatus {
    return this.status;
  }

  getActiveBoss(): BossId | null {
    return this.activeBoss;
  }

  isVisible(): boolean {
    return (
      this.video !== null &&
      this.hasFirstFrame &&
      (this.status === "playing" || this.status === "paused" || this.status === "ended")
    );
  }

  /**
   * Call inside real iOS user activation handlers (`touchend`/`click`/`pointerup`) while idle so
   * Safari marks the persistent `<video>` element as gesture-activated before programmatic rAF playback.
   * Does not latch `unlocked = true` until `play()` resolves (or rejects with AbortError), allowing
   * subsequent taps to retry if an early `pointerdown` was rejected.
   */
  unlockFromGesture(): void {
    if (this.disposed || this.unlocked || !this.video || this.status !== "idle") return;
    const v = this.video;
    this.applySafariAttributes(v);
    try {
      const p = v.play();
      if (p && typeof (p as Promise<void>).then === "function") {
        void (p as Promise<void>)
          .then(() => {
            this.unlocked = true;
            if (!this.disposed && this.status === "idle") {
              try {
                v.pause();
              } catch {
                /* ignore */
              }
            }
          })
          .catch((err: unknown) => {
            const name = err && typeof err === "object" && "name" in err ? String((err as { name?: unknown }).name) : "";
            if (name === "AbortError") {
              this.unlocked = true;
            }
          });
      } else {
        this.unlocked = true;
        v.pause();
      }
    } catch {
      /* ignore gesture priming error when src is empty */
    }
  }

  /**
   * Prefetch a boss's MP4 into an in-memory Blob ObjectURL during `bossCard`/`boss` or `?fatality=1`.
   * Zero bytes fetched on Title/Map/Room; respects `saveData`.
   */
  prefetch(bossId: BossId): void {
    if (this.disposed || !this.video) return;
    if (this.deps.isSaveData()) return;
    if (this.blobBoss === bossId && this.blobUrl) return;
    if (this.prefetchBoss === bossId) return;
    if (!this.deps.fetchFn || !this.deps.createObjectURL) return;

    // Back off failed prefetches (max 2 attempts, 10s cooldown) so offline/404 never spams 60 req/s!
    const now = this.deps.nowMs();
    const fail = this.prefetchFailures.get(bossId);
    if (fail && (fail.attempts >= 2 || now < fail.retryAfterMs)) return;

    this.cancelPrefetch();
    this.prefetchBoss = bossId;
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
    this.prefetchAbort = ac;
    const asset = FATALITY_VIDEO_MANIFEST[bossId];
    const fetchUrl = versionedFatalityUrl(asset.mp4, this.deps.buildSha);

    void this.deps
      .fetchFn(fetchUrl, ac ? { signal: ac.signal } : undefined)
      .then((res) => {
        if (!res.ok) throw new Error("fetch failed");
        return res.blob();
      })
      .then((blob) => {
        if (this.disposed || this.prefetchBoss !== bossId) return;
        this.prefetchBoss = null;
        this.prefetchAbort = null;
        this.prefetchFailures.delete(bossId);
        const nextUrl = this.deps.createObjectURL!(blob);
        this.revokeBlob();
        this.blobBoss = bossId;
        this.blobUrl = nextUrl;
      })
      .catch(() => {
        if (this.prefetchBoss === bossId) {
          this.prefetchBoss = null;
          this.prefetchAbort = null;
          const prev = this.prefetchFailures.get(bossId)?.attempts ?? 0;
          this.prefetchFailures.set(bossId, {
            attempts: prev + 1,
            retryAfterMs: this.deps.nowMs() + 10_000,
          });
        }
      });
  }

  private cancelPrefetch() {
    if (this.prefetchAbort) {
      try {
        this.prefetchAbort.abort();
      } catch {
        /* ignore */
      }
      this.prefetchAbort = null;
    }
    this.prefetchBoss = null;
  }

  private flushPendingRevokes(force = false) {
    if (!this.deps.revokeObjectURL || this.pendingRevokeUrls.length === 0) return;
    const keep: string[] = [];
    for (const u of this.pendingRevokeUrls) {
      if (!force && this.video && this.video.src === u) {
        keep.push(u);
      } else {
        try {
          this.deps.revokeObjectURL(u);
        } catch {
          /* ignore */
        }
      }
    }
    this.pendingRevokeUrls = keep;
  }

  private revokeBlob(force = false) {
    const oldUrl = this.blobUrl;
    this.blobUrl = null;
    this.blobBoss = null;
    if (oldUrl && this.deps.revokeObjectURL) {
      if (!force && this.video && this.video.src === oldUrl) {
        this.pendingRevokeUrls.push(oldUrl);
      } else {
        try {
          this.deps.revokeObjectURL(oldUrl);
        } catch {
          /* ignore */
        }
      }
    }
    this.flushPendingRevokes(force);
  }

  private cancelRvfc() {
    if (this.rvfcHandle !== null && this.video?.cancelVideoFrameCallback) {
      try {
        this.video.cancelVideoFrameCallback(this.rvfcHandle);
      } catch {
        /* ignore */
      }
    }
    this.rvfcHandle = null;
  }

  private clearVideoListeners() {
    if (this.video) {
      for (const [ev, fn] of this.boundListeners) {
        this.video.removeEventListener(ev, fn);
      }
    }
    this.cancelRvfc();
    this.boundListeners = [];
  }

  private addVideoListener(type: string, fn: () => void) {
    if (!this.video) return;
    this.video.addEventListener(type, fn);
    this.boundListeners.push([type, fn]);
  }

  private armRvfc(epoch: number) {
    const v = this.video;
    if (!v || !v.requestVideoFrameCallback || this.rvfcHandle !== null) return;
    const onFrame = (_now: number, meta: VideoFrameCallbackMeta) => {
      if (this.disposed || epoch !== this.token) return;
      this.rvfcHandle = null;
      if (this.seekingToStart) return;
      this.latestRvfcMediaTime = meta.mediaTime;
      if (!this.hasFirstFrame) {
        this.hasFirstFrame = true;
        if (this.status === "waiting") {
          this.status = "playing";
        }
      }
      this.lastAdvanceMs = this.deps.nowMs();
      this.lastMediaTime = meta.mediaTime;
      if (this.status === "playing") {
        this.armRvfc(epoch);
      }
    };
    try {
      this.rvfcHandle = v.requestVideoFrameCallback(onFrame);
    } catch {
      this.rvfcHandle = null;
    }
  }

  private invokePlay(epoch: number) {
    const v = this.video;
    if (this.disposed || !v || epoch !== this.token || this.hidden || this.seekingToStart) return;
    try {
      const res = v.play();
      if (res && typeof (res as Promise<void>).then === "function") {
        void (res as Promise<void>)
          .then(() => {
            this.unlocked = true;
          })
          .catch(() => {
            if (!this.disposed && epoch === this.token) {
              this.enterFallback();
            }
          });
      } else {
        this.unlocked = true;
      }
    } catch {
      this.enterFallback();
    }
  }

  /** Begin playing a boss's pre-rendered Blender fatality from t=0. */
  startPlayback(bossId: BossId, isPreview: boolean): void {
    const v = this.video;
    const epoch = ++this.token;
    this.clearVideoListeners();
    this.activeBoss = bossId;
    this.hasFirstFrame = false;
    this.seekingToStart = false;
    this.pausedFromStatus = null;
    this.hiddenAtMs = null;
    this.latestRvfcMediaTime = null;
    this.lastMediaTime = 0;

    if (this.disposed || !v) {
      this.status = "fallback";
      return;
    }

    const now = this.deps.nowMs();
    this.lastAdvanceMs = now;
    this.startupDeadlineMs = now + (isPreview ? this.deps.previewStartupTimeoutMs : this.deps.startupTimeoutMs);
    this.status = this.hidden ? "paused" : "waiting";
    if (this.hidden) {
      this.pausedFromStatus = "waiting";
      this.hiddenAtMs = now;
    }

    const asset = FATALITY_VIDEO_MANIFEST[bossId];
    const networkSrc = versionedFatalityUrl(asset.mp4, this.deps.buildSha);
    const useBlob = this.blobBoss === bossId && Boolean(this.blobUrl);
    const desiredSrc = useBlob ? this.blobUrl! : networkSrc;

    // Avoid double-downloading the MP4 on slow mobile connections if prefetch is still in flight
    if (!useBlob && this.prefetchBoss === bossId) {
      this.cancelPrefetch();
    }

    this.applySafariAttributes(v);
    v.preload = "auto";

    const onLoadedData = () => {
      if (this.disposed || epoch !== this.token || this.seekingToStart) return;
      if (v.readyState >= 2) {
        this.hasFirstFrame = true;
      }
    };
    const onPlaying = () => {
      if (this.disposed || epoch !== this.token || this.seekingToStart || this.hidden) return;
      this.unlocked = true;
      this.hasFirstFrame = true;
      this.lastAdvanceMs = this.deps.nowMs();
      if (this.status === "waiting") {
        this.status = "playing";
        this.pausedFromStatus = null;
      }
      this.armRvfc(epoch);
    };
    const onEnded = () => {
      if (this.disposed || epoch !== this.token || this.seekingToStart || this.status === "waiting") return;
      this.hasFirstFrame = true;
      this.status = "ended";
    };
    const onError = () => {
      if (this.disposed || epoch !== this.token) return;
      this.enterFallback();
    };

    this.addVideoListener("loadeddata", onLoadedData);
    this.addVideoListener("playing", onPlaying);
    this.addVideoListener("ended", onEnded);
    this.addVideoListener("error", onError);

    const sameSrc = v.src === desiredSrc || (desiredSrc.startsWith("/") && v.src.endsWith(desiredSrc));

    if (sameSrc && v.readyState >= 1) {
      if (v.currentTime > 0.01 || v.ended || v.seeking) {
        this.seekingToStart = true;
        try {
          v.pause();
        } catch {
          /* ignore */
        }
        const onSeeked = () => {
          if (this.disposed || epoch !== this.token) return;
          // Ignore stale `seeked` events from a prior `skipToEndFrame()`!
          if (v.currentTime > 0.15) return;
          this.seekingToStart = false;
          v.removeEventListener("seeked", onSeeked);
          this.invokePlay(epoch);
        };
        this.addVideoListener("seeked", onSeeked);
        try {
          v.currentTime = 0;
        } catch {
          this.seekingToStart = false;
          this.invokePlay(epoch);
        }
      } else {
        this.invokePlay(epoch);
      }
    } else {
      v.src = desiredSrc;
      v.load();
      this.invokePlay(epoch);
    }
  }

  /** Called every rAF while in `finisher` (`fatal`) to sample master media clock & stall guards. */
  sampleSync(): VideoSyncSample {
    const v = this.video;
    const now = this.deps.nowMs();

    if (this.disposed || !v || this.status === "fallback" || this.status === "idle") {
      return { status: "fallback", videoVisible: false, targetSf: 0, mediaTime: 0 };
    }

    if (this.status === "paused") {
      const mt = this.latestRvfcMediaTime ?? (this.seekingToStart ? 0 : v.currentTime || this.lastMediaTime);
      return {
        status: "paused",
        videoVisible: this.isVisible(),
        targetSf: this.hasFirstFrame ? Math.min(FATAL_DIRECTOR_FRAMES, Math.floor(mt * 60)) : 0,
        mediaTime: mt,
      };
    }

    if (this.status === "ended") {
      return {
        status: "ended",
        videoVisible: this.hasFirstFrame,
        targetSf: FATAL_DIRECTOR_FRAMES,
        mediaTime: Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 6.5,
      };
    }

    const isSeeking = this.seekingToStart || Boolean(v.seeking);

    // Waiting for seek-to-0 + first decoded frame
    if (this.status === "waiting") {
      if (!isSeeking && !v.ended) {
        const mt = this.latestRvfcMediaTime ?? (v.currentTime || 0);
        if ((v.readyState >= 2 && !v.paused && mt > 0.005) || (this.hasFirstFrame && !v.paused)) {
          this.status = "playing";
          this.hasFirstFrame = true;
          this.lastAdvanceMs = now;
          this.lastMediaTime = mt;
        }
      }
      if (this.status === "waiting") {
        if (now >= this.startupDeadlineMs) {
          this.enterFallback();
          return { status: "fallback", videoVisible: false, targetSf: 0, mediaTime: 0 };
        }
        return { status: "waiting", videoVisible: false, targetSf: 0, mediaTime: 0 };
      }
    }

    // Only check `v.ended` once actively playing and not seeking back to start!
    if (!isSeeking && v.ended) {
      this.status = "ended";
      this.hasFirstFrame = true;
      return {
        status: "ended",
        videoVisible: true,
        targetSf: FATAL_DIRECTOR_FRAMES,
        mediaTime: Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 6.5,
      };
    }

    // Prefer rVFC presented mediaTime when available so WebAudio cues never fire ahead of the painted frame
    const mt = this.latestRvfcMediaTime !== null ? this.latestRvfcMediaTime : v.currentTime || 0;
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 6.5;

    // Track real media progress to detect mid-playback buffer stalls (prevents 1st-view soft-locks!)
    if (mt > this.lastMediaTime + 0.002) {
      this.lastMediaTime = mt;
      this.lastAdvanceMs = now;
    } else if (!this.hidden && now - this.lastAdvanceMs >= this.deps.stallTimeoutMs) {
      this.enterFallback();
      return {
        status: "fallback",
        videoVisible: false,
        targetSf: Math.min(FATAL_DIRECTOR_FRAMES, Math.floor(mt * 60)),
        mediaTime: mt,
      };
    }

    // Flush completion if container rounded slightly short (e.g. 6.499s < 6.500s)
    if (!isSeeking && mt >= Math.min(dur - 0.02, FATAL_DIRECTOR_FRAMES / 60)) {
      this.status = "ended";
      return { status: "ended", videoVisible: this.hasFirstFrame, targetSf: FATAL_DIRECTOR_FRAMES, mediaTime: mt };
    }

    const targetSf = Math.max(0, Math.min(FATAL_DIRECTOR_FRAMES, Math.floor(mt * 60)));
    return { status: "playing", videoVisible: this.hasFirstFrame, targetSf, mediaTime: mt };
  }

  /** Pause/resume video cleanly on `document.hidden` / `pagehide` / `pageshow` without dropping sync! */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    const v = this.video;
    if (this.disposed || !v) return;
    const now = this.deps.nowMs();
    if (hidden) {
      if (this.status === "playing" || this.status === "waiting") {
        this.pausedFromStatus = this.status;
        this.hiddenAtMs = now;
        this.status = "paused";
        this.cancelRvfc();
        try {
          v.pause();
        } catch {
          /* ignore */
        }
      }
    } else if (this.status === "paused") {
      const epoch = this.token;
      const hiddenDur = this.hiddenAtMs !== null ? Math.max(0, now - this.hiddenAtMs) : 0;
      this.hiddenAtMs = null;
      const prev = this.pausedFromStatus ?? (this.hasFirstFrame ? "playing" : "waiting");
      this.pausedFromStatus = null;
      this.startupDeadlineMs += hiddenDur;
      this.lastAdvanceMs = now;
      this.status = prev;
      if (!this.seekingToStart) {
        this.invokePlay(epoch);
      }
      if (prev === "playing") {
        this.armRvfc(epoch);
      }
    }
  }

  /** Preview-mode `SKIP ▸▸`: pause video and seek cleanly to the held final frame! */
  skipToEndFrame(): void {
    const v = this.video;
    if (this.disposed || !v || this.status === "fallback" || this.status === "idle") return;
    this.status = "ended";
    this.seekingToStart = false;
    this.pausedFromStatus = null;
    this.cancelRvfc();
    // Only hide the poster if the video has actually decoded a frame!
    this.hasFirstFrame = this.hasFirstFrame || v.readyState >= 2;
    try {
      v.pause();
      if (v.readyState >= 1) {
        const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 6.5;
        v.currentTime = Math.max(0, dur - 0.04);
      }
    } catch {
      /* ignore */
    }
  }

  /** Stop active playback when leaving finisher scene; detaches `src` to free iOS hardware decoder. */
  stop(): void {
    this.token++;
    this.clearVideoListeners();
    this.hasFirstFrame = false;
    this.seekingToStart = false;
    this.pausedFromStatus = null;
    this.hiddenAtMs = null;
    this.latestRvfcMediaTime = null;
    this.status = "idle";
    if (this.video) {
      try {
        this.video.pause();
        this.video.removeAttribute("src");
        this.video.load();
      } catch {
        /* ignore */
      }
    }
    this.flushPendingRevokes();
  }

  private enterFallback(): void {
    this.token++;
    this.clearVideoListeners();
    this.hasFirstFrame = false;
    this.seekingToStart = false;
    this.pausedFromStatus = null;
    this.status = "fallback";
    if (this.video) {
      try {
        this.video.pause();
      } catch {
        /* ignore */
      }
    }
  }

  /** Full teardown on unmount — frees iOS hardware video decoder & revokes Blob ObjectURL. */
  dispose(): void {
    this.disposed = true;
    this.token++;
    this.cancelPrefetch();
    this.clearVideoListeners();
    this.status = "idle";
    this.activeBoss = null;
    if (this.video) {
      try {
        this.video.pause();
        this.video.removeAttribute("src");
        this.video.load();
      } catch {
        /* ignore */
      }
    }
    this.revokeBlob(true);
    this.video = null;
  }
}
