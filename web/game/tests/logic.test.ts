import { describe, expect, test } from "bun:test";
import { BTN } from "../core/input";
import { ALL_BOSSES } from "../data/bosses";
import { CAMPAIGN } from "../data/campaign";
import { HEAL_HOTDOG, HP_PER_SEGMENT, TOWEL } from "../data/difficulty";
import { aimVector, facingFor } from "../logic/facing";
import { createMatcher, resolveStep, stepMatcher } from "../logic/fatality";
import { createHealth, damage, heal, isDead, segmentFill } from "../logic/health";
import { FLOOR_SY, depthKey, toScreen } from "../logic/projection";
import { defaultSave, loadSave, parseSave, SAVE_KEY, serializeSave, writeSave } from "../logic/save";
import { addHit, breakCombo, COMBO_WINDOW, createScore, multiplier, tickScore } from "../logic/score";
import { createTowel, qualityFor, resolveCatch, stepTowel, tryCatch } from "../logic/towel";
import { flashAmp, strobeAlpha } from "../render/fx";

describe("health (integer units)", () => {
  test("3 segments x 6 units, minor = 1/3 segment, hot dog = 1/2", () => {
    const h = createHealth();
    expect(h.hp).toBe(18);
    damage(h, 2);
    expect(segmentFill(h, 2)).toBeCloseTo(4 / 6);
    heal(h, HEAL_HOTDOG);
    expect(h.hp).toBe(18);
    damage(h, 99);
    expect(isDead(h)).toBe(true);
    expect(h.hp).toBe(0);
    expect(Number.isInteger(HP_PER_SEGMENT)).toBe(true);
  });
});

describe("towel windows (frames)", () => {
  test("perfect <= 6, good <= 15, otherwise none", () => {
    expect(qualityFor(0)).toBe("perfect");
    expect(qualityFor(TOWEL.perfect)).toBe("perfect");
    expect(qualityFor(TOWEL.perfect + 1)).toBe("good");
    expect(qualityFor(TOWEL.good)).toBe("good");
    expect(qualityFor(TOWEL.good + 1)).toBeNull();
  });

  test("holding past the good window goes late with a cooldown (no hold-forever)", () => {
    const t = createTowel();
    stepTowel(t, true, true);
    for (let i = 0; i < TOWEL.good + 1; i++) stepTowel(t, true, false);
    expect(t.phase).toBe("late");
    expect(tryCatch(t, "tray", 2)).toBeNull();
    for (let i = 0; i < TOWEL.lateCooldown + 5; i++) stepTowel(t, true, false);
    expect(t.phase).toBe("late");
    stepTowel(t, false, false);
    expect(t.phase).toBe("idle");
  });

  test("catch then release throws", () => {
    const t = createTowel();
    stepTowel(t, true, true);
    stepTowel(t, true, false);
    expect(tryCatch(t, "bottle", 4)).toBe("perfect");
    expect(t.phase).toBe("holding");
    expect(stepTowel(t, true, false)).toBeNull();
    expect(stepTowel(t, false, false)).toBe("throw");
  });

  test("releasing the button early closes the window", () => {
    const t = createTowel();
    stepTowel(t, true, true);
    stepTowel(t, true, false);
    stepTowel(t, false, false);
    expect(t.phase).toBe("idle");
  });

  test("resolveCatch resets inside when leaving catch radius so re-entry can still be PERFECT", () => {
    const t = createTowel();
    const p = { kind: "wrench", dmg: 2, catchable: true, inside: 0 };
    // Projectile enters while towel idle -> inside increments
    expect(resolveCatch(t, p, true)).toBeNull();
    expect(p.inside).toBe(1);
    // Projectile exits catch radius (e.g. wave/hook/rain) -> inside resets to 0
    expect(resolveCatch(t, p, false)).toBeNull();
    expect(p.inside).toBe(0);
    // Player opens towel and projectile re-enters honestly -> PERFECT
    stepTowel(t, true, true);
    expect(resolveCatch(t, p, true)).toBe("perfect");
  });
});

