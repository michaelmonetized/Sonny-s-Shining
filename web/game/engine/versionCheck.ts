/**
 * Stale-tab version detection & safe auto-reload policy.
 * Compares the SHA baked into the running JS bundle against fresh /game/version.json
 * (fetched with cache: "no-store") at startup, visibilitychange, pageshow(persisted), and online.
 * DOM-free core helpers so every edge case (mismatch, Safari Private Mode, loop guard,
 * mid-fight protection, pause-countdown cancellation) is deterministically unit-testable.
 */
export const RELOAD_GUARD_KEY = "sonnys-shining/reloaded-for-sha";

export interface VersionUpdateInfo {
  currentSha: string;
  latestSha: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface VersionCheckContext {
  gate: boolean;
  scene: string;
  paused: boolean;
  panel: string | null;
}

const VALID_SHA_RE = /^[0-9a-f]{7,40}$/i;

export function normalizeSha(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toLowerCase();
  if (!VALID_SHA_RE.test(trimmed)) return null;
  return trimmed.slice(0, 7);
}

/** True when the player is on a screen where showing the update banner never blocks active combat. */
export function shouldShowUpdateBanner(ctx: VersionCheckContext): boolean {
  if (ctx.gate) return true;
  if (ctx.paused) return true;
  return ctx.scene === "title" || ctx.scene === "levelSelect" || ctx.scene === "gameover";
}

/**
 * Delay (ms) before safe auto-reload, or null when auto-reload MUST NOT fire (active mid-fight!).
 * - Gate / Title (no sub-panel): 1500 ms so the banner is visible before refreshing.
 * - Paused gameplay (no sub-panel): 2500 ms cancellable countdown (resuming cancels immediately).
 * - Unpaused gameplay / cutscenes / sub-panels: null (never interrupt an active fight!).
 */
export function autoReloadDelayMs(ctx: VersionCheckContext): number | null {
  if (ctx.panel !== null) return null;
  if (ctx.gate) return 1500;
  if (ctx.scene === "title") return 1500;
  if (ctx.paused) return 2500;
  return null;
}

/** Check whether auto-reload has NOT yet been attempted for `latestSha` (false if storage unreadable). */
export function canAutoReloadForSha(storage: StorageLike | null | undefined, latestSha: string): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(RELOAD_GUARD_KEY) !== latestSha;
  } catch {
    return false;
  }
}

/**
 * Write-then-readback commit of `latestSha` right before navigating.
 * Returns true ONLY if storage actually persisted the value — if Safari Private Mode or a
 * restricted WebView throws or drops writes, returns false to prevent an infinite reload loop.
 */
export function commitAutoReloadSha(storage: StorageLike | null | undefined, latestSha: string): boolean {
  if (!storage) return false;
  try {
    storage.setItem(RELOAD_GUARD_KEY, latestSha);
    return storage.getItem(RELOAD_GUARD_KEY) === latestSha;
  } catch {
    return false;
  }
}

/** Build a cache-busting reload URL preserving existing query params (?level=, ?unlock=, etc.). */
export function buildReloadUrl(currentHref: string, latestSha: string): string {
  const url = new URL(currentHref);
  url.searchParams.set("_v", latestSha);
  return url.toString();
}

/** Strip transient `?_v=` param from URL cleanly without altering other query params. */
export function stripReloadParam(currentHref: string): string | null {
  const url = new URL(currentHref);
  if (!url.searchParams.has("_v")) return null;
  url.searchParams.delete("_v");
  return url.toString();
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

export interface CheckVersionOptions {
  bundledSha: string;
  fetchFn: FetchLike;
  nowMs?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  endpoint?: string;
}

/**
 * Fetch `/game/version.json` with `cache: "no-store"` and compare against `bundledSha`.
 * Returns `VersionUpdateInfo` ONLY when both SHAs are valid 7+ hex SHAs and differ; otherwise `null`.
 */
export async function checkRemoteVersion(opts: CheckVersionOptions): Promise<VersionUpdateInfo | null> {
  const currentSha = normalizeSha(opts.bundledSha);
  if (!currentSha) return null;

  const endpoint = opts.endpoint ?? "/game/version.json";
  const sep = endpoint.includes("?") ? "&" : "?";
  const url = `${endpoint}${sep}t=${Math.floor(opts.nowMs ?? Date.now())}`;

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const onOuterAbort = () => controller?.abort();
  if (opts.signal && controller) {
    if (opts.signal.aborted) return null;
    opts.signal.addEventListener("abort", onOuterAbort, { once: true });
  }
  if (controller && (opts.timeoutMs ?? 6000) > 0) {
    timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 6000);
  }

  try {
    const res = await opts.fetchFn(url, {
      cache: "no-store",
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { sha?: unknown; commit?: unknown } | null;
    if (!data || typeof data !== "object") return null;
    const latestSha = normalizeSha(data.sha) ?? normalizeSha(data.commit);
    if (!latestSha || latestSha === currentSha) return null;
    return { currentSha, latestSha };
  } catch {
    return null;
  } finally {
    if (timer !== null) clearTimeout(timer);
    if (opts.signal && controller) opts.signal.removeEventListener("abort", onOuterAbort);
  }
}

export interface VersionMonitorOptions {
  bundledSha: string;
  fetchFn: FetchLike;
  nowFn?: () => number;
  throttleMs?: number;
  timeoutMs?: number;
  onUpdate: (info: VersionUpdateInfo) => void;
}

/** Deduplicated, throttled, abort-safe monitor for startup / visibilitychange / pageshow / online checks. */
export class VersionMonitor {
  private inFlight = false;
  private lastCheckMs = -Infinity;
  private disposed = false;
  private abortCtrl: AbortController | null = null;
  private detected: VersionUpdateInfo | null = null;
  private readonly nowFn: () => number;
  private readonly throttleMs: number;
  private readonly timeoutMs: number;

  constructor(private readonly opts: VersionMonitorOptions) {
    this.nowFn = opts.nowFn ?? (() => Date.now());
    this.throttleMs = opts.throttleMs ?? 10_000;
    this.timeoutMs = opts.timeoutMs ?? 6_000;
  }

  getUpdate(): VersionUpdateInfo | null {
    return this.detected;
  }

  async check(force = false): Promise<VersionUpdateInfo | null> {
    if (this.disposed) return null;
    const now = this.nowFn();
    if (this.inFlight) return this.detected;
    if (!force && now - this.lastCheckMs < this.throttleMs) return this.detected;

    this.inFlight = true;
    this.lastCheckMs = now;
    this.abortCtrl = typeof AbortController === "function" ? new AbortController() : null;
    try {
      const info = await checkRemoteVersion({
        bundledSha: this.opts.bundledSha,
        fetchFn: this.opts.fetchFn,
        nowMs: now,
        timeoutMs: this.timeoutMs,
        signal: this.abortCtrl?.signal,
      });
      if (!this.disposed && info) {
        const changed = !this.detected || this.detected.latestSha !== info.latestSha;
        this.detected = info;
        if (changed) this.opts.onUpdate(info);
      }
      return this.detected;
    } finally {
      this.inFlight = false;
      this.abortCtrl = null;
    }
  }

  dispose() {
    this.disposed = true;
    this.abortCtrl?.abort();
    this.abortCtrl = null;
  }
}
