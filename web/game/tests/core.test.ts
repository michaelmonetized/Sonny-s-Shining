import { describe, expect, test } from "bun:test";
import { BTN, InputLatch } from "../core/input";
import { FixedLoop, MAX_STEPS_PER_TICK, STEP_MS } from "../core/loop";
import { circleRect, hashState } from "../core/math";
import { nextRandom } from "../core/rng";

describe("InputLatch edge latching", () => {
  test("a tap between two steps is pressed+held for exactly one step", () => {
    const l = new InputLatch();
    l.press(BTN.LIGHT);
    l.release(BTN.LIGHT);
    const a = l.consume();
    expect(a.pressed & BTN.LIGHT).toBeTruthy();
    expect(a.held & BTN.LIGHT).toBeTruthy();
    expect(a.released & BTN.LIGHT).toBeTruthy();
    const b = l.consume();
    expect(b.pressed).toBe(0);
    expect(b.held & BTN.LIGHT).toBe(0);
  });

  test("multi-step tick: only the first step sees the press edge, hold persists", () => {
    const l = new InputLatch();
    l.press(BTN.TOWEL);
    const frames = [l.consume(), l.consume(), l.consume()];
    expect(frames.map((f) => (f.pressed & BTN.TOWEL ? 1 : 0))).toEqual([1, 0, 0]);
    expect(frames.every((f) => f.held & BTN.TOWEL)).toBe(true);
  });

  test("auto-repeat keydown does not re-press", () => {
    const l = new InputLatch();
    l.press(BTN.LIGHT);
    l.consume();
    l.press(BTN.LIGHT);
    expect(l.consume().pressed).toBe(0);
  });

  test("polled gamepad masks derive edges; releaseAll clears", () => {
    const l = new InputLatch();
    const src = { prev: 0 };
    l.setPolled(BTN.JUMP | BTN.LEFT, src);
    let f = l.consume();
    expect(f.pressed).toBe(BTN.JUMP | BTN.LEFT);
    expect(f.mx).toBe(-1);
    l.setPolled(BTN.LEFT, src);
    f = l.consume();
    expect(f.released).toBe(BTN.JUMP);
    l.releaseAll();
    f = l.consume();
    expect(f.held).toBe(0);
  });

  test("multi-bit press/release detects edges per bit even when another bit is held", () => {
    const l = new InputLatch();
    l.press(BTN.CONFIRM);
    l.consume();
    // Pressing LIGHT | CONFIRM while CONFIRM is already held must still latch LIGHT!
    l.press(BTN.LIGHT | BTN.CONFIRM);
    const f1 = l.consume();
    expect(f1.pressed).toBe(BTN.LIGHT);
    expect(f1.held).toBe(BTN.LIGHT | BTN.CONFIRM);
    l.release(BTN.LIGHT | BTN.DODGE);
    const f2 = l.consume();
    expect(f2.released).toBe(BTN.LIGHT);
    expect(f2.held).toBe(BTN.CONFIRM);
  });
});

describe("FixedLoop", () => {
  test("runs 60 steps per second and caps catch-up", () => {
    const loop = new FixedLoop();
    loop.tick(0);
    let steps = 0;
    for (let t = 1; t <= 60; t++) steps += loop.tick(t * STEP_MS);
    expect(steps).toBeGreaterThanOrEqual(59);
    expect(steps).toBeLessThanOrEqual(60);
    expect(loop.tick(60 * STEP_MS + 5000)).toBe(MAX_STEPS_PER_TICK);
  });
});

describe("rng + math", () => {
  test("seeded rng is deterministic", () => {
    const a = { rng: 42 };
    const b = { rng: 42 };
    const sa = [nextRandom(a), nextRandom(a), nextRandom(a)];
    const sb = [nextRandom(b), nextRandom(b), nextRandom(b)];
    expect(sa).toEqual(sb);
    expect(sa.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  test("circleRect pushes out and hashState is stable", () => {
    expect(circleRect(0, 0, 10, 20, 20, 10, 10)).toBeNull();
    const p = circleRect(25, 15, 10, 20, 20, 10, 10);
    expect(p).not.toBeNull();
    expect(p!.y).toBeLessThan(0);
    expect(hashState({ a: 1 })).toBe(hashState({ a: 1 }));
    expect(hashState({ a: 1 })).not.toBe(hashState({ a: 2 }));
  });
});
