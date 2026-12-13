/**
 * Phase 3-Overhaul verification suite:
 * - Deterministic 60 Hz animation engine (drawn on twos, variable holds, loop/once, exact hit/muzzle/dust events)
 * - Content-hashed WebP atlas manifest integrity, <= 2048px cap, disk (< 5.2 MB) & decoded RGBA (< 128 MB) budgets
 * - Legacy Stages 1-10 & Shell static cutout removal from CORE/SHARED/STAGE_ASSETS & active render modules
 * - Dedicated lazy OverhaulLoader isolation, max-3 concurrency, single decode(), prefetchShared/ensureShared retry, LRU eviction
 * - settings.filmGrain save migration & 0 Hz reducedFlashing post-layer / title-card accessibility invariants
 * - Fixed-60 Hz syncFxFromState(fx, g) hitstop freeze, Sonny muzzle flash vs boss throw separation, sprite FX cap
 * - /play?gallery=1 single-step & render smoke + build-time version.json validity
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { CAMPAIGN } from "../data/campaign";
import { getBoss } from "../data/bosses";
import { getLevel } from "../data/levels";
import type { BossId, StageId } from "../data/types";
import { ALL_ASSET_IDS, CORE_ASSETS, SHARED_ASSETS, STAGE_ASSETS, type ImageLike } from "../engine/assets";
import { createOverhaulLoader, type OverhaulImages } from "../engine/overhaulAssets";
import { createBoss } from "../logic/boss";
import { createChase } from "../logic/chase";
import { createGame } from "../logic/game";
import { createHealth } from "../logic/health";
import { createLabyrinth, LABYRINTH_ROOMS } from "../logic/labyrinth";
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
import { drawChaseForegroundOverlay, drawChaseRoadAndRooftops } from "../render/chaseLayer";
import { selectDesiBossClip } from "../render/desi";
import { drawGame } from "../render/draw";
import { createFx, MAX_FX_SPRITES, spawnSpriteFx, syncFxFromState } from "../render/fx";
import { createGalleryState, drawGallery, GALLERY_PAGES, galleryStagesForPage, stepGallery } from "../render/gallery";
import { selectHarryBossClip } from "../render/harry";
import type { Fonts } from "../render/hud";
import type { Ctx } from "../render/ink";
import { selectIvyBossClip } from "../render/ivy";
import { selectKewpieBossClip } from "../render/kewpie";
import { drawLevel7WinchHook } from "../render/level7Layer";
import { catchableGlowAlpha, drawStageProjectile, OVERHAULED_STAGES, stageAmbientAlpha } from "../render/overhaulShared";
import { postLayerParams, titleCardJitter } from "../render/postfx";
import { selectTippiBossClip } from "../render/tippi";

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

describe("Overhaul Atlas Manifest, Disk Integrity & Mobile Budgets (All 10 Stages + Shell)", () => {
  test("OVERHAULED_STAGES and STAGE_OVERHAUL_KEYS stay 1-to-1 in sync across all 10 overhauled stages", () => {
    const atlasStages = (Object.keys(STAGE_OVERHAUL_KEYS) as StageId[]).filter(
      (k) => (STAGE_OVERHAUL_KEYS[k]?.length ?? 0) > 0,
    );
    expect([...OVERHAULED_STAGES].sort()).toEqual(atlasStages.sort());
    expect(OVERHAULED_STAGES.size).toBe(10);
    // Shell-visible atlases MUST be ordered first in SHARED_OVERHAUL_KEYS so Title/Map/Lucy decode in Wave 1 post-gate
    expect(SHARED_OVERHAUL_KEYS.slice(0, 4)).toEqual(["shell-title-bg", "shell-ui", "lucy-actors", "shell-map-bg"]);
  });

  test("every packed WebP exists with valid header, <= 2048px dims, zero orphan WebPs, and combat frames <= 640px", () => {
    const keys = Object.keys(OVERHAUL_FILES) as OverhaulAtlasKey[];
    expect(keys.length).toBeGreaterThanOrEqual(68);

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

    // Combat sprite frames across all boss/actor atlases must fit cleanly inside 640x640 hit-flash scratch buffer
    const combatAtlases = new Set<string>([
      "sonny-a",
      "sonny-b",
      "bertie",
      "level1-actors",
      "charlie",
      "level2-actors",
      "desi",
      "level3-actors",
      "tippi",
      "patron-actors",
      "bessie",
      "level5-actors",
      "harry",
      "level7-actors",
      "ivy",
      "level8-actors",
      "kewpie",
      "kewpie-f2",
      "level9-actors",
      "lucy-actors",
    ]);
    const nonFlashClips = new Set<string>(["bessie_booth", "bessie_crowd_dancer", "crowd_dancer", "kewpie_pop_burst"]);
    for (const [clipId, clip] of Object.entries(CLIPS)) {
      if (nonFlashClips.has(clipId)) continue;
      if (!combatAtlases.has(clip.atlas)) continue;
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
    expect(clipEntries.length).toBeGreaterThanOrEqual(200);

    for (const [clipId, clip] of clipEntries) {
      const atlasKey = clip.atlas as OverhaulAtlasKey;
      expect(OVERHAUL_FILES[atlasKey]).toBeDefined();
      const dim = OVERHAUL_DIMS[atlasKey];
      const frameMap = OVERHAUL_FRAMES[atlasKey];
      expect(clip.frames.length).toBeGreaterThan(0);
      if (Array.isArray(clip.hold)) {
        expect(clip.hold.length).toBe(clip.frames.length);
      }

      if (
        clipId.startsWith("desi_") ||
        clipId.startsWith("harry_") ||
        clipId.startsWith("kewpie_f2_") ||
        clipId === "kewpie_transform" ||
        clipId.startsWith("chase_taxi_") ||
        clipId === "chase_tow_truck" ||
        clipId === "bessie_booth" ||
        clipId === "sonny_idle_front" ||
        clipId.startsWith("lucy_")
      ) {
        expect(clip.allowMirror, `text/asymmetric clip ${clipId} MUST forbid horizontal mirroring`).toBe(false);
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

  test("all 35 legacy static cutouts across Stages 1-10 & Shell are 100% removed from asset manifests and active render modules", () => {
    const allRemovedCutouts = [
      "bertie-juggle.png",
      "bertie-crossed.png",
      "bertie-ears.png",
      "wall-room.jpg",
      "wall-barfront.png",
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
      "harry-a.png",
      "harry-b.png",
      "prop-muffler.png",
      "ivy-a.png",
      "ivy-b.png",
      "prop-lamp.png",
      "kewpie-a.png",
      "kewpie-b.png",
      "sonny-rear.png",
      "lucy-front.png",
      "lucy-rear.png",
      "ens-waitresses.png",
      "ens-kitchen.png",
      "ens-tenants.png",
      "ens-patrons.png",
      "ens-bouncer.png",
      "ens-mechanics.png",
      "ens-dockers.png",
      "ens-sailors.png",
    ] as const;
    expect(allRemovedCutouts.length).toBe(35);

    const coreList = CORE_ASSETS as readonly string[];
    const sharedList = SHARED_ASSETS as readonly string[];
    const allIds = ALL_ASSET_IDS as readonly string[];
    const stageFlat = Object.values(STAGE_ASSETS).flat() as readonly string[];

    for (const name of allRemovedCutouts) {
      expect(coreList, `CORE_ASSETS still contains removed cutout ${name}`).not.toContain(name);
      expect(sharedList, `SHARED_ASSETS still contains removed cutout ${name}`).not.toContain(name);
      expect(stageFlat, `STAGE_ASSETS still contains removed cutout ${name}`).not.toContain(name);
      expect(allIds, `ALL_ASSET_IDS still contains removed cutout ${name}`).not.toContain(name);
    }

    const renderDir = join(WEB_ROOT, "game", "render");
    for (const file of readdirSync(renderDir)) {
      if (!file.endsWith(".ts")) continue;
      const src = readFileSync(join(renderDir, file), "utf8");
      for (const name of allRemovedCutouts) {
        expect(src, `${file} still references removed cutout ${name}`).not.toContain(name);
      }
      if (file === "screens.ts") {
        expect(src, "screens.ts still looks up legacy ensembleCard").not.toContain("ensembleCard");
      }
    }
  });

  test("Stage 7-9 projectiles resolve via drawStageProjectile and prop_wire_spark stays <= 3 Hz", () => {
    const wireHold = CLIPS.prop_wire_spark.hold;
    expect(typeof wireHold === "number" ? wireHold : Math.min(...wireHold)).toBeGreaterThanOrEqual(12);

    const ctx = mockCtx();
    const fakeOvl: OverhaulImages = {};
    for (const k of Object.keys(OVERHAUL_FILES) as OverhaulAtlasKey[]) {
      const dim = OVERHAUL_DIMS[k];
      fakeOvl[k] = { naturalWidth: dim.w, naturalHeight: dim.h, width: dim.w, height: dim.h } as HTMLImageElement;
    }

    const expected: Array<[StageId, string]> = [
      ["harry", "muffler"],
      ["harry", "wrench"],
      ["ivy", "lamp"],
      ["ivy", "pearl"],
      ["ivy", "gold"],
      ["kewpie", "pin"],
      ["kewpie", "gold"],
      ["kewpie", "shaker"],
      ["kewpie", "smoke"],
      ["kewpie", "bowling"],
    ];
    for (const [st, kind] of expected) {
      expect(drawStageProjectile(ctx, fakeOvl, st, kind, 500, 500, 0.3, 1, 12, true, false), `${st}/${kind}`).toBe(true);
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

    // Stage 1 loads Level 1 overhaul keys; Stage 10 (labyrinth) loads its 7 painted overhaul keys cleanly!
    await loader.ensureStage("bertie");
    expect(loader.isStageSettled("bertie")).toBe(true);
    expect(requested.length).toBe(SHARED_OVERHAUL_KEYS.length + (STAGE_OVERHAUL_KEYS.bertie?.length ?? 0));

    const beforeLab = requested.length;
    await loader.ensureStage("labyrinth");
    expect(loader.isStageSettled("labyrinth")).toBe(true);
    expect(requested.length - beforeLab).toBe(STAGE_OVERHAUL_KEYS.labyrinth?.length ?? 0);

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

    // Rollout #2 stages (chase -> harry -> ivy -> kewpie) strictly respect LRU eviction & Kewpie split-atlas release
    await loader.ensureStage("chase");
    await loader.ensureStage("harry");
    expect(loader.getLoadedStages()).toEqual(["chase", "harry"]);
    const chaseImg = loader.images["chase-actors"];
    expect(chaseImg).toBeDefined();
    await loader.ensureStage("ivy");
    expect(loader.getLoadedStages()).toEqual(["harry", "ivy"]);
    expect(loader.images["chase-actors"]).toBeUndefined();
    expect((chaseImg as unknown as ImageLike).src).toBe("");
    await loader.ensureStage("kewpie");
    expect(loader.getLoadedStages()).toEqual(["ivy", "kewpie"]);
    expect(loader.images.kewpie).toBeDefined();
    expect(loader.images["kewpie-f2"]).toBeDefined();
    const kewpieF2Img = loader.images["kewpie-f2"];
    // pinStages enforces maxLoadedStages cap even if >2 stages are passed
    loader.pinStages(["bertie", "charlie", "desi"]);
    await loader.ensureStage("bertie");
    await loader.ensureStage("charlie");
    expect(loader.getLoadedStages()).toEqual(["bertie", "charlie"]);
    expect(loader.images.kewpie).toBeUndefined();
    expect(loader.images["kewpie-f2"]).toBeUndefined();
    expect((kewpieF2Img as unknown as ImageLike).src).toBe("");

    // Stage 10 (labyrinth) loads & evicts cleanly under maxLoadedStages=2 while preserving SHARED_OVERHAUL_KEYS!
    await loader.ensureStage("labyrinth");
    expect(loader.getLoadedStages()).toEqual(["charlie", "labyrinth"]);
    const dawnImg = loader.images["labyrinth-bg-dawn"];
    expect(dawnImg).toBeDefined();
    expect(loader.images["labyrinth-props"]).toBeDefined();
    await loader.ensureStage("chase");
    expect(loader.getLoadedStages()).toEqual(["labyrinth", "chase"]);
    await loader.ensureStage("kewpie");
    expect(loader.getLoadedStages()).toEqual(["chase", "kewpie"]);
    expect(loader.isStageSettled("labyrinth")).toBe(false);
    expect(loader.images["labyrinth-bg-dawn"]).toBeUndefined();
    expect((dawnImg as unknown as ImageLike).src).toBe("");
    expect(loader.images["shell-title-bg"]).toBeDefined();
    expect(loader.images["lucy-actors"]).toBeDefined();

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

  test("prefetchShared retries transient failure on explicit ensureShared and notifies mid-flight progress subscribers", async () => {
    let failFirstLucy = true;
    let delayMs = 2;
    const loader = createOverhaulLoader({
      maxConcurrency: 3,
      createImage: () => {
        const img: ImageLike = { src: "", decoding: "", naturalWidth: 0, onload: null, onerror: null };
        return new Proxy(img, {
          set(target, prop, value) {
            (target as unknown as Record<string, unknown>)[prop as string] = value;
            if (prop === "src" && typeof value === "string" && value.length > 0) {
              setTimeout(() => {
                if (failFirstLucy && value.includes("lucy-actors")) {
                  failFirstLucy = false;
                  target.onerror?.();
                  return;
                }
                target.naturalWidth = 512;
                target.onload?.();
              }, delayMs);
            }
            return true;
          },
        });
      },
    });

    // Transient failure during speculative prefetchShared must NOT lock out retry!
    loader.prefetchShared();
    await new Promise((r) => setTimeout(r, 40));
    expect(loader.isSharedSettled()).toBe(false);
    expect(loader.images["lucy-actors"]).toBeUndefined();

    // Explicit ensureShared retries the missing key and settles cleanly with progress ticks
    const ticks: number[] = [];
    await loader.ensureShared((d) => ticks.push(d));
    expect(loader.isSharedSettled()).toBe(true);
    expect(loader.images["lucy-actors"]).toBeDefined();
    expect(ticks[ticks.length - 1]).toBe(SHARED_OVERHAUL_KEYS.length);
    loader.dispose();

    // Mid-flight progress subscriber attaches cleanly to in-flight prefetchShared without stalling
    delayMs = 12;
    const loader2 = createOverhaulLoader({
      maxConcurrency: 2,
      createImage: () => {
        const img: ImageLike = { src: "", decoding: "", naturalWidth: 0, onload: null, onerror: null };
        return new Proxy(img, {
          set(target, prop, value) {
            (target as unknown as Record<string, unknown>)[prop as string] = value;
            if (prop === "src" && typeof value === "string" && value.length > 0) {
              setTimeout(() => {
                target.naturalWidth = 512;
                target.onload?.();
              }, delayMs);
            }
            return true;
          },
        });
      },
    });
    loader2.prefetchShared();
    await new Promise((r) => setTimeout(r, 18));
    const lateTicks: number[] = [];
    await loader2.ensureShared((d) => lateTicks.push(d));
    expect(lateTicks.length).toBeGreaterThan(0);
    expect(lateTicks[lateTicks.length - 1]).toBe(SHARED_OVERHAUL_KEYS.length);
    loader2.dispose();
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

  test("Levels 2-5 & 7-9 boss clip selectors never snap into phantom volleys, guard text mirroring, and prioritize Kewpie transform", () => {
    const checkNoPhantom = (
      label: string,
      bossId: BossId,
      pattern: "juggle" | "wave" | "fan",
      enraged: boolean,
      stride: number,
      count: number,
      idleClip: string,
      select: (b: ReturnType<typeof createBoss>["boss"]) => { clipId: string; mirror?: boolean },
      form = 0,
    ) => {
      const b = createBoss(getBoss(bossId), createHealth()).boss;
      b.phase = "active";
      b.pattern = pattern;
      b.enraged = enraged;
      b.form = form;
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

    checkNoPhantom("charlie wave", "charlie", "wave", false, 24, 3, "charlie_idle", (b) =>
      selectCharlieBossClip(b, 24, 100, 0, false),
    );
    checkNoPhantom("charlie juggle enraged", "charlie", "juggle", true, 18, 4, "charlie_idle", (b) =>
      selectCharlieBossClip(b, 18, 100, 0, false),
    );
    checkNoPhantom("desi wave enraged", "desi", "wave", true, 24, 4, "desi_idle", (b) =>
      selectDesiBossClip(b, 18, 100, 0, false),
    );
    checkNoPhantom("tippi fan", "tippi", "fan", false, 42, 3, "tippi_idle", (b) =>
      selectTippiBossClip(b, 24, 100, 0, false),
    );
    checkNoPhantom("tippi juggle", "tippi", "juggle", false, 24, 3, "tippi_idle", (b) =>
      selectTippiBossClip(b, 24, 100, 0, false),
    );
    checkNoPhantom("bessie fan", "bessie", "fan", false, 42, 3, "bessie_idle", (b) =>
      selectBessieBossClip(b, 24, 100, 0, false),
    );
    checkNoPhantom("bessie wave enraged", "bessie", "wave", true, 24, 4, "bessie_idle", (b) =>
      selectBessieBossClip(b, 18, 100, 0, false),
    );
    checkNoPhantom("harry juggle", "harry", "juggle", false, 26, 3, "harry_idle", (b) =>
      selectHarryBossClip(b, 26, 100, 0, false),
    );
    checkNoPhantom("harry juggle enraged", "harry", "juggle", true, 19, 4, "harry_idle", (b) =>
      selectHarryBossClip(b, 19, 100, 0, false),
    );
    checkNoPhantom("ivy fan", "ivy", "fan", false, 42, 3, "ivy_idle", (b) =>
      selectIvyBossClip(b, 24, 100, 0, false),
    );
    checkNoPhantom("kewpie f1 juggle", "kewpie", "juggle", false, 25, 3, "kewpie_f1_idle", (b) =>
      selectKewpieBossClip(b, 25, 100, 0, false),
      0,
    );
    checkNoPhantom("kewpie f1 fan", "kewpie", "fan", false, 42, 3, "kewpie_f1_idle", (b) =>
      selectKewpieBossClip(b, 25, 100, 0, false),
      0,
    );
    checkNoPhantom("kewpie f2 juggle enraged", "kewpie", "juggle", true, 18, 4, "kewpie_f2_idle", (b) =>
      selectKewpieBossClip(b, 18, 100, 0, false),
      1,
    );

    // Harry hook wrench-release offset (`pf - 29` on pf=29..41) & un-mirrored charge retreat (`subPhase === 1`)
    const hb = createBoss(getBoss("harry"), createHealth()).boss;
    hb.phase = "active";
    hb.pattern = "hook";
    hb.pf = 15;
    expect(selectHarryBossClip(hb, 26, 10, 0, false)).toEqual({ clipId: "harry_hook_pull", tick: 14, mirror: false });
    hb.pf = 29;
    expect(selectHarryBossClip(hb, 26, 10, 0, false)).toEqual({ clipId: "harry_juggle_throw", tick: 0, mirror: false });
    hb.pf = 35;
    expect(selectHarryBossClip(hb, 26, 10, 0, false)).toEqual({ clipId: "harry_juggle_throw", tick: 6, mirror: false });
    hb.pf = 50;
    expect(selectHarryBossClip(hb, 26, 10, 0, false)).toEqual({ clipId: "harry_idle", tick: 10, mirror: false });
    hb.pattern = "charge";
    hb.subPhase = 0;
    hb.pf = 12;
    expect(selectHarryBossClip(hb, 26, 10, 0, false).mirror).toBe(false);
    hb.subPhase = 1;
    expect(selectHarryBossClip(hb, 26, 10, 0, false).mirror).toBe(false);

    // Ivy rain & swoop (safe mirror on swoop retreat)
    const ib = createBoss(getBoss("ivy"), createHealth()).boss;
    ib.phase = "active";
    ib.pattern = "rain";
    ib.pf = 10;
    expect(selectIvyBossClip(ib, 24, 10, 0, false).clipId).toBe("ivy_cast");
    ib.pf = 40;
    expect(selectIvyBossClip(ib, 24, 10, 0, false).clipId).toBe("ivy_idle");
    ib.pattern = "swoop";
    ib.subPhase = 1;
    expect(selectIvyBossClip(ib, 24, 10, 0, false)).toEqual({ clipId: "ivy_swoop_fly", tick: 39, mirror: true });

    // Kewpie transform priority even when `flash=8` and `enrageRecoil=10` fire simultaneously at 55% HP!
    const kb = createBoss(getBoss("kewpie"), createHealth()).boss;
    kb.phase = "transform";
    kb.form = 1;
    kb.enraged = true;
    kb.flash = 8;
    for (let pf = 0; pf <= 75; pf++) {
      kb.pf = pf;
      const sel = selectKewpieBossClip(kb, 18, 100, 10, false);
      expect(sel.clipId).toBe("kewpie_transform");
      expect(sel.mirror).toBe(false);
    }
    // Kewpie Form 2 charge retreat (`subPhase === 1`) strictly forbids horizontal mirroring ("KEWPIE" shirt!)
    kb.phase = "active";
    kb.flash = 0;
    kb.pattern = "charge";
    kb.subPhase = 0;
    kb.pf = 10;
    expect(selectKewpieBossClip(kb, 18, 100, 0, false)).toEqual({ clipId: "kewpie_f2_charge_run", tick: 9, mirror: false });
    kb.subPhase = 1;
    expect(selectKewpieBossClip(kb, 18, 100, 0, false)).toEqual({ clipId: "kewpie_f2_idle", tick: 100, mirror: false });
  });
});

describe("Interactive Gallery (8 Pages), Headless Stages 1-10 & Shell Smoke, Polish Regressions & version.json", () => {
  test("gallery renders all 8 pages + strip mode cleanly, obeys <= 2 stage LRU cap, and strictly accesses only page-pinned atlases", () => {
    const ctx = mockCtx();
    const F: Fonts = { display: "serif", hand: "sans-serif" };

    expect(GALLERY_PAGES).toBe(8);
    expect(galleryStagesForPage(0)).toEqual(["bertie"]);
    expect(galleryStagesForPage(2)).toEqual(["bertie"]);
    expect(galleryStagesForPage(3)).toEqual(["charlie", "desi"]);
    expect(galleryStagesForPage(4)).toEqual(["tippi", "bessie"]);
    expect(galleryStagesForPage(5)).toEqual(["harry", "ivy"]);
    expect(galleryStagesForPage(6)).toEqual(["chase", "kewpie"]);
    expect(galleryStagesForPage(7)).toEqual(["labyrinth"]);
    for (let p = 0; p < GALLERY_PAGES; p++) {
      expect(galleryStagesForPage(p).length).toBeLessThanOrEqual(2);
    }

    // Page clamping for malformed/out-of-bounds ?page= query values
    expect(createGalleryState(null, false, -5).page).toBe(0);
    expect(createGalleryState(null, false, Number.NaN).page).toBe(0);
    expect(createGalleryState(null, false, 7).page).toBe(7);
    expect(createGalleryState(null, false, 99).page).toBe(GALLERY_PAGES - 1);

    const st = createGalleryState(null, false);
    expect(st.paused).toBe(false);
    for (let p = 0; p < GALLERY_PAGES; p++) {
      st.page = p;
      stepGallery(st);
      // Stage-scoped Proxy throws if drawGallery touches any atlas outside SHARED ∪ galleryStagesForPage(p)!
      const allowed = new Set<string>([
        ...SHARED_OVERHAUL_KEYS,
        ...galleryStagesForPage(p).flatMap((s) => STAGE_OVERHAUL_KEYS[s] ?? []),
      ]);
      const scopedOvl = new Proxy({} as OverhaulImages, {
        get(_target, prop) {
          if (typeof prop !== "string") return undefined;
          if (!allowed.has(prop)) {
            throw new Error(`Gallery page ${p + 1} accessed un-pinned atlas "${prop}"`);
          }
          const dim = OVERHAUL_DIMS[prop as OverhaulAtlasKey];
          return dim ? ({ naturalWidth: dim.w, naturalHeight: dim.h, width: dim.w, height: dim.h } as HTMLImageElement) : undefined;
        },
      });
      expect(() => drawGallery(ctx, st, scopedOvl, F, "abc1234")).not.toThrow();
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

  test("headless drawGame smoke renders Stage 6 Chase & Levels 2-5, 7-9 populated scenes (reducedFlashing ON & OFF)", () => {
    const ctx = mockCtx();
    const F: Fonts = { display: "serif", hand: "sans-serif" };
    const fakeOvl: OverhaulImages = {};
    for (const k of Object.keys(OVERHAUL_FILES) as OverhaulAtlasKey[]) {
      const dim = OVERHAUL_DIMS[k];
      fakeOvl[k] = { naturalWidth: dim.w, naturalHeight: dim.h, width: dim.w, height: dim.h } as HTMLImageElement;
    }

    // Stage 6 Chase: active drive (cars, telegraph, pickups, ram, shield) + scripted Tow Truck crash
    for (const reduced of [false, true]) {
      const fx = createFx();
      const save = defaultSave();
      save.settings.reducedFlashing = reduced;
      const g = createGame(42, save, { initialStage: "chase", unlockAll: true });
      g.scene = "chase";
      g.stageId = "chase";
      const cs = createChase(42, 0);
      cs.ramFrames = 6;
      cs.nitroFrames = 12;
      cs.shield = 1;
      cs.cars = [
        { id: 1, lane: 0, x: 510, y: 420, speed: 8, color: 0, telegraph: 0, knocked: 0 },
        { id: 2, lane: 3, x: 1410, y: -120, speed: 8, color: 2, telegraph: 24, knocked: 0 },
      ];
      cs.pickups = [
        { id: 1, kind: "shield", lane: 1, x: 810, y: 500 },
        { id: 2, kind: "nitro", lane: 2, x: 1110, y: 650 },
      ];
      g.play = { kind: "chase", state: cs };
      expect(() => drawGame(ctx, g, {}, fx, F, 30, new Set(), fakeOvl, "abc1234")).not.toThrow();

      cs.phase = "crash";
      cs.phaseFrames = 55;
      cs.crashed = true;
      cs.towX = 1120;
      cs.towY = cs.playerY;
      expect(() => drawGame(ctx, g, {}, fx, F, 60, new Set(), fakeOvl, "abc1234")).not.toThrow();
    }

    const stages: readonly BossId[] = ["charlie", "desi", "tippi", "bessie", "harry", "ivy", "kewpie"];
    for (const st of stages) {
      for (const reduced of [false, true]) {
        const fx = createFx();
        const save = defaultSave();
        save.settings.reducedFlashing = reduced;
        const g = createGame(42, save, { initialStage: st, unlockAll: true });

        // Populated Room scene (active enemies, both Docker variants on Ivy, active Ivy perch lobWind!)
        g.scene = "room";
        g.stageId = st;
        const room = createRoom(getLevel(st), createHealth());
        const enemyKind =
          st === "harry"
            ? "mechanic"
            : st === "ivy"
              ? "docker"
              : st === "kewpie"
                ? "sailor"
                : st === "charlie"
                  ? "kitchen"
                  : st === "desi"
                    ? "tenant"
                    : st === "tippi"
                      ? "patron"
                      : "bouncer";
        room.enemies = [
          {
            id: 0,
            kind: enemyKind,
            x: 680,
            y: 1200,
            vx: 2,
            vy: 0,
            facing: "right",
            state: "approach",
            sf: 8,
            hp: createHealth(30),
            throwCool: 100,
            throwFirst: false,
            stuck: 0,
            detour: 0,
            detourDir: 1,
            lastX: 680,
            lastY: 1200,
            walkT: 24,
            hitFlash: 4,
          },
          {
            id: 1,
            kind: enemyKind,
            x: 1220,
            y: 1260,
            vx: -2,
            vy: 0,
            facing: "left",
            state: "swing",
            sf: 6,
            hp: createHealth(30),
            throwCool: 100,
            throwFirst: false,
            stuck: 0,
            detour: 0,
            detourDir: 1,
            lastX: 1220,
            lastY: 1260,
            walkT: 40,
            hitFlash: 0,
          },
        ];
        if (st === "ivy") room.lobWind = 15;
        g.play = { kind: "room", state: room };
        expect(() => drawGame(ctx, g, {}, fx, F, 30, new Set(), fakeOvl, "abc1234")).not.toThrow();

        // BossCard scene
        g.scene = "bossCard";
        const bs = createBoss(getBoss(st), createHealth());
        g.play = { kind: "boss", state: bs };
        expect(() => drawGame(ctx, g, {}, fx, F, 45, new Set(), fakeOvl, "abc1234")).not.toThrow();

        // Boss fight scene (exercise Harry winch hook, Ivy rain targets, Kewpie Form 0 + transform + Form 1!)
        g.scene = "boss";
        bs.phase = "fight";
        if (st === "harry") {
          bs.boss.hookActive = true;
          bs.boss.hookX = 820;
          bs.boss.hookY = 175;
        } else if (st === "ivy") {
          bs.boss.rainTargets = [480, 960, 1440];
        }
        expect(() => drawGame(ctx, g, {}, fx, F, 60, new Set(), fakeOvl, "abc1234")).not.toThrow();

        if (st === "kewpie") {
          bs.boss.phase = "transform";
          bs.boss.form = 1;
          bs.boss.enraged = true;
          bs.boss.pf = 35;
          expect(() => drawGame(ctx, g, {}, fx, F, 70, new Set(), fakeOvl, "abc1234")).not.toThrow();

          bs.boss.phase = "active";
          bs.boss.pattern = "charge";
          bs.boss.subPhase = 0;
          bs.boss.pf = 14;
          expect(() => drawGame(ctx, g, {}, fx, F, 80, new Set(), fakeOvl, "abc1234")).not.toThrow();
        }

        // Fatality (3-panel fatal pre-pop & post-pop + lesser KO)
        g.scene = "finisher";
        g.lastBossId = st;
        g.result = "fatal";
        g.sf = 260;
        expect(() => drawGame(ctx, g, {}, fx, F, 90, new Set(), fakeOvl, "abc1234")).not.toThrow();
        g.sf = 340;
        expect(() => drawGame(ctx, g, {}, fx, F, 92, new Set(), fakeOvl, "abc1234")).not.toThrow();
        g.result = "lesser";
        g.sf = 30;
        expect(() => drawGame(ctx, g, {}, fx, F, 95, new Set(), fakeOvl, "abc1234")).not.toThrow();
      }
    }
  });

  test("Title, Level Select, World Map, all 10 Stage Intros, Results, all 4 Labyrinth rooms & Dawn Ending actively draw overhaul atlases", () => {
    const F: Fonts = { display: "serif", hand: "sans-serif" };
    const fakeOvl: OverhaulImages = {};
    const imgToKey = new Map<unknown, OverhaulAtlasKey>();
    for (const k of Object.keys(OVERHAUL_FILES) as OverhaulAtlasKey[]) {
      const dim = OVERHAUL_DIMS[k];
      const fake = { naturalWidth: dim.w, naturalHeight: dim.h, width: dim.w, height: dim.h } as HTMLImageElement;
      fakeOvl[k] = fake;
      imgToKey.set(fake, k);
    }

    const runWithSpy = (fn: (ctx: Ctx) => void): Set<OverhaulAtlasKey> => {
      const used = new Set<OverhaulAtlasKey>();
      const base = mockCtx() as unknown as Record<string, unknown>;
      const spyCtx = new Proxy(base, {
        get(target, prop) {
          if (prop === "drawImage") {
            return (img: unknown) => {
              const k = imgToKey.get(img);
              if (k) used.add(k);
            };
          }
          return target[prop as string];
        },
        set(target, prop, value) {
          target[prop as string] = value;
          return true;
        },
      }) as unknown as Ctx;
      fn(spyCtx);
      return used;
    };

    for (const reduced of [false, true]) {
      const fx = createFx();
      fx.track.animTick = 42;
      const save = defaultSave();
      save.settings.reducedFlashing = reduced;
      save.clearedStages = ["bertie", "charlie"];
      const g = createGame(42, save, { unlockAll: true });

      // Title Screen draws shell-title-bg + hud-cards
      g.scene = "title";
      const titleUsed = runWithSpy((c) => drawGame(c, g, {}, fx, F, 42, new Set(), fakeOvl, "abc1234"));
      expect(titleUsed.has("shell-title-bg")).toBe(true);

      // Level Select draws shell-map-bg + shell-ui medallions
      g.scene = "levelSelect";
      g.menu = 3;
      const selUsed = runWithSpy((c) => drawGame(c, g, {}, fx, F, 42, new Set(), fakeOvl, "abc1234"));
      expect(selUsed.has("shell-map-bg")).toBe(true);
      expect(selUsed.has("shell-ui")).toBe(true);

      // World Map draws shell-map-bg + shell-ui + lucy-actors
      g.scene = "map";
      g.stageIndex = 2;
      g.stageId = "desi";
      const mapUsed = runWithSpy((c) => drawGame(c, g, {}, fx, F, 42, new Set(), fakeOvl, "abc1234"));
      expect(mapUsed.has("shell-map-bg")).toBe(true);
      expect(mapUsed.has("shell-ui")).toBe(true);
      expect(mapUsed.has("lucy-actors")).toBe(true);

      // All 10 Stage Intros (incl. bertie early/mid/late frames)
      for (const st of CAMPAIGN) {
        g.scene = "intro";
        g.stageIndex = st.index;
        g.stageId = st.id;
        if (st.id === "bertie") {
          for (const sf of [20, 160, 220]) {
            g.sf = sf;
            const u = runWithSpy((c) => drawGame(c, g, {}, fx, F, sf, new Set(), fakeOvl, "abc1234"));
            expect(u.size, `bertie intro sf=${sf}`).toBeGreaterThan(0);
          }
        } else {
          g.sf = 30;
          const u = runWithSpy((c) => drawGame(c, g, {}, fx, F, 30, new Set(), fakeOvl, "abc1234"));
          expect(u.has("shell-ui"), `intro ${st.id} uses shell-ui`).toBe(true);
        }
      }

      // Results draws stage backdrop + sonny-a + shell-ui
      g.scene = "results";
      g.stageIndex = 5;
      g.stageId = "chase";
      g.sf = 60;
      const resUsed = runWithSpy((c) => drawGame(c, g, {}, fx, F, 60, new Set(), fakeOvl, "abc1234"));
      expect(resUsed.has("chase-bg-road")).toBe(true);
      expect(resUsed.has("sonny-a")).toBe(true);
      expect(resUsed.has("shell-ui")).toBe(true);

      // All 4 Labyrinth rooms (incl. Room 3 s.roomIndex===2 Lucy giggle/flee frames!)
      g.scene = "labyrinth";
      g.stageIndex = 9;
      g.stageId = "labyrinth";
      const lab = createLabyrinth();
      g.play = { kind: "labyrinth", state: lab };
      const expectedWall: Record<string, OverhaulAtlasKey> = {
        mirror: "labyrinth-bg-mirror",
        mask: "labyrinth-bg-mask",
        red: "labyrinth-bg-red",
        collection: "labyrinth-bg-collection",
      };
      for (let r = 0; r < LABYRINTH_ROOMS.length; r++) {
        lab.roomIndex = r;
        lab.roomFrames = r === 2 ? 20 : 12;
        const used = runWithSpy((c) => drawGame(c, g, {}, fx, F, 42, new Set(), fakeOvl, "abc1234"));
        expect(used.has(expectedWall[LABYRINTH_ROOMS[r].kind]), `room ${r} wall`).toBe(true);
        expect(used.has("labyrinth-bg-floor"), `room ${r} floor`).toBe(true);
        expect(used.has("labyrinth-props"), `room ${r} props`).toBe(true);
        if (r === 2) {
          expect(used.has("lucy-actors"), "Red Room giggle cameo draws lucy-actors").toBe(true);
          lab.roomFrames = 52;
          const fleeUsed = runWithSpy((c) => drawGame(c, g, {}, fx, F, 74, new Set(), fakeOvl, "abc1234"));
          expect(fleeUsed.has("lucy-actors"), "Red Room flee cameo draws lucy-actors").toBe(true);
        }
      }

      // Dawn Ending early/mid/late draws labyrinth-bg-dawn + labyrinth-props + lucy-actors + sonny-b (static sonny_idle_back_0)
      g.scene = "ending";
      g.play = null;
      for (const sf of [60, 180, 300]) {
        g.sf = sf;
        const endUsed = runWithSpy((c) => drawGame(c, g, {}, fx, F, sf, new Set(), fakeOvl, "abc1234"));
        expect(endUsed.has("labyrinth-bg-dawn"), `ending sf=${sf} dawn bg`).toBe(true);
        expect(endUsed.has("labyrinth-props"), `ending sf=${sf} boat+railing`).toBe(true);
        expect(endUsed.has("lucy-actors"), `ending sf=${sf} lucy helm`).toBe(true);
        expect(endUsed.has("sonny-b"), `ending sf=${sf} sonny back`).toBe(true);
      }
    }
  });

  test("polish regressions: independent left/right chase crash clipping and rotated Level 7 winch shackle cable endpoint", () => {
    const fakeOvl: OverhaulImages = {};
    for (const k of Object.keys(OVERHAUL_FILES) as OverhaulAtlasKey[]) {
      const dim = OVERHAUL_DIMS[k];
      fakeOvl[k] = { naturalWidth: dim.w, naturalHeight: dim.h, width: dim.w, height: dim.h } as HTMLImageElement;
    }

    // 1. Chase independent left/right rooftop & 270px cornice cross-street clipping
    const cs = createChase(42, 0);
    cs.phase = "crash";
    cs.playerY = 760;
    const crashTop = cs.playerY - 125;
    const crashBot = cs.playerY + 125;
    const roofDraws: Array<{ x: number; y: number; h: number }> = [];
    const fgDraws: Array<{ x: number; y: number; h: number }> = [];
    const makeTrackCtx = (log: Array<{ x: number; y: number; h: number }>): Ctx => {
      let tx = 0;
      let ty = 0;
      const stack: Array<[number, number]> = [];
      const base = mockCtx() as unknown as Record<string, unknown>;
      return new Proxy(base, {
        get(target, prop) {
          if (prop === "save") return () => stack.push([tx, ty]);
          if (prop === "restore")
            return () => {
              const p = stack.pop();
              if (p) [tx, ty] = p;
            };
          if (prop === "translate")
            return (x: number, y: number) => {
              tx += x;
              ty += y;
            };
          if (prop === "drawImage")
            return (_img: unknown, _sx: number, _sy: number, _sw: number, sh: number) => {
              log.push({ x: tx, y: ty, h: sh });
            };
          return target[prop as string];
        },
        set(target, prop, value) {
          target[prop as string] = value;
          return true;
        },
      }) as unknown as Ctx;
    };

    // Sweep dist across a full roof & cornice stride and verify zero left/right roof or cornice overlaps crash corridor
    for (const d of [0, 75, 150, 225, 310, 420]) {
      cs.dist = d;
      roofDraws.length = 0;
      drawChaseRoadAndRooftops(makeTrackCtx(roofDraws), fakeOvl, cs, 10, false);
      for (const dr of roofDraws) {
        if (dr.x === 158 || dr.x === 1762) {
          expect(dr.y + 120 <= crashTop || dr.y - 120 >= crashBot, `roof at x=${dr.x},y=${dr.y} overlaps crash`).toBe(true);
        }
      }
      fgDraws.length = 0;
      drawChaseForegroundOverlay(makeTrackCtx(fgDraws), fakeOvl, cs);
      for (const df of fgDraws) {
        if (df.x === -12 || df.x === 1932) {
          expect(df.y <= crashTop || df.y - 270 >= crashBot, `cornice at x=${df.x},y=${df.y} overlaps crash`).toBe(true);
        }
      }
    }

    // 2. Level 7 tilted winch hook cable connects to exact rotated shackle endpoint (hx + sin(tilt)*80, hy+18 - cos(tilt)*80)
    const lineEnds: Array<[number, number]> = [];
    const base = mockCtx() as unknown as Record<string, unknown>;
    const l7Ctx = new Proxy(base, {
      get(target, prop) {
        if (prop === "lineTo") return (x: number, y: number) => lineEnds.push([x, y]);
        return target[prop as string];
      },
      set(target, prop, value) {
        target[prop as string] = value;
        return true;
      },
    }) as unknown as Ctx;

    const hx = 300;
    const hy = 520;
    const playerX = 960;
    const anchorX = 760;
    const expectedTilt = Math.max(-0.35, Math.min(0.35, (anchorX - hx) * 0.00045));
    expect(Math.abs(expectedTilt)).toBeGreaterThan(0.15);
    expect(drawLevel7WinchHook(l7Ctx, fakeOvl, hx, hy, playerX)).toBe(true);
    expect(lineEnds.length).toBeGreaterThanOrEqual(2);
    for (const [ex, ey] of lineEnds) {
      expect(ex).toBeCloseTo(hx + Math.sin(expectedTilt) * 80, 3);
      expect(ey).toBeCloseTo(hy + 18 - Math.cos(expectedTilt) * 80, 3);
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