describe("score", () => {
  test("combo multiplier grows and decays", () => {
    const s = createScore();
    for (let i = 0; i < 10; i++) addHit(s, 100);
    expect(multiplier(s)).toBe(2);
    for (let i = 0; i < COMBO_WINDOW; i++) tickScore(s);
    expect(s.combo).toBe(0);
    addHit(s, 100);
    breakCombo(s);
    expect(s.combo).toBe(0);
    expect(s.best).toBe(s.score);
  });
});

describe("projection is straight-on (not 3/4)", () => {
  test("screen x never depends on depth; depth only compresses vertically", () => {
    const cam = { x: 0, y: 0 };
    const a = toScreen(500, 0, 0, cam, 600);
    const b = toScreen(500, 1500, 0, cam, 600);
    expect(a.sx).toBe(b.sx);
    expect(b.sy - a.sy).toBeCloseTo(1500 * FLOOR_SY);
    expect(depthKey(100)).toBeLessThan(depthKey(200));
  });
});

describe("facing rule", () => {
  test("diagonals read front/back; side only when clearly lateral", () => {
    expect(facingFor(1, 1, "front")).toBe("front");
    expect(facingFor(1, -1, "front")).toBe("back");
    expect(facingFor(1, 0.3, "front")).toBe("right");
    expect(facingFor(-1, 0.2, "front")).toBe("left");
    expect(facingFor(0, 0, "back")).toBe("back");
    expect(aimVector(0, 0, "left")).toEqual({ x: -1, y: 0 });
  });
});

describe("save v1 migration, forward compatibility & reduced-motion default", () => {
  test("round-trips and survives corruption / storage throws", () => {
    const store = new Map<string, string>();
    const kv = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    const s = defaultSave();
    s.bestScore = 1234;
    s.settings.muted = true;
    writeSave(kv, s);
    expect(loadSave(kv)).toEqual(s);
    store.set(SAVE_KEY, "{not json");
    expect(loadSave(kv)).toEqual(defaultSave());
    expect(parseSave(JSON.stringify({ bestScore: "lots", settings: { volume: 9 } })).settings.volume).toBe(1);
    expect(parseSave(JSON.stringify({ bestScore: -5 })).bestScore).toBe(0);
    const throwingKv = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(loadSave(throwingKv)).toEqual(defaultSave());
    expect(() => writeSave(throwingKv, defaultSave())).not.toThrow();
  });

  test("migrates exact Phase 1 save payloads cleanly", () => {
    // Phase 1 player who cleared Bertie
    const p1Cleared = JSON.stringify({
      version: 1,
      bestScore: 14800,
      levelReached: 1,
      clearedBertie: true,
      reachedBoss: true,
      settings: { volume: 0.7, muted: false, shake: 1, reducedFlashing: false },
    });
    const m1 = parseSave(p1Cleared);
    expect(m1.clearedBertie).toBe(true);
    expect(m1.clearedStages).toEqual(["bertie"]);
    expect(m1.currentStage).toBe(1);
    expect(m1.levelReached).toBe(1);
    expect(m1.checkpoint).toBe("room");
    expect(m1.unlockedLauncher).toBe(false);

    // Phase 1 player who reached Bertie's boss door but did not beat him yet
    const p1Boss = JSON.stringify({
      version: 1,
      bestScore: 4200,
      levelReached: 0,
      clearedBertie: false,
      reachedBoss: true,
      settings: { volume: 0.8, muted: false, shake: 1, reducedFlashing: false },
    });
    const m2 = parseSave(p1Boss);
    expect(m2.currentStage).toBe(0);
    expect(m2.checkpoint).toBe("boss");
    expect(m2.clearedStages).toEqual([]);
  });

  test("filters unknown stages, clamps currentStage, preserves unknown keys & respects prefersReducedMotion", () => {
    const raw = JSON.stringify({
      version: 1,
      clearedStages: ["bertie", "bogus_stage", "bertie"],
      currentStage: 7,
      levelReached: 99,
      stageBest: { bertie: 5000, fake: 999 },
      futurePhase3Flag: { voiceover: true },
    });
    const parsed = parseSave(raw);
    expect(parsed.clearedStages).toEqual(["bertie"]);
    expect(parsed.currentStage).toBe(1); // clamped to first uncleared
    expect(parsed.levelReached).toBe(CAMPAIGN.length - 1);
    expect(parsed.stageBest).toEqual({ bertie: 5000 });
    expect(parsed.extra).toEqual({ futurePhase3Flag: { voiceover: true } });

    const roundTripped = JSON.parse(serializeSave(parsed)) as Record<string, unknown>;
    expect(roundTripped.futurePhase3Flag).toEqual({ voiceover: true });

    // Completed campaign preserves replayed currentStage
    const doneRaw = JSON.stringify({
      version: 1,
      clearedStages: CAMPAIGN.map((c) => c.id),
      completedCampaign: true,
      currentStage: 4,
    });
    expect(parseSave(doneRaw).currentStage).toBe(4);

    // Corrupt checkpoint paired with incompatible stage kind normalizes safely
    const badCp = parseSave(JSON.stringify({ version: 1, currentStage: 0, checkpoint: "labyrinth" }));
    expect(badCp.checkpoint).toBe("room");

    // First-run prefersReducedMotion defaults
    const rm = defaultSave({ prefersReducedMotion: true });
    expect(rm.settings.reducedFlashing).toBe(true);
    expect(rm.settings.shake).toBe(0);
  });
});

