/**
 * Phase 3-Overhaul verification suite:
 * - Deterministic 60 Hz animation engine (drawn on twos, variable holds, loop/once, exact hit/muzzle/dust events)
 * - Content-hashed WebP atlas manifest integrity, <= 2048px cap, disk (< 5.2 MB) & decoded RGBA (< 128 MB) budgets
 * - Legacy Levels 1-5 static cutout removal from STAGE_ASSETS & render modules
 * - Dedicated lazy OverhaulLoader isolation, max-3 concurrency, single decode(), non-deadlock failure recovery
 * - settings.filmGrain save migration & 0 Hz reducedFlashing post-layer / title-card accessibility invariants
 * - Fixed-60 Hz syncFxFromState(fx, g) hitstop freeze, Sonny muzzle flash vs boss throw separation, sprite FX cap
 * - /play?gallery=1 single-step & render smoke + build-time version.json validity
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { getBoss } from "../data/bosses";
import { getLevel } from "../data/levels";
import type { BossId, StageId } from "../data/types";
import { CORE_ASSETS, SHARED_ASSETS, STAGE_ASSETS, type ImageLike } from "../engine/assets";
import { createOverhaulLoader, type OverhaulImages } from "../engine/overhaulAssets";
import { createBoss } from "../logic/boss";
import { createGame } from "../logic/game";
import { createHealth } from "../logic/health";
import { createRoom } from "../logic/room";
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
import { selectBessieBossClip } from "../render/bessie";
import { selectCharlieBossClip } from "../render/charlie";
import { selectDesiBossClip } from "../render/desi";
import { drawGame } from "../render/draw";
import { selectTippiBossClip } from "../render/tippi";
import { createFx, MAX_FX_SPRITES, spawnSpriteFx, syncFxFromState } from "../render/fx";
import { createGalleryState, drawGallery, GALLERY_PAGES, galleryStagesForPage, stepGallery } from "../render/gallery";
import type { Fonts } from "../render/hud";
import type { Ctx } from "../render/ink";
import { catchableGlowAlpha, OVERHAULED_STAGES, stageAmbientAlpha } from "../render/overhaulShared";
import { postLayerParams, titleCardJitter } from "../render/postfx";

const WEB_ROOT = resolve(import.meta.dir, "..", "..");
const OVERHAUL_DIR = join(WEB_ROOT, "public", "game", "overhaul");
const LEGACY_ART_DIR = join(WEB_ROOT, "public", "game", "canon");
const OVERHAULED_LIST: readonly StageId[] = [...OVERHAULED_STAGES];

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

describe("Overhaul Atlas Manifest, Disk Integrity & Mobile Budgets (Levels 1-5)", () => {
  test("every packed WebP exists with valid header, <= 2048px dims, zero orphan WebPs, and combat frames <= 640px", () => {
    const keys = Object.keys(OVERHAUL_FILES) as OverhaulAtlasKey[];
    expect(keys.length).toBeGreaterThanOrEqual(30);

    const expectedFiles = new Set<string>(Object.values(OVERHAUL_FILES));
    const diskFiles = readdirSync(OVERHAUL_DIR).filter((f) => f.endsWith(".webp"));
    for (const f of diskFiles) {
      expect(expectedFiles.has(f), `orphan WebP found on disk: ${f}`).toBe(true);
    }

    for (const k of keys) {
      const file = OVERHAUL_FILES[k];
      const abs = join(OVERHAUL_DIR, file);
      expect(existsSync(abs)).toBe(true);

      const sz = statSync(abs).size;
      expect(sz).toBeGreaterThan(256);

      // Verify RIFF....WEBP magic bytes
      const hdr = readFileSync(abs).subarray(0, 12);
      expect(hdr.subarray(0, 4).toString("ascii")).toBe("RIFF");
      expect(hdr.subarray(8, 12).toString("ascii")).toBe("WEBP");

      const dim = OVERHAUL_DIMS[k];
      expect(dim.w).toBeGreaterThan(0);
      expect(dim.h).toBeGreaterThan(0);
      expect(dim.w).toBeLessThanOrEqual(2048);
      expect(dim.h).toBeLessThanOrEqual(2048);
    }

    // Combat sprite frames must fit cleanly inside 640x640 hit-flash scratch buffer
    const combatPrefixes = [
      "sonny_",
      "bertie_",
      "waitress_",
      "charlie_",
      "rat_",
      "desi_",
      "raccoon_",
      "cat_",
      "pigeon_",
      "tippi_",
      "patron_enemy_",
      "bessie_",
      "bouncer_",
    ];
    for (const [clipId, clip] of Object.entries(CLIPS)) {
      if (clipId === "bessie_booth" || clipId === "bessie_crowd_dancer") continue;
      if (!combatPrefixes.some((p) => clipId.startsWith(p))) continue;
      const atlasKey = clip.atlas as OverhaulAtlasKey;
      const frameMap = OVERHAUL_FRAMES[atlasKey];
      for (const fid of clip.frames) {
        const rect = frameMap[fid];
        expect(rect.w, `${clipId}/${fid} width exceeds 640px hit-flash scratch`).toBeLessThanOrEqual(640);
        expect(rect.h, `${clipId}/${fid} height exceeds 640px hit-flash scratch`).toBeLessThanOrEqual(640);
      }
    }
  });

  test("per-stage disk (< 5.2 MB overhaul, < 6 MB total) and worst-case 2-stage LRU RGBA (< 128 MB) caps hold", () => {
    const diskSize = (k: OverhaulAtlasKey) => statSync(join(OVERHAUL_DIR, OVERHAUL_FILES[k])).size;
    const rgbaSize = (k: OverhaulAtlasKey) => OVERHAUL_DIMS[k].w * OVERHAUL_DIMS[k].h * 4;
    const legacyBytes = (names: readonly string[]) =>
      names.reduce((sum, n) => sum + statSync(join(LEGACY_ART_DIR, n)).size, 0);

    const baseLegacyBytes = legacyBytes([...CORE_ASSETS, ...SHARED_ASSETS]);

    for (const stageId of OVERHAULED_LIST) {
      const stageKeys = new Set<OverhaulAtlasKey>([
        ...SHARED_OVERHAUL_KEYS,
        ...(STAGE_OVERHAUL_KEYS[stageId] ?? []),
      ]);
      const overhaulDisk = [...stageKeys].reduce((sum, k) => sum + diskSize(k), 0);
      expect(overhaulDisk, `${stageId} overhaul disk exceeds 5.2 MB`).toBeLessThan(5_200_000);

      const stageTotalDisk = baseLegacyBytes + legacyBytes(STAGE_ASSETS[stageId]) + overhaulDisk;
      expect(stageTotalDisk, `${stageId} total active payload exceeds 6 MB`).toBeLessThan(6_000_000);
    }

    // Every unordered pair (s1, s2) of overhauled stages simultaneously resident under LRU (maxLoadedStages=2)
    for (let i = 0; i < OVERHAULED_LIST.length; i++) {
      for (let j = i + 1; j < OVERHAULED_LIST.length; j++) {
        const s1 = OVERHAULED_LIST[i];
        const s2 = OVERHAULED_LIST[j];
        const union = new Set<OverhaulAtlasKey>([
          ...SHARED_OVERHAUL_KEYS,
          ...(STAGE_OVERHAUL_KEYS[s1] ?? []),
          ...(STAGE_OVERHAUL_KEYS[s2] ?? []),
        ]);
        const pairRgba = [...union].reduce((sum, k) => sum + rgbaSize(k), 0);
        expect(pairRgba, `LRU pair ${s1}+${s2} RGBA exceeds 128 MB`).toBeLessThan(128 * 1024 * 1024);
      }
    }
  });

  test("every clip frame exists inside its atlas bounds with valid sole-line pivot & text-bearing allowMirror=false", () => {
    const clipEntries = Object.entries(CLIPS);
    expect(clipEntries.length).toBeGreaterThanOrEqual(80);

    for (const [clipId, clip] of clipEntries) {
      const atlasKey = clip.atlas as OverhaulAtlasKey;
      expect(OVERHAUL_FILES[atlasKey]).toBeDefined();
      const dim = OVERHAUL_DIMS[atlasKey];
      const frameMap = OVERHAUL_FRAMES[atlasKey];
      expect(clip.frames.length).toBeGreaterThan(0);
      if (Array.isArray(clip.hold)) {
        expect(clip.hold.length).toBe(clip.frames.length);
      }

      if (clipId.startsWith("desi_") || clipId === "bessie_booth" || clipId === "sonny_idle_front") {
        expect(clip.allowMirror, `text-bearing clip ${clipId} MUST forbid horizontal mirroring`).toBe(false);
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

  test("legacy static cutouts for Levels 1-5 are 100% removed from STAGE_ASSETS and active render modules", () => {
    const removedByStage: Record<string, readonly string[]> = {
      bertie: ["bertie-juggle.png", "bertie-crossed.png", "bertie-ears.png", "wall-room.jpg", "wall-barfront.png"],
      charlie: ["charlie-a.png", "charlie-b.png", "prop-pan.png"],
      desi: ["desi-a.png", "desi-b.png"],
      tippi: ["tippi-a.png", "tippi-b.png"],
      bessie: ["bessie-a.png", "bessie-b.png", "bessie-booth.png", "prop-record.png", "ens-patrons.png"],
    };
    for (const [st, removed] of Object.entries(removedByStage)) {
      const list = STAGE_ASSETS[st as StageId] as readonly string[];
      for (const name of removed) {
        expect(list, `STAGE_ASSETS.${st} still contains removed cutout ${name}`).not.toContain(name);
      }
    }

    const removedFromRender = [
      "bertie-juggle.png",
      "bertie-crossed.png",
      "bertie-ears.png",
      "charlie-a.png",
      "charlie-b.png",
      "prop-pan.png",
      "desi-a.png",
      "desi-b.png",
      "tippi-a.png",
      "tippi-b.png",
      "bessie-a.png",
      "bessie-b.png",
      "bessie-booth.png",
      "prop-record.png",
    ];
    const renderDir = join(WEB_ROOT, "game", "render");
    for (const file of readdirSync(renderDir)) {
      if (!file.endsWith(".ts")) continue;
      const src = readFileSync(join(renderDir, file), "utf8");
      for (const name of removedFromRender) {
        expect(src, `${file} still references removed cutout ${name}`).not.toContain(name);
      }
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

    // Stage 1 loads Level 1 overhaul keys; un-overhauled Stage 7 (harry) loads 0 extra files
    await loader.ensureStage("bertie");
    expect(loader.isStageSettled("bertie")).toBe(true);
    expect(requested.length).toBe(SHARED_OVERHAUL_KEYS.length + (STAGE_OVERHAUL_KEYS.bertie?.length ?? 0));

    const beforeHarry = requested.length;
    await loader.ensureStage("harry");
    expect(loader.isStageSettled("harry")).toBe(true);
    expect(requested.length).toBe(beforeHarry);

    loader.dispose();
  });

  test("LRU stage eviction bounds resident stages to maxLoadedStages=2, clears bitmaps, retains shared keys, and handles races", async () => {
    const createdImgs: ImageLike[] = [];
    let delayMs = 2;
    const makeTrackedImage = (): ImageLike => {
      const img: ImageLike = {
        src: "",
        decoding: "",
        naturalWidth: 0,
        onload: null,
        onerror: null,
        decode: () => Promise.resolve(),
      };
      const proxy = new Proxy(img, {
        set(target, prop, value) {
          (target as unknown as Record<string, unknown>)[prop as string] = value;
          if (prop === "src" && typeof value === "string" && value.length > 0) {
            const capturedSrc = value;
            setTimeout(() => {
              if (target.src !== capturedSrc) return;
              target.naturalWidth = 512;
              target.onload?.();
            }, delayMs);
          }
          return true;
        },
      });
      createdImgs.push(proxy);
      return proxy;
    };

    const loader = createOverhaulLoader({ maxLoadedStages: 2, createImage: makeTrackedImage });
    await loader.ensureShared();
    await loader.ensureStage("bertie");
    const bertieImg = loader.images.bertie;
    expect(bertieImg).toBeDefined();

    await loader.ensureStage("charlie");
    expect(loader.getLoadedStages()).toEqual(["bertie", "charlie"]);

    // Loading a 3rd overhauled stage evicts oldest ("bertie"), releasing its image src and marking it unsettled
    await loader.ensureStage("desi");
    expect(loader.getLoadedStages()).toEqual(["charlie", "desi"]);
    expect(loader.isStageSettled("bertie")).toBe(false);
    expect(loader.images.bertie).toBeUndefined();
    expect((bertieImg as unknown as ImageLike).src).toBe("");
    // Shared atlases remain resident
    expect(loader.images["sonny-a"]).toBeDefined();
    expect(loader.images["fx-shared"]).toBeDefined();

    // MRU promotion: re-touching "charlie" before loading "bertie" evicts "desi" instead of "charlie"
    await loader.ensureStage("charlie");
    await loader.ensureStage("bertie");
    expect(loader.getLoadedStages()).toEqual(["charlie", "bertie"]);
    expect(loader.isStageSettled("desi")).toBe(false);

    // pinStage protects active stage against speculative prefetches
    loader.pinStage("charlie");
    loader.prefetchStage("desi");
    loader.prefetchStage("tippi");
    await new Promise((r) => setTimeout(r, 25));
    expect(loader.getLoadedStages()).toContain("charlie");
    expect(loader.getLoadedStages().length).toBeLessThanOrEqual(2);
    expect(loader.images.charlie).toBeDefined();

    // Shared multi-stage atlas (`patron-actors`) stays resident when `tippi` evicts while `bessie` remains resident
    loader.pinStages(["tippi", "bessie"]);
    await Promise.all([loader.ensureStage("tippi"), loader.ensureStage("bessie")]);
    expect(loader.getLoadedStages()).toEqual(["tippi", "bessie"]);
    const patronImg = loader.images["patron-actors"];
    expect(patronImg).toBeDefined();
    // Speculative prefetch while 2 stages are pinned never exceeds maxLoadedStages
    loader.prefetchStage("bertie");
    expect(loader.getLoadedStages()).toEqual(["tippi", "bessie"]);

    // Evict tippi by pinning/loading charlie -> tippi evicted, bessie + patron-actors preserved!
    loader.pinStage("bessie");
    await loader.ensureStage("charlie");
    expect(loader.getLoadedStages()).toEqual(["bessie", "charlie"]);
    expect(loader.isStageSettled("tippi")).toBe(false);
    expect(loader.images.tippi).toBeUndefined();
    expect(loader.images["patron-actors"]).toBe(patronImg);
    expect((patronImg as unknown as ImageLike).src.length).toBeGreaterThan(0);

    // Rapid in-flight switch: delayed bertie request evicted mid-flight must NOT poison settledStages or leak bitmaps
    delayMs = 25;
    const slowBertie = loader.ensureStage("bertie");
    await new Promise((r) => setTimeout(r, 3));
    delayMs = 2;
    await loader.ensureStage("desi");
    await loader.ensureStage("tippi");
    await slowBertie;
    expect(loader.getLoadedStages()).toEqual(["desi", "tippi"]);
    expect(loader.isStageSettled("bertie")).toBe(false);
    expect(loader.images.bertie).toBeUndefined();

    // Re-entering previously evicted stage reloads cleanly
    await loader.ensureStage("bertie");
    expect(loader.isStageSettled("bertie")).toBe(true);
    expect(loader.images.bertie).toBeDefined();

    // dispose() releases every loaded image
    const activeLoaded = Object.values(loader.images).filter(Boolean) as unknown as ImageLike[];
    expect(activeLoaded.length).toBeGreaterThan(0);
    loader.dispose();
    expect(Object.keys(loader.images).length).toBe(0);
    expect(loader.getLoadedStages().length).toBe(0);
    for (const img of activeLoaded) {
      expect(img.src).toBe("");
    }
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

  test("catchableGlowAlpha & stageAmbientAlpha enforce strictly 0 Hz static output over 180 ticks when reducedFlashing=true", () => {
    const refCatch = catchableGlowAlpha(0, true);
    const refAmb = stageAmbientAlpha(0, true, 0.09, 0.04, 0.14, 0.7);
    for (let t = 0; t < 180; t++) {
      expect(catchableGlowAlpha(t, true)).toBe(refCatch);
      expect(stageAmbientAlpha(t, true, 0.09, 0.04, 0.14, 0.7)).toBe(refAmb);
      // Unreduced stays safely bounded <= 0.16 for stage ambient
      const dyn = stageAmbientAlpha(t, false, 0.09, 0.04, 0.14, 0.7);
      expect(dyn).toBeGreaterThanOrEqual(0);
      expect(dyn).toBeLessThanOrEqual(0.16);
    }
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

  test("Levels 2-5 boss clip selectors never snap back into phantom extra throw/roar after final volley shot", () => {
    const checkNoPhantom = (
      label: string,
      pattern: "juggle" | "wave" | "fan",
      enraged: boolean,
      beat: number,
      stride: number,
      count: number,
      idleClip: string,
      select: (b: ReturnType<typeof createBoss>["boss"]) => { clipId: string },
    ) => {
      const b = createBoss(getBoss("charlie"), createHealth()).boss;
      b.phase = "active";
      b.pattern = pattern;
      b.enraged = enraged;
      b.spawned = count;
      b.flash = 0;
      let enteredIdle = false;
      const startPf = (count - 1) * stride + 1;
      const endPf = count * stride + 14;
      for (let pf = startPf; pf <= endPf; pf++) {
        b.pf = pf;
        const { clipId } = select(b);
        if (clipId === idleClip) {
          enteredIdle = true;
        } else if (enteredIdle) {
          throw new Error(`${label} snapped out of ${idleClip} back to ${clipId} at pf=${pf}`);
        }
      }
      expect(enteredIdle, `${label} never transitioned to ${idleClip}`).toBe(true);
    };

    checkNoPhantom("charlie wave", "wave", false, 24, 24, 3, "charlie_idle", (b) =>
      selectCharlieBossClip(b, 24, 100, 0, false),
    );
    checkNoPhantom("charlie juggle enraged", "juggle", true, 18, 18, 4, "charlie_idle", (b) =>
      selectCharlieBossClip(b, 18, 100, 0, false),
    );
    checkNoPhantom("desi wave enraged", "wave", true, 18, 24, 4, "desi_idle", (b) =>
      selectDesiBossClip(b, 18, 100, 0, false),
    );
    checkNoPhantom("tippi fan", "fan", false, 24, 42, 3, "tippi_idle", (b) =>
      selectTippiBossClip(b, 24, 100, 0, false),
    );
    checkNoPhantom("tippi juggle", "juggle", false, 24, 24, 3, "tippi_idle", (b) =>
      selectTippiBossClip(b, 24, 100, 0, false),
    );
    checkNoPhantom("bessie fan", "fan", false, 24, 42, 3, "bessie_idle", (b) =>
      selectBessieBossClip(b, 24, 100, 0, false),
    );
    checkNoPhantom("bessie wave enraged", "wave", true, 18, 24, 4, "bessie_idle", (b) =>
      selectBessieBossClip(b, 18, 100, 0, false),
    );
  });
});

describe("Interactive Gallery (/play?gallery=1), Headless Levels 2-5 Smoke & version.json", () => {
  test("gallery renders all 5 pages + strip mode cleanly, clamps initialPage, and maps stages per page", () => {
    const ctx = mockCtx();
    const F: Fonts = { display: "serif", hand: "sans-serif" };

    expect(GALLERY_PAGES).toBe(5);
    expect(galleryStagesForPage(0)).toEqual(["bertie"]);
    expect(galleryStagesForPage(2)).toEqual(["bertie"]);
    expect(galleryStagesForPage(3)).toEqual(["charlie", "desi"]);
    expect(galleryStagesForPage(4)).toEqual(["tippi", "bessie"]);

    // Page clamping for malformed/out-of-bounds ?page= query values
    expect(createGalleryState(null, false, -5).page).toBe(0);
    expect(createGalleryState(null, false, Number.NaN).page).toBe(0);
    expect(createGalleryState(null, false, 3).page).toBe(3);
    expect(createGalleryState(null, false, 99).page).toBe(GALLERY_PAGES - 1);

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

  test("headless drawGame smoke renders Levels 2-5 Room, BossCard, Boss & Fatality (fatal + lesser) with overhaul atlases", () => {
    const ctx = mockCtx();
    const F: Fonts = { display: "serif", hand: "sans-serif" };
    const fakeOvl: OverhaulImages = {};
    for (const k of Object.keys(OVERHAUL_FILES) as OverhaulAtlasKey[]) {
      const dim = OVERHAUL_DIMS[k];
      fakeOvl[k] = { naturalWidth: dim.w, naturalHeight: dim.h, width: dim.w, height: dim.h } as HTMLImageElement;
    }

    const stages: readonly BossId[] = ["charlie", "desi", "tippi", "bessie"];
    for (const st of stages) {
      const fx = createFx();
      const g = createGame(42, defaultSave(), { initialStage: st, unlockAll: true });

      // Room scene
      g.scene = "room";
      g.stageId = st;
      g.play = { kind: "room", state: createRoom(getLevel(st), createHealth()) };
      expect(() => drawGame(ctx, g, {}, fx, F, 30, new Set(), fakeOvl, "abc1234")).not.toThrow();

      // BossCard scene
      g.scene = "bossCard";
      g.play = { kind: "boss", state: createBoss(getBoss(st), createHealth()) };
      expect(() => drawGame(ctx, g, {}, fx, F, 45, new Set(), fakeOvl, "abc1234")).not.toThrow();

      // Boss scene
      g.scene = "boss";
      expect(() => drawGame(ctx, g, {}, fx, F, 60, new Set(), fakeOvl, "abc1234")).not.toThrow();

      // Fatality (3-panel fatal + lesser KO)
      g.scene = "finisher";
      g.lastBossId = st;
      g.result = "fatal";
      g.sf = 260;
      expect(() => drawGame(ctx, g, {}, fx, F, 90, new Set(), fakeOvl, "abc1234")).not.toThrow();
      g.result = "lesser";
      g.sf = 30;
      expect(() => drawGame(ctx, g, {}, fx, F, 95, new Set(), fakeOvl, "abc1234")).not.toThrow();
    }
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
