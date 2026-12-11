import { describe, expect, test } from "bun:test";
import { BTN } from "../core/input";
import { HEAL_HOTDOG, HP_PER_SEGMENT, TOWEL } from "../data/difficulty";
import { aimVector, facingFor } from "../logic/facing";
import { createMatcher, stepMatcher } from "../logic/fatality";
import { createHealth, damage, heal, isDead, segmentFill } from "../logic/health";
import { FLOOR_SY, toScreen, depthKey } from "../logic/projection";
import { defaultSave, loadSave, parseSave, SAVE_KEY, writeSave } from "../logic/save";
import { addHit, breakCombo, COMBO_WINDOW, createScore, multiplier, tickScore } from "../logic/score";
import { createTowel, qualityFor, stepTowel, tryCatch } from "../logic/towel";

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
    // still holding: stays late; can't reopen until released and cooled down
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

describe("save", () => {
  test("round-trips and survives corruption", () => {
    const store = new Map<string, string>();
    const kv = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const s = defaultSave();
    s.bestScore = 1234;
    s.settings.muted = true;
    writeSave(kv, s);
    expect(loadSave(kv)).toEqual(s);
    store.set(SAVE_KEY, "{not json");
    expect(loadSave(kv)).toEqual(defaultSave());
    expect(parseSave(JSON.stringify({ bestScore: "lots", settings: { volume: 9 } })).settings.volume).toBe(1);
    expect(parseSave(JSON.stringify({ bestScore: -5 })).bestScore).toBe(0);
    expect(loadSave({ getItem: () => { throw new Error("denied"); }, setItem: () => {} })).toEqual(defaultSave());
  });
});

describe("finisher sequence", () => {
  test("→ → J within the window succeeds; wrong presses are ignored", () => {
    const m = createMatcher(["F", "F", BTN.LIGHT], 60);
    expect(stepMatcher(m, BTN.RIGHT, true)).toBeNull();
    expect(stepMatcher(m, BTN.HEAVY, true)).toBeNull();
    expect(stepMatcher(m, BTN.RIGHT, true)).toBeNull();
    expect(stepMatcher(m, BTN.LIGHT, true)).toBe("success");
  });
  test("times out", () => {
    const m = createMatcher(["F", "F", BTN.LIGHT], 10);
    let r = null;
    for (let i = 0; i < 10 && !r; i++) r = stepMatcher(m, 0, true);
    expect(r).toBe("timeout");
  });
});
