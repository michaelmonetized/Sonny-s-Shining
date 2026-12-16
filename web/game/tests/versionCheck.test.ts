import { describe, expect, test } from "bun:test";
import {
  autoReloadDelayMs,
  buildReloadUrl,
  canAutoReloadForSha,
  checkRemoteVersion,
  commitAutoReloadSha,
  normalizeSha,
  RELOAD_GUARD_KEY,
  shouldShowUpdateBanner,
  stripReloadParam,
  VersionMonitor,
  type FetchLike,
  type StorageLike,
  type VersionUpdateInfo,
} from "../engine/versionCheck";

function makeMemStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => {
      m.set(k, v);
    },
  };
}

function makeMockFetch(payload: unknown, ok = true): { fn: FetchLike; calls: Array<{ url: string; init?: RequestInit }> } {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fn: FetchLike = async (input, init) => {
    calls.push({ url: input, init });
    return {
      ok,
      json: async () => payload,
    };
  };
  return { fn, calls };
}

describe("Stale-Tab Version Check & Safe Auto-Reload Policy", () => {
  test("normalizeSha validates 7..40 hex SHAs and rejects dev/HTML/invalid strings", () => {
    expect(normalizeSha("5e91951")).toBe("5e91951");
    expect(normalizeSha("5E91951DB08ECA723A822CD600CE2E349A668A4B")).toBe("5e91951");
    expect(normalizeSha("dev")).toBeNull();
    expect(normalizeSha("dev-local")).toBeNull();
    expect(normalizeSha("<html>captive portal</html>")).toBeNull();
    expect(normalizeSha("12345")).toBeNull();
    expect(normalizeSha(null)).toBeNull();
  });

  test("checkRemoteVersion fetches with cache: no-store and detects updates ONLY when SHAs differ", async () => {
    // Matching SHA (including full commit hash vs short 7-char SHA) -> null
    const same = makeMockFetch({ sha: "5e91951", commit: "5e91951db08eca723a822cd600ce2e349a668a4b" });
    expect(
      await checkRemoteVersion({ bundledSha: "5e91951", fetchFn: same.fn, nowMs: 12345 }),
    ).toBeNull();
    expect(same.calls.length).toBe(1);
    expect(same.calls[0].url).toBe("/game/version.json?t=12345");
    expect(same.calls[0].init?.cache).toBe("no-store");

    // Different SHA -> returns update info
    const diff = makeMockFetch({ sha: "abc1234", commit: "abc1234567890abcdef1234567890abcdef12345" });
    expect(
      await checkRemoteVersion({ bundledSha: "5e91951", fetchFn: diff.fn, nowMs: 22222 }),
    ).toEqual({ currentSha: "5e91951", latestSha: "abc1234" });

    // Local dev bundle short-circuits without hitting fetch
    const devFetch = makeMockFetch({ sha: "abc1234" });
    expect(await checkRemoteVersion({ bundledSha: "dev", fetchFn: devFetch.fn })).toBeNull();
    expect(devFetch.calls.length).toBe(0);

    // Non-OK HTTP or malformed JSON -> null (never false-positive banner)
    const errFetch = makeMockFetch({ sha: "abc1234" }, false);
    expect(await checkRemoteVersion({ bundledSha: "5e91951", fetchFn: errFetch.fn })).toBeNull();
    const badJson = makeMockFetch({ sha: "not-a-sha!" }, true);
    expect(await checkRemoteVersion({ bundledSha: "5e91951", fetchFn: badJson.fn })).toBeNull();
  });

  test("VersionMonitor throttles regular checks, honors force=true (pageshow persisted), and fires onUpdate only on mismatch", async () => {
    let now = 10_000;
    let remoteSha = "5e91951";
    const updates: VersionUpdateInfo[] = [];
    let fetchCount = 0;
    const monitor = new VersionMonitor({
      bundledSha: "5e91951",
      nowFn: () => now,
      throttleMs: 10_000,
      fetchFn: async (_url, init) => {
        fetchCount++;
        expect(init?.cache).toBe("no-store");
        return { ok: true, json: async () => ({ sha: remoteSha }) };
      },
      onUpdate: (info) => updates.push(info),
    });

    // Startup check -> same SHA, no banner
    expect(await monitor.check(true)).toBeNull();
    expect(fetchCount).toBe(1);
    expect(updates.length).toBe(0);

    // Within throttle window -> skipped when force=false
    now += 3_000;
    remoteSha = "def5678";
    expect(await monitor.check(false)).toBeNull();
    expect(fetchCount).toBe(1);

    // Forced check (e.g., iOS Safari bfcache pageshow persisted=true) -> detects new SHA immediately!
    expect(await monitor.check(true)).toEqual({ currentSha: "5e91951", latestSha: "def5678" });
    expect(fetchCount).toBe(2);
    expect(updates).toEqual([{ currentSha: "5e91951", latestSha: "def5678" }]);

    // Subsequent check with same new SHA does not duplicate onUpdate callback
    now += 15_000;
    await monitor.check(false);
    expect(fetchCount).toBe(3);
    expect(updates.length).toBe(1);

    // Disposed monitor ignores checks
    monitor.dispose();
    remoteSha = "999aaaa";
    expect(await monitor.check(true)).toBeNull();
    expect(fetchCount).toBe(3);
  });

  test("banner & auto-reload rules protect active mid-fight play and cancel cleanly on unpause", () => {
    // Gate & Title: show banner + 1500ms auto-reload
    expect(shouldShowUpdateBanner({ gate: true, scene: "title", paused: false, panel: null })).toBe(true);
    expect(autoReloadDelayMs({ gate: true, scene: "title", paused: false, panel: null })).toBe(1500);
    expect(shouldShowUpdateBanner({ gate: false, scene: "title", paused: false, panel: null })).toBe(true);
    expect(autoReloadDelayMs({ gate: false, scene: "title", paused: false, panel: null })).toBe(1500);

    // Paused mid-fight: show banner + 2500ms cancellable countdown (unless settings/controls panel open)
    expect(shouldShowUpdateBanner({ gate: false, scene: "boss", paused: true, panel: null })).toBe(true);
    expect(autoReloadDelayMs({ gate: false, scene: "boss", paused: true, panel: null })).toBe(2500);
    expect(autoReloadDelayMs({ gate: false, scene: "boss", paused: true, panel: "settings" })).toBeNull();

    // Active unpaused gameplay & finisher cinematic: NEVER show banner mid-fight/cutscene and NEVER auto-reload!
    for (const scene of ["room", "boss", "chase", "labyrinth", "finisher"] as const) {
      expect(shouldShowUpdateBanner({ gate: false, scene, paused: false, panel: null })).toBe(false);
      expect(autoReloadDelayMs({ gate: false, scene, paused: false, panel: null })).toBeNull();
    }

    // Resuming from pause cancels scheduled reload timer before firing (no mid-fight reload!)
    let reloaded = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const pausedDelay = autoReloadDelayMs({ gate: false, scene: "room", paused: true, panel: null });
    expect(pausedDelay).toBe(2500);
    timer = setTimeout(() => {
      reloaded = true;
    }, pausedDelay!);
    // Player hits Resume before 2500ms -> active play returns null -> cancel timer
    expect(autoReloadDelayMs({ gate: false, scene: "room", paused: false, panel: null })).toBeNull();
    clearTimeout(timer);
    expect(reloaded).toBe(false);
  });

  test("sessionStorage loop guard allows single auto-reload per SHA and aborts safely if storage throws/drops writes", () => {
    const mem = makeMemStorage();
    expect(canAutoReloadForSha(mem, "abc1234")).toBe(true);
    expect(commitAutoReloadSha(mem, "abc1234")).toBe(true);
    expect(mem.getItem(RELOAD_GUARD_KEY)).toBe("abc1234");
    // Same SHA will NOT auto-reload a second time (zero infinite reload loops!)
    expect(canAutoReloadForSha(mem, "abc1234")).toBe(false);
    // A newer deploy SHA can auto-reload once again
    expect(canAutoReloadForSha(mem, "def5678")).toBe(true);

    // Throwing storage (Safari Private Mode / restricted WebView) -> aborts auto-reload safely
    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(canAutoReloadForSha(throwingStorage, "abc1234")).toBe(false);
    expect(commitAutoReloadSha(throwingStorage, "abc1234")).toBe(false);

    // Silent drop storage (writes don't stick) -> readback check catches it & aborts!
    const noopStorage: StorageLike = {
      getItem: () => null,
      setItem: () => undefined,
    };
    expect(commitAutoReloadSha(noopStorage, "abc1234")).toBe(false);
  });

  test("buildReloadUrl & stripReloadParam preserve query params cleanly", () => {
    const busted = buildReloadUrl("https://sonnys-shining.vercel.app/play?level=bertie&boss=1", "abc1234");
    expect(busted).toBe("https://sonnys-shining.vercel.app/play?level=bertie&boss=1&_v=abc1234");
    expect(stripReloadParam(busted)).toBe("https://sonnys-shining.vercel.app/play?level=bertie&boss=1");
    expect(stripReloadParam("https://sonnys-shining.vercel.app/play?level=bertie")).toBeNull();
  });
});
