/**
 * Phase 3-Overhaul verification suite:
 * - Deterministic 60 Hz animation engine (drawn on twos, variable holds, loop/once, exact hit/muzzle/dust events)
 * - Content-hashed WebP atlas manifest integrity, <= 2048px cap, disk (< 5.2 MB) & decoded RGBA (< 128 MB) budgets
 * - Legacy Bertie cutout removal from STAGE_ASSETS.bertie & render code
 * - Dedicated lazy OverhaulLoader isolation, max-3 concurrency, single decode(), non-deadlock failure recovery
 * - settings.filmGrain save migration & 0 Hz reducedFlashing post-layer / title-card accessibility invariants
 * - Fixed-60 Hz syncFxFromState(fx, g) hitstop freeze, Sonny muzzle flash vs boss throw separation, sprite FX cap
 * - /play?gallery=1 single-step & render smoke + build-time version.json validity
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { getBoss } from "../data/bosses";
import { STAGE_ASSETS, type ImageLike } from "../engine/assets";
import { createOverhaulLoader } from "../engine/overhaulAssets";
import { createBoss } from "../logic/boss";
import { createGame } from "../logic/game";
import { createHealth } from "../logic/health";
import { defaultSave, loadSave, writeSave, type KV } from "../logic/save";
import { clipDuration, createAnim, evaluateClip, playClip, stepAnim } from "../render/anim";
import {
  CLIPS,
  OVERHAUL_DIMS,
  OVERHAUL_FILES,
  OVERHAUL_FRAMES,
  SHARED_OVERHAUL_KEYS,
  STAGE_OVERHAUL_KEYS,
  type OverhaulAtlasKey,
} from "../render/atlasData";
import { createFx, MAX_FX_SPRITES, spawnSpriteFx, syncFxFromState } from "../render/fx";
import { createGalleryState, drawGallery, GALLERY_PAGES, stepGallery } from "../render/gallery";
import type { Fonts } from "../render/hud";
import type { Ctx } from "../render/ink";
import { postLayerParams, titleCardJitter } from "../render/postfx";

const WEB_ROOT = resolve(import.meta.dir, "..", "..");
const OVERHAUL_DIR = join(WEB_ROOT, "public", "game", "overhaul");

function mockCtx(): Ctx {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return new Proxy(
    {
      canvas: { width: 1920, height: 1080 },
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      measureText: (s: string) => ({ width: s.length * 14 }),
    } as Record<string, unknown>,
    {
      get(target, prop) {
        if (prop in target) return target[prop as string];
        return noop;
      },
      set(target, prop, value) {
        target[prop as string] = value;
        return true;
      },
    },
  ) as unknown as Ctx;
}

function makeMemoryStorage(): { kv: KV; calls: number } {
  const map = new Map<string, string>();
  const box = { calls: 0 };
  const kv: KV = {
    getItem(k: string) {
      box.calls++;
      return map.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      box.calls++;
      map.set(k, v);
    },
  };
  return { kv, get calls() { return box.calls; } };
}

describe("Overhaul Animation Engine (anim.ts)", () => {
  test("drawn-on-twos run stride: 8 poses = 16 native ticks, wraps deterministically, fires footstep events", () => {
    const run = CLIPS.sonny_run_side;
    expect(run.frames.length).toBe(8);
    expect(run.hold).toBe(2);
    expect(clipDuration(run)).toBe(16);
    expect(run.loop).toBe(true);

    // Every cel held for exactly 2 consecutive 60 Hz ticks
    for (let t = 0; t < 16; t++) {
      const s = evaluateClip(run, t);
      expect(s.frameIndex).toBe(Math.floor(t / 2));
      expect(s.frameId).toBe(run.frames[Math.floor(t / 2)]);
      expect(s.done).toBe(false);
    }
    // Determinism & looping wrap
    expect(evaluateClip(run, 16).frameIndex).toBe(0);
    expect(evaluateClip(run, 19).frameIndex).toBe(1);
    expect(evaluateClip(run, 2).event).toBe("footstep");
    expect(evaluateClip(run, 10).event).toBe("footstep");
    expect(evaluateClip(run, 3).event).toBeNull();
  });

  test("dash clip: 18 native ticks with anticipation, smear frames, dust event at tick 2, and non-looping clamp", () => {
    const dash = CLIPS.sonny_dodge_side;
    expect(dash.loop).toBe(false);
    expect(clipDuration(dash)).toBe(18);
    expect(evaluateClip(dash, 0).frameIndex).toBe(0); // anticipation squash
    expect(evaluateClip(dash, 2).event).toBe("dust");
    expect(evaluateClip(dash, 17).done).toBe(false);
    const ended = evaluateClip(dash, 18);
    expect(ended.done).toBe(true);
    expect(ended.frameIndex).toBe(dash.frames.length - 1);
    expect(evaluateClip(dash, 99).frameId).toBe(dash.frames[dash.frames.length - 1]);
  });

  test("combat & shoot events align to exact simulation strike ticks and respect allowMirror guard", () => {
    expect(evaluateClip(CLIPS.sonny_light_side, 4).event).toBe("hit");
    expect(clipDuration(CLIPS.sonny_heavy_side)).toBe(32);
    expect(evaluateClip(CLIPS.sonny_heavy_side, 13).event).toBe("hit");
    expect(evaluateClip(CLIPS.sonny_shoot_side, 0).event).toBe("muzzle");
    // Text-bearing front Sonny pose MUST NOT mirror
    expect(CLIPS.sonny_idle_front.allowMirror).toBe(false);
    expect(CLIPS.sonny_run_side.allowMirror).toBe(true);
  });

  test("stepAnim produces identical event stream whether stepped 1 tick at a time or in batches", () => {
    const clip = CLIPS.sonny_heavy_side;
    const a = createAnim(clip.id);
    const b = createAnim(clip.id);
    const eventsA: string[] = [];
    for (let i = 0; i < 40; i++) eventsA.push(...stepAnim(a, clip, 1));
    const eventsB = stepAnim(b, clip, 40);
    expect(eventsA).toEqual(["hit"]);
    expect(eventsB).toEqual(eventsA);
    expect(a.done).toBe(true);
    expect(b.done).toBe(true);

    playClip(a, CLIPS.sonny_dodge_side.id);
    expect(a.tick).toBe(0);
    expect(a.done).toBe(false);
  });
});

describe("Overhaul Atlas Manifest, Disk Integrity & Mobile Budgets", () => {
  test("every packed WebP exists with valid header, <= 2048px dims, < 5.2 MB disk, < 128 MB RGBA RAM", () => {
    const keys = Object.keys(OVERHAUL_FILES) as OverhaulAtlasKey[];
    expect(keys.length).toBeGreaterThanOrEqual(10);

    let totalBytes = 0;
    let totalRgba = 0;

    for (const k of keys) {
      const file = OVERHAUL_FILES[k];
      const abs = join(OVERHAUL_DIR, file);
      expect(existsSync(abs)).toBe(true);

      const sz = statSync(abs).size;
      expect(sz).toBeGreaterThan(256);
      totalBytes += sz;

      // Verify RIFF....WEBP magic bytes
      const hdr = readFileSync(abs).subarray(0, 12);
      expect(hdr.subarray(0, 4).toString("ascii")).toBe("RIFF");
      expect(hdr.subarray(8, 12).toString("ascii")).toBe("WEBP");

      const dim = OVERHAUL_DIMS[k];
      expect(dim.w).toBeGreaterThan(0);
      expect(dim.h).toBeGreaterThan(0);
      expect(dim.w).toBeLessThanOrEqual(2048);
      expect(dim.h).toBeLessThanOrEqual(2048);
      totalRgba += dim.w * dim.h * 4;
    }

    expect(totalBytes).toBeLessThan(5_200_000);
    expect(totalRgba).toBeLessThan(128 * 1024 * 1024);
  });

  test("every clip frame exists inside its atlas bounds with valid sole-line pivot", () => {
    const clipEntries = Object.entries(CLIPS);
    expect(clipEntries.length).toBeGreaterThanOrEqual(30);

    for (const [clipId, clip] of clipEntries) {
      const atlasKey = clip.atlas as OverhaulAtlasKey;
      expect(OVERHAUL_FILES[atlasKey]).toBeDefined();
      const dim = OVERHAUL_DIMS[atlasKey];
      const frameMap = OVERHAUL_FRAMES[atlasKey];
      expect(clip.frames.length).toBeGreaterThan(0);
      if (Array.isArray(clip.hold)) {
        expect(clip.hold.length).toBe(clip.frames.length);
      }

      for (const fid of clip.frames) {
        const rect = frameMap[fid];
        expect(rect, `missing frame ${fid} for clip ${clipId}`).toBeDefined();
        expect(rect.w).toBeGreaterThan(0);
        expect(rect.h).toBeGreaterThan(0);
        expect(rect.refH).toBeGreaterThan(0);
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.w).toBeLessThanOrEqual(dim.w);
        expect(rect.y + rect.h).toBeLessThanOrEqual(dim.h);
        expect(rect.pivotX).toBeGreaterThanOrEqual(0);
        expect(rect.pivotX).toBeLessThanOrEqual(rect.w);
        expect(rect.pivotY).toBeGreaterThanOrEqual(0);
        expect(rect.pivotY).toBeLessThanOrEqual(rect.h);
      }
    }
  });

  test("legacy static Bertie cutouts are 100% removed from STAGE_ASSETS.bertie and active render modules", () => {
    const bertieAssets = STAGE_ASSETS.bertie as readonly string[];
    expect(bertieAssets).not.toContain("bertie-juggle.png");
    expect(bertieAssets).not.toContain("bertie-crossed.png");
    expect(bertieAssets).not.toContain("bertie-ears.png");
    expect(bertieAssets).not.toContain("wall-room.jpg");
    expect(bertieAssets).not.toContain("wall-barfront.png");

    const renderDir = join(WEB_ROOT, "game", "render");
    for (const file of readdirSync(renderDir)) {
      if (!file.endsWith(".ts")) continue;
      const src = readFileSync(join(renderDir, file), "utf8");
      expect(src, `${file} still references bertie-juggle.png`).not.toContain("bertie-juggle.png");
      expect(src, `${file} still references bertie-crossed.png`).not.toContain("bertie-crossed.png");
      expect(src, `${file} still references bertie-ears.png`).not.toContain("bertie-ears.png");
    }
  });
});

describe("Overhaul Lazy Loader (overhaulAssets.ts)", () => {
  test("0 fetches before ensureShared, bounded max-3 concurrency, single decode(), stage isolation", async () => {
    let active = 0;
    let peakActive = 0;
    let decodeCalls = 0;
    const requested: string[] = [];

    const loader = createOverhaulLoader({
      maxConcurrency: 3,
      createImage: () => {
        const img: ImageLike = {
          src: "",
          decoding: "",
          naturalWidth: 0,
          onload: null,
          onerror: null,
          decode() {
            decodeCalls++;
            return Promise.resolve();
          },
        };
        return new Proxy(img, {
          set(target, prop, value) {
            if (prop === "src" && typeof value === "string" && value.length > 0) {
              requested.push(value);
              active++;
              peakActive = Math.max(peakActive, active);
              setTimeout(() => {
                target.naturalWidth = 512;
                active--;
                target.onload?.();
              }, 2);
            }
            (target as unknown as Record<string, unknown>)[prop as string] = value;
            return true;
          },
        });
      },
    });

    expect(requested.length).toBe(0);
    expect(loader.isSharedSettled()).toBe(false);

    // Concurrent calls deduplicate cleanly
    await Promise.all([loader.ensureShared(), loader.ensureShared()]);
    expect(loader.isSharedSettled()).toBe(true);
    expect(requested.length).toBe(SHARED_OVERHAUL_KEYS.length);
    expect(peakActive).toBeLessThanOrEqual(3);
    expect(decodeCalls).toBe(SHARED_OVERHAUL_KEYS.length);

    // Stage 1 loads Level 1 overhaul keys; un-overhauled Stage 2 loads 0 extra files
    await loader.ensureStage("bertie");
    expect(loader.isStageSettled("bertie")).toBe(true);
    expect(requested.length).toBe(SHARED_OVERHAUL_KEYS.length + (STAGE_OVERHAUL_KEYS.bertie?.length ?? 0));

    const beforeCharlie = requested.length;
    await loader.ensureStage("charlie");
    expect(loader.isStageSettled("charlie")).toBe(true);
    expect(requested.length).toBe(beforeCharlie);

    loader.dispose();
  });

  test("partial image load failures never deadlock ensureShared", async () => {
    const loader = createOverhaulLoader({
      timeoutMs: 40,
      createImage: () => {
        const img: ImageLike = { src: "", decoding: "", naturalWidth: 0, onload: null, onerror: null };
        return new Proxy(img, {
          set(target, prop, value) {
            if (prop === "src" && typeof value === "string" && value.length > 0) {
              setTimeout(() => target.onerror?.(), 1);
            }
            (target as unknown as Record<string, unknown>)[prop as string] = value;
            return true;
          },
        });
      },
    });
    await loader.ensureShared();
    expect(loader.isSharedSettled()).toBe(true);
    expect(Object.keys(loader.images).length).toBe(0);
    loader.dispose();
  });
});

describe("Film Grain Setting & Reduced-Flashing Accessibility (0 Hz Invariant)", () => {
  test("settings.filmGrain defaults true, persists on save round-trip, and migrates pre-overhaul saves", () => {
    const def = defaultSave();
    expect(def.settings.filmGrain).toBe(true);

    const { kv } = makeMemoryStorage();
    // Simulate a Phase 3a save without filmGrain + an unknown future field
    kv.setItem(
      "sonnys-shining/save/v1",
      JSON.stringify({
        version: 1,
        currentStage: "bertie",
        completedStages: [],
        unlockedLauncher: false,
        checkpoint: "room",
        reachedBoss: false,
        bestScore: 500,
        settings: { musicVol: 0.7, sfxVol: 0.9, muted: false, reducedFlashing: true, futureFlag: 42 },
      }),
    );

    const migrated = loadSave(kv);
    expect(migrated.settings.filmGrain).toBe(true);
    expect(migrated.settings.reducedFlashing).toBe(true);
    expect(migrated.settings.extra?.futureFlag).toBe(42);

    migrated.settings.filmGrain = false;
    writeSave(kv, migrated);
    const reloaded = loadSave(kv);
    expect(reloaded.settings.filmGrain).toBe(false);
    expect(reloaded.settings.extra?.futureFlag).toBe(42);
  });

  test("postLayerParams & titleCardJitter enforce 0 Hz static when reducedFlashing is ON and <= 3 Hz when OFF", () => {
    expect(postLayerParams(24, false, false).active).toBe(false);

    // reducedFlashing = true => strictly 0 Hz static over 180 ticks (3 seconds)
    const refPost = postLayerParams(0, true, true);
    expect(refPost.active).toBe(true);
    expect(refPost.frameIndex).toBe(0);
    expect(refPost.edgeFlicker).toBe(0);
    for (let t = 0; t < 180; t++) {
      const p = postLayerParams(t, true, true);
      expect(p).toEqual(refPost);
      const j = titleCardJitter(t, true);
      expect(j).toEqual({ dx: 0, dy: 0, rot: 0, invertFlash: false });
    }

    // reducedFlashing = false => grain cycles all 4 frames, invertFlash <= 3 Hz (<= 9 rising edges in 180f)
    const seenFrames = new Set<number>();
    let risingEdges = 0;
    let prevFlash = false;
    for (let t = 0; t < 180; t++) {
      const p = postLayerParams(t, true, false);
      seenFrames.add(p.frameIndex);
      expect(Math.abs(p.edgeFlicker)).toBeLessThanOrEqual(0.03);
      const j = titleCardJitter(t, false);
      if (j.invertFlash && !prevFlash) risingEdges++;
      prevFlash = j.invertFlash;
    }
    expect(seenFrames.size).toBe(4);
    expect(risingEdges).toBeLessThanOrEqual(9);
  });
});

describe("Fixed-60Hz FX Trackers (syncFxFromState) & Sprite FX Cap", () => {
  test("animTick freezes during hitstop & pause, spawns muzzle flash only for Sonny throws, and caps fx.sprites", () => {
    const fx = createFx();
    const g = createGame(12345, defaultSave());
    const bs = createBoss(getBoss("bertie"), createHealth());
    g.scene = "boss";
    g.play = { kind: "boss", state: bs };

    // Sonny enters throw state at tick 0 -> spawns varied muzzle flash!
    bs.player.state = "throw";
    bs.player.sf = 0;
    syncFxFromState(fx, g);
    expect(fx.track.animTick).toBe(1);
    expect(fx.sprites.some((s) => s.clipId.startsWith("fx_muzzle_"))).toBe(true);

    // Hitstop freezes animTick
    bs.player.state = "idle";
    bs.hitstop = 4;
    syncFxFromState(fx, g);
    expect(fx.track.animTick).toBe(1);

    // Pause freezes animTick
    bs.hitstop = 0;
    g.paused = true;
    syncFxFromState(fx, g);
    expect(fx.track.animTick).toBe(1);

    // Landing transition & Bertie enrage trigger dust + recoil + steam
    g.paused = false;
    bs.player.onGround = false;
    syncFxFromState(fx, g);
    bs.player.onGround = true;
    bs.boss.enraged = true;
    syncFxFromState(fx, g);
    expect(fx.track.landSquash).toBeGreaterThan(0);
    expect(fx.track.enrageRecoil).toBeGreaterThan(0);
    expect(fx.sprites.some((s) => s.clipId === "fx_dust_step")).toBe(true);
    expect(fx.sprites.some((s) => s.clipId === "fx_steam_burst")).toBe(true);

    // Enforce bounded MAX_FX_SPRITES cap
    for (let i = 0; i < MAX_FX_SPRITES + 25; i++) {
      spawnSpriteFx(fx, "fx_hit_spark", "boss", 500 + i, 500, 120);
    }
    expect(fx.sprites.length).toBe(MAX_FX_SPRITES);
  });
});

describe("Interactive Gallery (/play?gallery=1) & Build-Time version.json", () => {
  test("gallery renders every page + strip mode cleanly with zero throws and deterministic single-step", () => {
    const ctx = mockCtx();
    const F: Fonts = { display: "serif", hand: "sans-serif" };

    const st = createGalleryState(null, false);
    expect(st.paused).toBe(false);
    for (let p = 0; p < GALLERY_PAGES; p++) {
      st.page = p;
      stepGallery(st);
      expect(() => drawGallery(ctx, st, {}, F, "abc1234")).not.toThrow();
    }

    // Strip mode starts paused at tick 0 so '.' single-steps exact 60 Hz frames
    const runStrip = createGalleryState("run", false);
    expect(runStrip.paused).toBe(true);
    expect(runStrip.tick).toBe(0);
    stepGallery(runStrip, false);
    expect(runStrip.tick).toBe(0);
    stepGallery(runStrip, true);
    expect(runStrip.tick).toBe(1);
    expect(() => drawGallery(ctx, runStrip, {}, F, "abc1234")).not.toThrow();

    const dashStrip = createGalleryState("dash", true);
    expect(() => drawGallery(ctx, dashStrip, {}, F, "abc1234")).not.toThrow();
  });

  test("web/public/game/version.json exists with valid git commit SHA metadata", () => {
    const vPath = join(WEB_ROOT, "public", "game", "version.json");
    expect(existsSync(vPath)).toBe(true);
    const v = JSON.parse(readFileSync(vPath, "utf8")) as { sha?: string; commit?: string; builtAt?: string };
    expect(typeof v.sha).toBe("string");
    expect(v.sha!.length).toBeGreaterThanOrEqual(7);
    expect(typeof v.commit).toBe("string");
    expect(v.commit!.length).toBeGreaterThanOrEqual(7);
    expect(typeof v.builtAt).toBe("string");
  });
});
