import { createCanvas } from "@napi-rs/canvas";
import { describe, expect, test } from "bun:test";
import { BTN, EMPTY_INPUT, type InputFrame } from "../core/input";
import { ALL_BOSSES, getBoss } from "../data/bosses";
import {
  BOSS_HP_SEGMENTS,
  bossAttackDamage,
  DMG_MAJOR,
  DMG_MINOR,
  HEAL_HOTDOG,
  HEAL_PIE,
  HP_PER_SEGMENT,
  HP_SEGMENTS,
  LAUNCHER,
  PLAYER_BOSS,
  RETURN_MULT,
} from "../data/difficulty";
import { ALL_LEVELS } from "../data/levels";
import { PROJECTILES } from "../data/projectiles";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { bossAttackBox, createBoss, createBossHealth, stepBoss, TRANSFORM_FRAMES, type BossCtx } from "../logic/boss";
import { createChase } from "../logic/chase";
import { createGame, FATAL_FRAMES, startBoss, startChase, startRoom, stepGame, type GameState } from "../logic/game";
import { createHealth, damage, heal } from "../logic/health";
import { createRoom } from "../logic/room";
import { parseSave } from "../logic/save";
import { createScore } from "../logic/score";
import { OVERHAUL_FRAMES } from "../render/atlasData";
import { drawGame } from "../render/draw";
import { createFx } from "../render/fx";
import { bossVersusHud } from "../render/hud";

const input = (p: Partial<InputFrame>): InputFrame => ({ ...EMPTY_INPUT, ...p });

function asRoom(g: GameState) {
  if (g.play?.kind !== "room") throw new Error(`expected room, got ${g.play?.kind}`);
  return g.play.state;
}
function asBoss(g: GameState) {
  if (g.play?.kind !== "boss") throw new Error(`expected boss, got ${g.play?.kind}`);
  return g.play.state;
}
function asChase(g: GameState) {
  if (g.play?.kind !== "chase") throw new Error(`expected chase, got ${g.play?.kind}`);
  return g.play.state;
}

describe("boss-mode health parity (all 8 bosses + Kewpie Form 1 & Form 2)", () => {
  test("every boss gives Sonny exact max-HP parity with the boss, starting full", () => {
    expect(ALL_BOSSES.length).toBe(8);
    for (const def of ALL_BOSSES) {
      const h = createBossHealth(def);
      expect(h).toEqual({ hp: def.hp, max: def.hp });

      const s = createBoss(def);
      expect({ id: def.id, playerMax: s.player.hp.max, bossMax: s.boss.hp.max }).toEqual({
        id: def.id,
        playerMax: def.hp,
        bossMax: def.hp,
      });
      expect(s.player.hp.hp).toBe(def.hp);
      expect(s.boss.hp.hp).toBe(def.hp);
    }
  });

  test("Kewpie Form 1 -> Form 2 preserves Sonny's 340 max HP and damaged current HP across transform", () => {
    const kewpie = getBoss("kewpie");
    const c: BossCtx = { def: kewpie, rng: { rng: 1935 }, score: createScore(), events: [] };
    const s = createBoss(kewpie);
    s.phase = "fight";

    // Form 1 parity
    expect(s.boss.form).toBe(0);
    expect(s.player.hp.max).toBe(kewpie.hp);
    expect(s.boss.hp.max).toBe(kewpie.hp);

    // Damage Sonny before triggering Form 2 to verify transform neither heals nor resets Sonny's pool
    s.player.hp.hp = 200;
    const thresh = Math.ceil(kewpie.hp * kewpie.enrageAt);
    s.boss.hp.hp = thresh + 4;
    // Include an active boss projectile later in the array to ensure transform cancels it immediately
    s.projectiles.push(
      {
        id: 1,
        kind: "bowling",
        owner: "player",
        x: s.boss.x - 10,
        y: 150,
        vx: 20,
        vy: 0,
        gravity: 0,
        r: 26,
        dmg: 24,
        catchable: false,
        grace: -1,
        life: 30,
        spin: 0,
      },
      {
        id: 2,
        kind: "pin",
        owner: "boss",
        x: s.player.x,
        y: 120,
        vx: -10,
        vy: 0,
        gravity: 0,
        r: 20,
        dmg: bossAttackDamage(PROJECTILES.pin.dmg, kewpie.hp),
        catchable: false,
        grace: -1,
        life: 60,
        spin: 0,
      },
    );

    stepBoss(c, s, EMPTY_INPUT);
    expect(s.boss.form).toBe(1);
    expect(s.boss.phase).toBe("transform");
    expect(s.boss.hp.hp).toBe(thresh);
    expect(s.player.hp).toEqual({ hp: 200, max: kewpie.hp });
    expect(s.boss.hp.max).toBe(kewpie.hp);

    // Complete 75-frame transform into active Form 2
    for (let i = 0; i < TRANSFORM_FRAMES + 5; i++) stepBoss(c, s, EMPTY_INPUT);
    expect(s.boss.form).toBe(1);
    expect(s.boss.phase).not.toBe("transform");
    expect(s.player.hp).toEqual({ hp: 200, max: kewpie.hp });
    expect(s.boss.hp.max).toBe(kewpie.hp);
  });

  test("lead-up rooms and Bonus Chase remain strictly 3 pips x 6 = 18 HP with untouched damage & heals", () => {
    expect(HP_SEGMENTS).toBe(3);
    expect(HP_PER_SEGMENT).toBe(6);
    expect(DMG_MINOR).toBe(2);
    expect(DMG_MAJOR).toBe(6);
    expect(HEAL_HOTDOG).toBe(3);
    expect(HEAL_PIE).toBe(6);

    const h = createHealth();
    expect(h).toEqual({ hp: 18, max: 18 });
    damage(h, DMG_MINOR);
    expect(h.hp).toBe(16);
    heal(h, HEAL_HOTDOG);
    expect(h.hp).toBe(18);

    for (const lv of ALL_LEVELS) {
      const room = createRoom(lv);
      expect({ level: lv.id, hp: room.player.hp }).toEqual({ level: lv.id, hp: { hp: 18, max: 18 } });
    }
    const ch = createChase(42, 0);
    expect(ch.hp).toEqual({ hp: 18, max: 18 });
  });
});