describe("finisher sequences (all 8 bosses)", () => {
  test("every boss finisher matches via stepMatcher and wrong presses are ignored", () => {
    for (const boss of ALL_BOSSES) {
      const m = createMatcher(boss.finisher, boss.finisherWindow);
      let res: "success" | "timeout" | null = null;
      for (let i = 0; i < boss.finisher.length; i++) {
        // Inject a wrong press before the real step (except if it happens to collide)
        const targetBtn = resolveStep(boss.finisher[i], true);
        const decoy = targetBtn === BTN.UP ? BTN.DOWN : BTN.UP;
        expect(stepMatcher(m, decoy, true)).toBeNull();
        res = stepMatcher(m, targetBtn, true);
      }
      expect({ boss: boss.id, res }).toEqual({ boss: boss.id, res: "success" });
    }
  });

  test("times out cleanly", () => {
    const m = createMatcher(["F", "F", BTN.LIGHT], 10);
    let r = null;
    for (let i = 0; i < 10 && !r; i++) r = stepMatcher(m, 0, true);
    expect(r).toBe("timeout");
  });
});

describe("accessibility: reducedFlashing & Bessie strobe safety", () => {
  test("strobeAlpha is <= 3 Hz (<= 9 cycles in 180 frames) with reducedFlashing OFF, and 0 Hz static when ON", () => {
    // OFF: measure peaks / zero crossings over 3 seconds (180 frames at 60 fps)
    const valsOff: number[] = [];
    for (let f = 0; f < 180; f++) valsOff.push(strobeAlpha(f, false));
    expect(Math.max(...valsOff)).toBeLessThanOrEqual(0.16);
    expect(Math.min(...valsOff)).toBeGreaterThanOrEqual(0);
    const mean = valsOff.reduce((a, b) => a + b, 0) / valsOff.length;
    let risingCrossings = 0;
    for (let f = 1; f < valsOff.length; f++) {
      if (valsOff[f - 1] < mean && valsOff[f] >= mean) risingCrossings++;
    }
    // <= 3 Hz over 3 seconds => at most 9 full pulses
    expect(risingCrossings).toBeLessThanOrEqual(9);

    // ON: strictly constant (0 Hz) across 180 frames
    const firstOn = strobeAlpha(0, true);
    for (let f = 1; f < 180; f++) {
      expect(strobeAlpha(f, true)).toBe(firstOn);
    }

    // Central flashAmp helper
    expect(flashAmp(false)).toBe(1);
    expect(flashAmp(true)).toBe(0);
  });
});