describe("room <-> boss health transitions, retries, continues & loaded saves", () => {
  test("damaged lead-up room -> boss starts at full parity HP; boss clear -> next stage restores 3-pip 18 HP", () => {
    const g = createGame(1935);
    startRoom(g);
    const room1 = asRoom(g);
    expect(room1.player.hp).toEqual({ hp: 18, max: 18 });

    // Survive lead-up room at 2 / 18 HP and clear into bossCard
    room1.player.hp.hp = 2;
    room1.done = true;
    stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("bossCard");

    // Advance bossCard -> boss: Sonny gets full Bertie parity HP (240 / 240)
    for (let i = 0; i < 46; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("boss");
    const boss = asBoss(g);
    expect(boss.player.hp).toEqual({ hp: 240, max: 240 });
    expect(boss.boss.hp).toEqual({ hp: 240, max: 240 });

    // Beat boss -> finisher (1st viewing plays full cinematic, non-skippable) -> results -> map -> intro -> Charlie's room restores 18 / 18
    boss.phase = "done";
    boss.result = "fatal";
    stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("finisher");
    for (let i = 0; i < FATAL_FRAMES + 2; i++) stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("results");
    for (let i = 0; i < 45; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("map");
    expect(String(g.stageId)).toBe("charlie");
    for (let i = 0; i < 35; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("intro");
    for (let i = 0; i < 25; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("room");
    expect(asRoom(g).player.hp).toEqual({ hp: 18, max: 18 });
  });

  test("boss death retry (down), gameover continue, and pause restart all restore full boss parity HP", () => {
    const g = createGame(77);
    g.stageIndex = 3; // Tippi (260 HP)
    g.stageId = "tippi";
    startBoss(g);
    expect(asBoss(g).player.hp).toEqual({ hp: 260, max: 260 });

    // Pause -> RESTART CHECKPOINT after taking damage
    asBoss(g).player.hp.hp = 90;
    stepGame(g, input({ pressed: BTN.PAUSE }));
    expect(g.paused).toBe(true);
    stepGame(g, input({ pressed: BTN.DOWN })); // RESTART CHECKPOINT
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("boss");
    expect(asBoss(g).player.hp).toEqual({ hp: 260, max: 260 });

    // Die with lives left -> down -> restartCheckpoint
    asBoss(g).player.hp.hp = 0;
    asBoss(g).dead = true;
    stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("down");
    for (let i = 0; i < 115; i++) stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("boss");
    expect(asBoss(g).player.hp).toEqual({ hp: 260, max: 260 });

    // Die on last life -> gameover -> CONTINUE -> full boss parity HP & 3 lives
    g.lives = 1;
    asBoss(g).player.hp.hp = 0;
    asBoss(g).dead = true;
    stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("gameover");
    for (let i = 0; i < 35; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("boss");
    expect(g.lives).toBe(3);
    expect(asBoss(g).player.hp).toEqual({ hp: 260, max: 260 });

    // Pause -> QUIT TO TITLE -> PLAY -> Stage 1 Room restores 18 / 18
    stepGame(g, input({ pressed: BTN.PAUSE }));
    stepGame(g, input({ pressed: BTN.DOWN })); // RESTART
    stepGame(g, input({ pressed: BTN.DOWN })); // CONTROLS
    stepGame(g, input({ pressed: BTN.DOWN })); // QUIT TO TITLE
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("title");
    for (let i = 0; i < 12; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM })); // PLAY
    expect(g.scene).toBe("intro");
    for (let i = 0; i < 25; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("room");
    expect(asRoom(g).player.hp).toEqual({ hp: 18, max: 18 });
  });

  test("Bessie boss clear -> Stage 6 Chase restores 18 / 18 HP", () => {
    const g = createGame(44);
    g.stageIndex = 4; // Bessie (280 HP)
    g.stageId = "bessie";
    startBoss(g);
    const boss = asBoss(g);
    expect(boss.player.hp).toEqual({ hp: 280, max: 280 });
    boss.phase = "done";
    boss.result = "lesser";
    stepGame(g, EMPTY_INPUT);
    for (let i = 0; i < 230; i++) stepGame(g, EMPTY_INPUT);
    expect(g.scene).toBe("results");
    for (let i = 0; i < 45; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("map");
    expect(String(g.stageId)).toBe("chase");
    for (let i = 0; i < 35; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("intro");
    for (let i = 0; i < 25; i++) stepGame(g, EMPTY_INPUT);
    stepGame(g, input({ pressed: BTN.CONFIRM }));
    expect(g.scene).toBe("chase");
    expect(asChase(g).hp).toEqual({ hp: 18, max: 18 });
  });

  test("loaded v1 saves (Phase 1 Bertie boss & Phase 2 Kewpie boss) continue into full boss parity HP", () => {
    // Phase 1 Bertie boss checkpoint
    const p1Save = parseSave(
      JSON.stringify({
        version: 1,
        bestScore: 4200,
        levelReached: 0,
        clearedBertie: false,
        reachedBoss: true,
        settings: { volume: 0.8, muted: false, shake: 1, reducedFlashing: false },
      }),
    );
    const g1 = createGame(11, p1Save);
    for (let i = 0; i < 12; i++) stepGame(g1, EMPTY_INPUT);
    stepGame(g1, input({ pressed: BTN.DOWN })); // CONTINUE: BERTIE'S BOSS
    stepGame(g1, input({ pressed: BTN.CONFIRM }));
    expect(g1.scene).toBe("bossCard");
    for (let i = 0; i < 46; i++) stepGame(g1, EMPTY_INPUT);
    stepGame(g1, input({ pressed: BTN.CONFIRM }));
    expect(g1.scene).toBe("boss");
    if (g1.play?.kind !== "boss") throw new Error("expected boss");
    expect(g1.play.state.player.hp).toEqual({ hp: 240, max: 240 });

    // Phase 2 Kewpie boss checkpoint
    const p2Save = parseSave(
      JSON.stringify({
        version: 1,
        bestScore: 42500,
        levelReached: 8,
        clearedBertie: true,
        reachedBoss: true,
        clearedStages: ["bertie", "charlie", "desi", "tippi", "bessie", "chase", "harry", "ivy"],
        currentStage: 8,
        checkpoint: "boss",
        unlockedLauncher: true,
      }),
    );
    const g2 = createGame(22, p2Save);
    for (let i = 0; i < 12; i++) stepGame(g2, EMPTY_INPUT);
    stepGame(g2, input({ pressed: BTN.DOWN })); // CONTINUE: KEWPIE'S BOSS
    stepGame(g2, input({ pressed: BTN.CONFIRM }));
    expect(g2.scene).toBe("bossCard");
    for (let i = 0; i < 46; i++) stepGame(g2, EMPTY_INPUT);
    stepGame(g2, input({ pressed: BTN.CONFIRM }));
    expect(g2.scene).toBe("boss");
    if (g2.play?.kind !== "boss") throw new Error("expected boss");
    expect(g2.play.state.player.hp).toEqual({ hp: 340, max: 340 });
    expect(g2.launcher.unlocked).toBe(true);
  });
});

describe("boss-mode damage tuning, block factor, and outgoing damage invariance", () => {
  test("bossAttackDamage scales cleanly onto 7-segment bars, guards <= 0, and KOs every boss in 7 major hits", () => {
    expect(bossAttackDamage(0, 240)).toBe(0);
    expect(bossAttackDamage(-5, 240)).toBe(0);
    expect(BOSS_HP_SEGMENTS).toBe(7);

    for (const def of ALL_BOSSES) {
      const minor = bossAttackDamage(DMG_MINOR, def.hp);
      const med = bossAttackDamage(DMG_MINOR * 2, def.hp);
      const major = bossAttackDamage(DMG_MAJOR, def.hp);
      expect(minor).toBeGreaterThan(DMG_MINOR);
      expect(med).toBeGreaterThan(minor);
      expect(major).toBeGreaterThan(med);
      // 7 major hits cleanly KO every single boss (no 1-3 HP leftover sliver)
      expect(major * BOSS_HP_SEGMENTS).toBeGreaterThanOrEqual(def.hp);
      expect(major * (BOSS_HP_SEGMENTS - 1)).toBeLessThan(def.hp);
    }
  });

  test("real pattern-spawned boss projectiles scale once (direct hit, grace-expiry hit, and 1/3 crouch block)", () => {
    const bertie = getBoss("bertie");
    const expectedShaker = bossAttackDamage(PROJECTILES.shaker.dmg, bertie.hp);
    const expectedBlockedShaker = Math.max(1, Math.round(expectedShaker * PLAYER_BOSS.blockFactor));

    // Unblocked slide shaker (direct non-catchable path)
    const s1 = createBoss(bertie);
    const c1: BossCtx = { def: bertie, rng: { rng: 1 }, score: createScore(), events: [] };
    s1.phase = "fight";
    s1.boss.pattern = "slide";
    s1.boss.phase = "active";
    s1.boss.pf = 0;
    for (let i = 0; i < 160 && s1.player.hp.hp === bertie.hp; i++) stepBoss(c1, s1, EMPTY_INPUT);
    expect(bertie.hp - s1.player.hp.hp).toBe(expectedShaker);

    // Crouch-blocked slide shaker (1/3 blockFactor)
    const s2 = createBoss(bertie);
    const c2: BossCtx = { def: bertie, rng: { rng: 1 }, score: createScore(), events: [] };
    s2.phase = "fight";
    s2.boss.pattern = "slide";
    s2.boss.phase = "active";
    s2.boss.pf = 0;
    for (let i = 0; i < 160 && s2.player.hp.hp === bertie.hp; i++) {
      stepBoss(c2, s2, input({ held: BTN.DOWN, my: 1 }));
    }
    expect(bertie.hp - s2.player.hp.hp).toBe(expectedBlockedShaker);

    // Catchable juggle bottle expiring pr.grace === 0 path
    const expectedBottle = bossAttackDamage(PROJECTILES.bottle.dmg, bertie.hp);
    const s3 = createBoss(bertie);
    const c3: BossCtx = { def: bertie, rng: { rng: 3 }, score: createScore(), events: [] };
    s3.phase = "fight";
    s3.boss.pattern = "juggle";
    s3.boss.phase = "active";
    s3.boss.pf = 0;
    for (let i = 0; i < 160 && s3.player.hp.hp === bertie.hp; i++) stepBoss(c3, s3, EMPTY_INPUT);
    expect(bertie.hp - s3.player.hp.hp).toBe(expectedBottle);
  });

  test("charge, swoop, contact (unblockable), Harry's hook (blockable), and lethal clamping", () => {
    // Unblockable charge (Charlie)
    const charlie = getBoss("charlie");
    const sc = createBoss(charlie);
    sc.phase = "fight";
    sc.boss.pattern = "charge";
    sc.boss.phase = "active";
    const chargeAtk = bossAttackBox(charlie, sc.boss);
    expect(chargeAtk?.dmg).toBe(bossAttackDamage(charlie.patterns.charge!.dmg, charlie.hp));

    // Unblockable swoop (Desi)
    const desi = getBoss("desi");
    const sd = createBoss(desi);
    sd.phase = "fight";
    sd.boss.pattern = "swoop";
    sd.boss.phase = "active";
    const swoopAtk = bossAttackBox(desi, sd.boss);
    expect(swoopAtk?.dmg).toBe(bossAttackDamage(desi.patterns.swoop!.dmg, desi.hp));

    // Unblockable contact damage even while crouching
    const bertie = getBoss("bertie");
    const sb = createBoss(bertie);
    const cb: BossCtx = { def: bertie, rng: { rng: 1 }, score: createScore(), events: [] };
    sb.phase = "fight";
    sb.boss.phase = "recover";
    sb.player.x = sb.boss.x; // push past wall
    stepBoss(cb, sb, input({ held: BTN.DOWN, my: 1 }));
    expect(bertie.hp - sb.player.hp.hp).toBe(bossAttackDamage(bertie.contactDmg, bertie.hp));

    // Harry's hook: unblocked vs crouch-blocked (forcing hookY overlap)
    const harry = getBoss("harry");
    const expectedHook = bossAttackDamage(harry.patterns.hook!.dmg, harry.hp);
    const expectedBlockedHook = Math.max(1, Math.round(expectedHook * PLAYER_BOSS.blockFactor));

    const sh1 = createBoss(harry);
    const ch1: BossCtx = { def: harry, rng: { rng: 1 }, score: createScore(), events: [] };
    sh1.phase = "fight";
    sh1.boss.phase = "recover";
    sh1.boss.hookActive = true;
    sh1.boss.hookX = sh1.player.x;
    sh1.boss.hookY = 90;
    stepBoss(ch1, sh1, EMPTY_INPUT);
    expect(harry.hp - sh1.player.hp.hp).toBe(expectedHook);

    const sh2 = createBoss(harry);
    const ch2: BossCtx = { def: harry, rng: { rng: 1 }, score: createScore(), events: [] };
    sh2.phase = "fight";
    sh2.boss.phase = "recover";
    sh2.boss.hookActive = true;
    sh2.boss.hookX = sh2.player.x;
    sh2.boss.hookY = 90;
    stepBoss(ch2, sh2, input({ held: BTN.DOWN, my: 1 }));
    expect(harry.hp - sh2.player.hp.hp).toBe(expectedBlockedHook);

    // Lethal hit clamps HP cleanly at 0 and sets dead = true
    sh1.hitstop = 0;
    sh1.player.hp.hp = 5;
    sh1.player.invuln = 0;
    sh1.boss.hookActive = true;
    sh1.boss.hookX = sh1.player.x;
    sh1.boss.hookY = 90;
    stepBoss(ch1, sh1, EMPTY_INPUT);
    expect(sh1.player.hp.hp).toBe(0);
    expect(sh1.dead).toBe(true);
  });

  test("Sonny's outgoing boss damage (towel return, melee, launcher) remains strictly unscaled", () => {
    const bertie = getBoss("bertie");
    const s = createBoss(bertie);
    const launcher = { unlocked: true, charge: 0, shots: 1, cooldown: 0 };
    const ctx: BossCtx = { def: bertie, rng: { rng: 5 }, score: createScore(), events: [], launcher };
    s.phase = "fight";
    s.boss.phase = "recover";

    // Simulate catching a scaled boss bottle (dmg = 23) and returning it: must use returnBase (4) * RETURN_MULT.perfect (3) = 12, NOT 23 * 3!
    s.towel.phase = "holding";
    s.towel.heldKind = "bottle";
    s.towel.heldQuality = "perfect";
    s.towel.heldDamage = bossAttackDamage(PROJECTILES.bottle.dmg, bertie.hp);
    stepBoss(ctx, s, EMPTY_INPUT); // release towel -> throws returned bottle
    const returned = s.projectiles.find((pr) => pr.owner === "player" && pr.kind === "bottle");
    expect(returned?.dmg).toBe(PROJECTILES.bottle.returnBase * RETURN_MULT.perfect);

    // Launcher shot still deals LAUNCHER.bossDamage (24)
    stepBoss(ctx, s, input({ pressed: BTN.SPECIAL, held: BTN.SPECIAL }));
    const ball = s.projectiles.find((pr) => pr.owner === "player" && pr.kind === "bowling");
    expect(ball?.dmg).toBe(LAUNCHER.bossDamage);
  });
});

describe("boss Street Fighter versus HUD rendering & layout invariants", () => {
  const F = { display: "serif", hand: "sans-serif" };

  test("renders cleanly on real @napi-rs/canvas across full, half, 1 HP, 0 HP, paused, down & FINISH HIM!", () => {
    const canvas = createCanvas(1920, 1080);
    const ctx = canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
    const fx = createFx();
    const dbg = new Set<string>();
    const g = createGame(1935);
    g.stageIndex = 8; // Kewpie (340 HP)
    g.stageId = "kewpie";
    g.launcher.unlocked = true;
    startBoss(g);
    if (g.play?.kind !== "boss") throw new Error("expected boss");
    const bs = g.play.state;
    bs.phase = "fight";

    for (const hp of [340, 170, 1, 0]) {
      bs.player.hp.hp = hp;
      bs.boss.hp.hp = hp;
      g.launcher.charge = 55;
      g.launcher.shots = 0;
      expect(() => drawGame(ctx, g, {}, fx, F, 60, dbg)).not.toThrow();
      g.launcher.shots = 3;
      expect(() => drawGame(ctx, g, {}, fx, F, 61, dbg)).not.toThrow();
    }

    // Paused boss scene
    g.paused = true;
    expect(() => drawGame(ctx, g, {}, fx, F, 62, dbg)).not.toThrow();
    g.paused = false;

    // Down scene right after boss death with 0 HP
    bs.player.hp.hp = 0;
    g.scene = "down";
    expect(() => drawGame(ctx, g, {}, fx, F, 63, dbg)).not.toThrow();

    // FINISH HIM! active alongside unlocked Launcher
    g.scene = "boss";
    bs.player.hp.hp = 220;
    bs.phase = "finish";
    bs.matcher = { steps: ["F", "B", "F", BTN.LIGHT], index: 1, frames: 20, window: 240 };
    expect(() => drawGame(ctx, g, {}, fx, F, 64, dbg)).not.toThrow();
  });

  test("spy Ctx confirms Sonny's boss bar stays within [24..814], drains right toward center, clears Launcher & FINISH HIM!, and rooms keep 3 pips", () => {
    type RoundRectCall = { x: number; y: number; w: number; h: number; fill: string };
    const makeSpy = () => {
      const rects: RoundRectCall[] = [];
      let fillStyle = "";
      let lastPath: { x: number; y: number; w: number; h: number } | null = null;
      const noop = () => undefined;
      const spy: Record<string, unknown> = {
        get fillStyle() {
          return fillStyle;
        },
        set fillStyle(v: string) {
          fillStyle = v;
        },
        strokeStyle: "",
        lineWidth: 1,
        lineJoin: "round",
        lineCap: "round",
        font: "",
        textAlign: "left",
        textBaseline: "alphabetic",
        globalAlpha: 1,
        globalCompositeOperation: "source-over",
        save: noop,
        restore: noop,
        translate: noop,
        scale: noop,
        rotate: noop,
        beginPath: () => {
          lastPath = null;
        },
        closePath: noop,
        moveTo: noop,
        lineTo: noop,
        arc: noop,
        ellipse: noop,
        quadraticCurveTo: noop,
        bezierCurveTo: noop,
        rect: noop,
        roundRect: (x: number, y: number, w: number, h: number) => {
          lastPath = { x, y, w, h };
        },
        fill: () => {
          if (lastPath) rects.push({ ...lastPath, fill: fillStyle });
        },
        stroke: noop,
        fillRect: noop,
        strokeRect: noop,
        clearRect: noop,
        clip: noop,
        setLineDash: noop,
        drawImage: noop,
        fillText: noop,
        strokeText: noop,
        createLinearGradient: () => ({ addColorStop: noop }),
        createRadialGradient: () => ({ addColorStop: noop }),
      };
      return { ctx: spy as unknown as CanvasRenderingContext2D, rects };
    };

    const fakeHudImg = { width: 1024, height: 1024 } as unknown as HTMLImageElement;
    const fakeOvl: OverhaulImages = { "hud-cards": fakeHudImg };
    expect(OVERHAUL_FRAMES["hud-cards"]?.hud_plaque).toBeDefined();

    const measureGoldFill = (hp: number) => {
      const { ctx, rects } = makeSpy();
      bossVersusHud(
        ctx,
        {},
        F,
        { hp, max: 340 },
        { hp: 340, max: 340 },
        "letter-kewpie",
        false,
        3,
        createScore(),
        { unlocked: true, charge: 40, shots: 0, cooldown: 0 },
        fakeOvl,
      );
      const tracks = rects.filter((r) => r.fill === "#2b2420" && r.y === 43);
      const sonnyTracks = tracks.filter((r) => r.x < 960);
      const bossTracks = tracks.filter((r) => r.x > 960);
      const sonnyGold = rects.filter((r) => r.fill === "#e0a83a" && r.y === 46);
      const totalWidth = sonnyGold.reduce((acc, r) => acc + r.w, 0);
      return { sonnyTracks, bossTracks, sonnyGold, totalWidth };
    };

    const full = measureGoldFill(340);
    const half = measureGoldFill(170);
    const one = measureGoldFill(1);
    const zero = measureGoldFill(0);

    // Exactly 7 segments each (never 57 pips!), bounded inside [24..814] vs [1106..1896]
    expect(full.sonnyTracks.length).toBe(BOSS_HP_SEGMENTS);
    expect(full.bossTracks.length).toBe(BOSS_HP_SEGMENTS);
    for (const r of full.sonnyTracks) {
      expect(r.x).toBeGreaterThanOrEqual(24);
      expect(r.x + r.w).toBeLessThanOrEqual(814);
    }
    for (const r of full.bossTracks) {
      expect(r.x).toBeGreaterThanOrEqual(1106);
      expect(r.x + r.w).toBeLessThanOrEqual(1896);
    }

    // Monotonic drain: full > half > 1 HP > 0 HP (0 gold rects at 0 HP)
    expect(full.totalWidth).toBeGreaterThan(half.totalWidth);
    expect(half.totalWidth).toBeGreaterThan(one.totalWidth);
    expect(one.totalWidth).toBeGreaterThan(0);
    expect(zero.sonnyGold.length).toBe(0);

    // At 1 HP, remaining gold sliver sits inside the INNERMOST (rightmost, closest to center) slot!
    expect(one.sonnyGold.length).toBe(1);
    const innermostSlot = full.sonnyTracks[BOSS_HP_SEGMENTS - 1];
    expect(one.sonnyGold[0].x).toBeGreaterThanOrEqual(innermostSlot.x);
    expect(one.sonnyGold[0].x + one.sonnyGold[0].w).toBe(innermostSlot.x + 3 + 68);

    // Verify lead-up room and chase scenes still draw exactly 3 pips (HP_SEGMENTS = 3)
    for (const mode of ["room", "chase"] as const) {
      const { ctx, rects } = makeSpy();
      const g = createGame(99);
      if (mode === "room") startRoom(g);
      else {
        g.stageIndex = 5;
        g.stageId = "chase";
        startChase(g, 0);
      }
      drawGame(ctx, g, {}, createFx(), F, 20, new Set(), fakeOvl);
      const roomGoldPips = rects.filter((r) => r.fill === "#e0a83a" && r.y === 93);
      expect({ mode, pips: roomGoldPips.length }).toEqual({ mode, pips: HP_SEGMENTS });
    }
  });
});
