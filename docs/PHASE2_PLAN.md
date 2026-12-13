# Phase 2 Plan — All Levels, Bosses, Chase & Labyrinth (v2, revised after Round 1 review)

**Repo:** `~/Projects/Sonny-s-Shining` (`main`, post-`fb7582e`; Phase 1 shipped at `064b57d` → `167412c` → `4059c4e`).
**Production URL:** `https://sonnys-shining.vercel.app/play` (deploy from `web/` via `vercel deploy --prod --yes --scope hustle-launch`; update `web/app/play/page.tsx` metadata for full campaign).
**Sources:** `docs/PHASE1_HANDOFF.md`, `docs/PHASE1_PLAN.md`, `art/reference/ART-DIRECTION.md` + all 14 plates, `GDD.md`, `SCRIPT.md`, and `web/game/`.
**Untouched:** `publish/` (KDP covers waiting on Michael's upload).

---

## 0. Phase 1 `167412c` Spot-Check Resolutions (Audited & Fixed in Phase 2)

All 6 Round 1 reviewers audited `167412c` directly in code and PNGs. Every gap found is fixed explicitly in Phase 2:

1. **Gate input swallow & gamepad gate (`host.ts`, `devices.ts`):**
   - Fix desktop `pointerdown` → trailing `mousedown` leak and touch `HostHandle.press(b)` leak: in `press(b)`, return early after dismissing the gate (`if (gate) { start(); return; }`), and add `swallowFrames = 1` post-gate so trailing `mousedown`/latch edges cannot fire on frame 1 (critical for `?level=<stageId>`).
   - Poll `devices.pollGamepads()` while `gate === true` so gamepad-only players can dismiss the gate (audio resumes on next click/tap if blocked by autoplay policy).
2. **Honest towel timing (`towel.ts`, `room.ts`, `boss.ts`):**
   - Extract one shared helper `resolveCatch(towel, proj, inRadius)` in `towel.ts` (eliminates room/boss copy-paste).
   - Reset `proj.inside = 0` whenever `!inRadius` (fixes oscillating `wave` / descending `rain` falsely flagging honest catches as late) and simplify check to `proj.inside > 0`. Add boss-mode + `grace >= 0` unit tests.
3. **Touch stick & gamepad angular sectors + blur sync (`PlayClient.tsx`, `devices.ts`, `boss.ts`):**
   - Require dominant axis for directional buttons and boss analog crouch: `UP` only when `ay < -0.6 && Math.abs(ay) > 1.3 * Math.abs(ax)` (and matching 1.3× ratio for `DOWN`/`LEFT`/`RIGHT`, hysteresis off at `0.45`). Eliminates accidental boss jumps/crouches and diagonal double-presses in Settings.
   - Import `BTN` from `@/game/core/input` in `PlayClient.tsx` (zero duplicate bitmasks); add `setPointerCapture` + `onPointerCancel` on `pad-pause`; reset `dirsRef` + knob on `blur`/`visibilitychange`; drive touch knob via a DOM ref (`style.transform`) instead of `setKnob` React state on `pointermove`.
   - Gamepad `inputHint` switches to `"pad"` only on button press or stick magnitude `> 0.35` (avoids stick drift hijacking hints).
4. **Single `isPlayScene(scene)` & pause/audio hygiene (`game.ts`, `host.ts`, `audio.ts`):**
   - Export `isPlayScene(scene)` (`room | boss | chase | labyrinth`) from `game.ts`; reuse in `host.ts` `pauseIfPlaying()` with `if (gate) return;`.
   - Pause/silence music when `g.paused === true`.
   - In `audio.ts`: wrap `new AC()` in `try/catch`, attach `.catch(() => undefined)` to `resume()`/`close()`, gate `event()` and `tickMusic()` on `c.state === "running"`, and reset `nextNote = 0` whenever music stops or suspends.
5. **Enemy soft-lock guard (`room.ts`):**
   - Parameterize `playMinY` per `LevelDef` (no hardcoded Bertie `140`).
   - Require minimum post-clamp distance `>= 220 px` from Sonny (never `140`), use a static lookup table of probe angles (`PROBE_DIRS`, no `Math.sin`/`cos`), validate probes against `buildGrid` same-component reachability (prevents Level 3 fire-escape balcony warping), skip permanent damage hazards and other enemies, and put relocated enemies into a 30-frame non-attacking `"recover"` grace window. Add dedicated unit test.
6. **Boss 1D wall, enraged telegraph floor & Bertie wall/cutout art defects:**
   - Replace 1D `playerWall` contact pushback during active `charge`/`swoop` with 2D AABB hitbox overlap (so Sonny can jump over low charges and crouch under aerial swoops).
   - Clamp enraged telegraphs to `Math.max(30, Math.round(tel * 0.8))` (all base telegraphs `>= 38f`). Export `JUMP_AIRTIME` from `difficulty.ts` and assert `fanGap >= JUMP_AIRTIME` in tests.
   - Fix `build-wall.ts`: read directly from `art/reference/berties-bustling-bubbles-keyart.jpeg`, cap bottle-row refill height at `h = 96` (above counter, clean vertical blend, no double-stamped curved bar corner/shaker), patch `wall-barfront.png` from a straight counter section (`x = 580..800`, not curved `x = 470`), fix right window bottom (`x = 1786`) cleanly without a dark rectangle breaking the smoke plume.
   - Fix `sonny-bowl.png` erase polygon in `art/pipeline/cutouts.json` to remove the remaining 15 px diagonal floor-plank stroke under Sonny's front shoe without nipping the toe.
7. **Canvas/SSR/missing-asset safety (`host.ts`, `hud.ts`, `roomView.ts`, `bossView.ts`):**
   - Null-safe `getContext("2d")` and `parentElement`; skip rendering if `pw <= 0 || ph <= 0 || scale <= 0`.
   - Shared `makeOffscreen(w, h)` returning `null` when `typeof document === "undefined"` (fixes `hud.ts` `tintCache` crash in Node/`@napi-rs/canvas`).
   - Real code-ink / text fallbacks whenever an image asset is absent (never invisible bosses, projectiles, or blank HUD names).

---

## 1. Campaign Structure & Explicit Scene Flow (10 Ordered Stages)

Matches `GDD.md` Parts 2–3 and `SCRIPT.md` Acts 1–3:

| Idx | Stage ID | Kind | Setting & Mechanics | Enemies / Boss | Finisher & Unlock |
|-----|----------|------|---------------------|----------------|-------------------|
| 0 | `bertie` | `level` | Speakeasy (tables, booths, dancers, puddles, glass, bar lobber) | Waitresses / **Bertie** | `→ → J` **LAST CALL** (trash can) |
| 1 | `charlie` | `level` | Moonlit Alley (dumpsters, box stacks, puddles, periodic steam vents, garbage truck) | Kitchen Rats / **Charlie** (crab+mouse) | `← → K` **SPECIAL OF THE DAY** (stock pot → compactor) |
| 2 | `desi` | `level` | Brownstone Fire Escape (straight-on zigzag iron landings/ramps over brick facade & night sky, lobbing Desi at roof) | Nightwear Tenants / **Desi** (rooster) | `→ ← J` **LINE DRY** (clothesline zip) |
| 3 | `tippi` | `level` | Crimson Studio (suspended cages, chrome poles, disco ball, benches, glass) | Club Patrons / **Tippi** (raven) | `→ → K` **LAST DANCE** (pole javelin) · **Unlocks Ball Launcher** |
| 4 | `bessie` | `level` | Bouncing Ballroom (tables, pillars, velvet ropes, crowd dancers, capped gel lights) | Patrons + Gorilla Bouncers / **Bessie** (cat DJ) | `← → J` **FINAL SPIN** (bowling throw → glass doors) |
| 5 | `chase` | `chase` | True 90° overhead 4-lane city avenue; taxi pursues Kewpie's limo; headlights, ram, brake, pickups | Traffic / Limo | Scripted **Harry's Tow Truck T-bone crash** → `map` (Idx 6) |
| 6 | `harry` | `level` | Chop-Shop Hangar (car wrecks, tire stacks, tool racks, oil slicks, sparking wires, winch crane) | Hyena Mechanics / **Harry** (bulldog) | `→ → K` **CHOP SHOP CHOP** (winch cable discs) |
| 7 | `ivy` | `level` | Night Wharf & Tower (containers, luxury cars, dark wharf lightmap pools, tower lobber) | Walrus/Seal Dockers / **Ivy** (owl) | `← ← J` **LIGHTS OUT** (Tiffany lamp + outlet) |
| 8 | `kewpie` | `level` | Kicking Klipper Deck (10 bowling lanes, pin racks, champagne fountains, deterministic sway; engine-room boss) | Penguin Sailors / **Kewpie** (pig, 2 forms: tux → bowling shirt) | `→ ← → J` **PERFECT 300** (Ball Launcher inflation → POP) |
| 9 | `labyrinth` | `labyrinth` | Below-deck non-combat exploration walk (Mirror → Mask → Red → Collection) → Dawn stern railing & Lucy's boat | Non-combat epilogue | `"She keeps running. You keep following."` — **THE END** |

### Explicit Scene Transition Table (`next` scene is replaced by `map` & `ending`)

| Scene | Transitions Out | Confirm/Back Guard |
|-------|-----------------|--------------------|
| `title` | PLAY → `map` (idx 0); CONTINUE → resumes saved `currentStage` + `checkpoint` (`boss` → `bossCard`, `chase` → `chase` at `chaseCheckpoint`, `labyrinth` → `labyrinth`, else `map`); LEVEL SELECT → `levelSelect`; CONTROLS/SETTINGS → panel | `sf > 10` |
| `levelSelect` | CONFIRM on unlocked stage → `intro` (level/chase) or `labyrinth`; BACK → `title` | `sf > 15` |
| `map` | CONFIRM/LIGHT → `intro` (or `labyrinth` if idx 9); BACK → `title` | `sf > 30` |
| `intro` | `sf >= INTRO_FRAMES` or CONFIRM/BACK (`sf > 20`) → `room` (level) or `chase` (chase) | `sf > 20` |
| `room` | Clear waves + reach `bossTrigger` → `bossCard`; HP=0 → `down` / `gameover` | active play |
| `bossCard` | `sf >= BOSS_CARD_FRAMES` or CONFIRM (`sf > 45`) → `boss` | `sf > 45` |
| `boss` | Defeat + finisher sequence/timeout → `finisher`; HP=0 → `down` / `gameover` | active play |
| `finisher` | `sf >= len` or CONFIRM (`sf > 90`) → `results` (if Tippi cleared first time, shows Launcher Unlocked callout on `results`) | `sf > 90` |
| `chase` | Scripted 110f T-bone finishes → `results`; HP=0 → `down` / `gameover` | active play |
| `results` | CONFIRM → `map` (next `stageIndex`) | `sf > 40` |
| `labyrinth` | Exit Room 4 stern door → `ending` | active play (combat buttons no-op) |
| `ending` | Dawn cutscene + credits montage; CONFIRM (`sf > 90`) or auto-end → marks `completedCampaign`, resets `currentStage=0, checkpoint="room"`, returns to `title` | `sf > 90` |
| `down` | `sf >= DOWN_FRAMES` → `restartCheckpoint` (`room` / `boss` / `chase`) | auto |
| `gameover` | CONTINUE → refill lives, `restartCheckpoint`; QUIT → `title` | `sf > 30` |

---

## 2. Art Pipeline, Canonical Rules & Lazy-Loading Asset Budget

### 2.1 Art Contracts (Strict `ART-DIRECTION.md`)
- **Zero Neon-era art, zero `ctx.shadowBlur`, zero `ctx.filter`.** Flat cel colour, `#0d0a07` crisp ink (4 px outer / 2 px interior), parchment ground (`#e8d9b8`–`#f3e6c8`), flat 22% ink ellipse contact shadows.
- **Straight-on, front-facing isometric camera** (`FLOOR_SY = 0.55`, no x-skew) for ALL 8 rooms + Labyrinth.
  - **Level 3 Fire Escape:** "void" blockers render as open night sky / straight-on brick brownstone facade with warm lit windows behind iron-grating landings and connecting stair ramps (never opaque floor tiles with fence rects); Desi lobs from the `y = 0` roof cornice.
  - **Lighting caps (no murk / no neon bloom):** Level 7 (`darkness`) ambient tint capped at `<= 0.55` alpha deep indigo-ink with crisp warm spotlight pools and enemy eye glints + projectile telegraphs drawn *after* the lightmap; Level 5 (`strobe`) gel overlays capped at `<= 0.16` alpha; Chase and World Map strictly flat-cel + `#0d0a07` ink.
- **True side-view** on all 8 boss fights; **true 90° overhead** on Bonus Chase.
- **Left-facing bosses + NEVER mirror text (enforced by unit test):**
  - `web/scripts/prep-bosses.ts` (deterministic `sharp` step run after `art:cut`, committed PNGs like `build-wall.ts`) flips `desi-a.png`, `desi-b.png`, and `harry-a.png` horizontally so they face LEFT toward Sonny, then composites the upright unflipped `DDD.` monogram and `HARRY` name tape cleanly onto the flat robe/coverall!
  - All runtime text-bearing cutouts (`desi-a`, `desi-b`, `bessie-a`, `harry-a`, `harry-b`, `kewpie-a`) have `flip === false` at runtime (asserted by unit test). Only text-free right-facing cutouts flip at runtime (`bertie-juggle`, `tippi-a`).
  - **Per-pose scaling & Bessie booth continuity:** `BossDef` defines explicit `heightA` and `heightB` so wide vs tall pose pairs (`charlie-a/b`, `tippi-a/b`, `kewpie-a/b`) keep consistent body scale. For Bessie, her DJ booth stays persistently anchored on the right of the arena (`bessie-a` behind booth during attacks; during `taunt`, a persistent static booth stands on the right while `bessie-b` steps out to its left).
- **Never mix cutouts and code rigs of the same character in one scene:**
  - Mirror Room reflection uses `ctx.clip()` + Sonny's **front-view code rig** (never `sonny-bowl.png`, never flips `"Sonny"` chest script).
  - Pre-cut ensemble plates (`ens-*.png`) appear only on Stage Intro Cards; active combat uses front/back/side code rigs traced from `ensemble-characters.jpeg`.
  - Boss HUD `lettering()` takes a `maxW` parameter so wide plate names (`CHARLIE`, `BESSIE`, `KEWPIE`) fit inside `x=1126..1290` without overlapping the boss health bar.

### 2.2 Cutout Cleanup, Plate Letterings & PNG Optimization (`art/pipeline/cutouts.json`, `cut-plates.ts`, `prep-bosses.ts`, `build-wall.ts`)
- **Clean ALL defective cutouts** (`holes` + `erase` in `cutouts.json`):
  - **Bosses:** `charlie-a/b` (claw/reins pockets + stray ticks), `desi-a/b` (back/arm/leg pockets + floor/wall lines), `tippi-a/b` (floor lines + 3 wing/elbow/tail pockets), `bessie-a/b` (headband/waist/booth/akimbo pockets + floor lines), `harry-a/b` (floor planks/gears/nuts + wrench socket + akimbo elbow pockets), **`ivy-a` (erase BOTH `IMPORTS` crates, fallen vase, floor planks, and floating Tiffany lamp so Ivy has a clean spread-wing flying/casting silhouette!)**, `kewpie-a` (dangling line under spiked ball).
  - **Hero/Lucy/Ensemble:** `sonny-bowl` (fix remaining 15 px diagonal floor-plank stroke), `lucy-rear` (2 arm-loop pockets), `ens-waitresses` (2 leg/broom trapezoids), `ens-tenants` (widen `box[0]` left for pigeon wing + center pocket), `ens-mechanics` (widen `box[0]` left for hammer + hyena pockets), `ens-patrons`, `ens-dockers`, `ens-sailors` (trapped pockets).
- **Extract canonical plate letterings & props:**
  - 7 boss name letterings from plate top-left (`letter-charlie.png` .. `letter-kewpie.png`, ~6–12 KB each quantized).
  - Floating plate props: `prop-pan.png` (Charlie), `prop-record.png` (Bessie), `prop-muffler.png` (Harry), `prop-lamp.png` + `prop-crate.png` (Ivy). (Harry's wrench is gripped in his hands on the plate, so render thrown wrenches in crisp canonical code ink.)
- **PNG optimization & cleanup:**
  - Apply `palette: true, quality: 92, compressionLevel: 9, dither: 0` across ALL 3 PNG writers (`cut-plates.ts` `cut()` & `letter()`, `build-wall.ts` `wall-barfront.png`, and `prep-bosses.ts`). Visually inspect `bessie-a/b` (sequins) and `ivy-a/b` (feathers/pearls) for crisp flat cel quality.
  - Re-encode `keyart-full.jpg` at `quality: 82` (~300–350 KB).
  - Remove `keyart-wallsrc` from `art/pipeline/cutouts.json` and delete unused `keyart-wallsrc.jpg`, `prop-bottle2.png`, `prop-shaker2.png` from `web/public/game/canon/`.
  - Add `Cache-Control: public, max-age=86400, stale-while-revalidate=604800` for `/game/canon/:path*` in `web/next.config.ts`.
  - Target total `web/public/game/canon/` weight: **~2.3–2.8 MB** (down from 6.3 MB despite adding all boss letterings & props!).

### 2.3 Per-Level Lazy Asset Loading (`web/game/engine/assets.ts` + `host.ts`)
- **Gate boot bundle (minimal, ~330 KB):** ONLY `keyart-full.jpg` + `letter-sonny.png`. Gate opens fast!
- **Shared narrative bundle (prefetched right after gate dismiss, ensured before `map`/`finisher`/`results`/`ending`):** `sonny-bowl.png`, `sonny-rear.png`, `lucy-front.png`, `lucy-rear.png`.
- **Per-stage bundles (`STAGE_ASSETS[stageId]`):**
  - `bertie`: `wall-room.jpg`, `wall-barfront.png`, `bertie-juggle.png`, `bertie-crossed.png`, `bertie-ears.png`, `prop-bottle.png`, `prop-shaker.png`, `prop-martini.png`, `letter-berties.png`, `letter-bertie.png`, `ens-waitresses.png`
  - `charlie`: `charlie-a.png`, `charlie-b.png`, `letter-charlie.png`, `ens-kitchen.png`, `prop-pan.png`
  - `desi`: `desi-a.png`, `desi-b.png`, `letter-desi.png`, `ens-tenants.png`
  - `tippi`: `tippi-a.png`, `tippi-b.png`, `letter-tippi.png`, `ens-patrons.png`
  - `bessie`: `bessie-a.png`, `bessie-b.png`, `letter-bessie.png`, `ens-bouncer.png`, `ens-patrons.png`, `prop-record.png`
  - `chase`: `[]` (0 extra images)
  - `harry`: `harry-a.png`, `harry-b.png`, `letter-harry.png`, `ens-mechanics.png`, `prop-muffler.png`
  - `ivy`: `ivy-a.png`, `ivy-b.png`, `letter-ivy.png`, `ens-dockers.png`, `prop-lamp.png`, `prop-crate.png`
  - `kewpie`: `kewpie-a.png`, `kewpie-b.png`, `letter-kewpie.png`, `ens-sailors.png`
  - `labyrinth`: `[]` (0 extra images; uses shared narrative cutouts)
- **Deadlock-proof, race-safe `AssetLoader`:**
  - Export `ALL_ASSET_IDS` (union of all bundles) for headless `render-frames.ts` and manifest tests.
  - Deduplicates in-flight fetches (`inFlight: Map<AssetId, Promise<void>>`), deletes entry in `.finally()`, validates `img.naturalWidth > 0`, catches both `onerror` and `img.decode()` failures, enforces a 10 s per-image timeout (`clearTimeout` in `.finally()`, aborts timed-out image via `img.src = ""`), and supports `dispose()` cancellation.
  - Uses `Promise.allSettled` for the stage gate so a failed image NEVER deadlocks the loading screen; transient prefetch failures during `results`/`map` can be retried once on explicit stage entry without infinite-looping in rAF.
  - Monotonic `loadToken` in `host.ts` discards stale completions if the user switches stages quickly.
  - While loading a stage, `host.ts` pauses `stepGame`, calls `devices.latch.consume()` every frame (discarding buffered clicks/presses), draws a parchment loading bar, and calls `loop.reset()` when loading completes so `FixedLoop` never bursts 5 catch-up steps.

---

## 3. Architecture, Sim Mechanics & Fairness Contracts

### 3.1 Registry & Mode Separation (`web/game/data/` & `web/game/logic/`)
- **Zero single-level globals:** Delete `LEVEL` / `BOSS` exports from `game.ts`. Every state holds its `stageId`/`levelId`/`bossId` and resolves definitions from `campaign.ts` / `levels/index.ts` / `bosses/index.ts`.
- **Single tagged `play` union + widened checkpoint fields on `GameState`:**
  `play: { kind: "room"; state: RoomState } | { kind: "boss"; state: BossState } | { kind: "chase"; state: ChaseState } | { kind: "labyrinth"; state: LabyrinthState } | null`, `checkpoint: "room" | "boss" | "chase" | "labyrinth"`, and `chaseCheckpoint: number`.
- **Single projectile table (`web/game/data/projectiles.ts`):** `PROJECTILES[ProjKind]` owns `dmg`, `r`, `catchable`, `returnBase`, and visual metadata (eliminates 3 duplicate damage tables).
- **Data-driven `EnemyDef` (`web/game/data/enemies.ts`):** all 8 kinds with `move: "chase" | "weave" | "pack"` and `throw: ThrowParams | null` (e.g. Gorilla Bouncer has `throw: null`, heavy HP & slam; Patrons weave; Mechanics pack-flank).
- **Room Lobber generalization:** `lobber: { bossId: BossId; projKind: ProjKind; x; y; activeBelowY; interval; flight } | null` (used by Bertie, Desi, Ivy).
- **Per-level effects classification:**
  - `strobe` (Level 5) and `darkness` (Level 7) are **render-only** (never read by sim).
  - `sway` (Level 8 Kewpie's yacht) has two decoupled halves: a subtle, deterministic horizontal deck drift in `room.ts` driven by a pure periodic LUT of `room.frame` (never affected by settings so replays stay deterministic), while visual deck tilt/sway in `roomView.ts` scales with `settings.shake` (`0` when shake is OFF).
- **Shared movement/collision helper:** `labyrinth.ts` reuses `resolveObstacle` / facing / movement clamping from `room.ts` (no duplicated collision code).
- **Tightened ESLint determinism (`web/eslint.config.mjs`):**
  - Add `"crypto"`, `"setTimeout"`, `"setInterval"`, `"requestAnimationFrame"`, `"fetch"`, `"Image"`, `"globalThis"` to `no-restricted-globals` in `game/{core,data,logic}`.
  - Add `no-restricted-imports` blocking `**/engine/**` and `**/render/**` inside `game/{core,data,logic}`.

### 3.2 Ball Launcher (`BTN.SPECIAL = 4096`)
- Key: `E` / `U`; Gamepad: `RT` (button 7); Touch: `LAUNCH` button (shown only when unlocked).
- Unlocked upon clearing `tippi` (`stageIndex === 3`), persisted in `save.unlockedLauncher`. Runtime-unlocked (not saved) when `?level=` jumps to `stageIndex >= 4`.
- **Anti-exploit charge rule:** Charges `0..100` ONLY from Room enemy hits (`+10`), Boss **taunt-window** hits (`+12`), and towel catches (`+25` good, `+40` perfect) — **NEVER from off-window `meleeChip` or bowling ball launcher hits!** Full charge (`100`) loads **3 shots**.
- Firing launches a heavy bowling ball (`kind: "bowling"`): pierces/heavy-damages room enemies (`18` dmg); in Boss mode deals `24` dmg + brief stagger.
- `launcherCharge` and `launcherShots` are snapshotted at checkpoints and restored on `restartCheckpoint`.
- HUD shows charge meter, 3 shot pips, `"READY"` text badge (not color alone), SFX chime on full charge, and a one-time `"BALL LAUNCHER UNLOCKED"` callout on Tippi's Results screen.

### 3.3 Pattern-Block `BossDef` & Rigorous Fairness Invariants (`web/game/logic/boss.ts` + `patterns.ts`)
- Replace Bertie-only fields on `BossDef` with typed per-pattern param blocks (`patterns: { juggle?; slide?; fan?; charge?; rain?; swoop?; wave?; hook? }`) and optional multi-form data (`forms?: [BossFormDef, BossFormDef]` for Kewpie). Pattern steppers live in `logic/patterns.ts` keyed by `PatternId`.
- Dynamic facing (`dir = player.x < boss.x ? -1 : 1` during attacks); per-boss `enrageText`, `cardQuote`, `cardTips`, `finisher`, `finisherName`, `heightA`, `heightB`, `flipA`, `flipB`.
- **Kewpie Form Swap (data-driven via `forms`):** Crossing `enrageAt` (`0.55`) clamps HP at `Math.ceil(max * 0.55)` on that hit so no combined hit skips Form 2; cancels active pattern; clears boss projectiles; plays a 75-frame invulnerable `"transform"` phase (`"THE TUX COMES OFF!"`); switches to `kewpie-a.png` and starts Form 2's enraged sequence from index 0.
- **Strict Fairness Math (tested live in `sim.test.ts` across ALL 8 bosses):**
  1. **Enraged telegraph floor:** `Math.max(30, Math.round(tel * 0.8)) >= 30f` for every non-taunt pattern.
  2. **Jump clearance (`slide`, low `fan`, `charge`):** Sonny's airtime above attack top edge exceeds `(PLAYER_BOSS.width + 2 * r) / speed + 4f`. `charge` uses a **low lunge hitbox** (`y0 = 0, y1 = 96`, jumpable with `>100 px` clearance) with 1D `playerWall` disabled during active `charge` so Sonny cleanly jumps over or dodges through (`overlap <= 13f < 15f` dodge i-frames).
  3. **Crouch clearance (`swoop`, `hook`, high `fan`):** Lowest hitbox edge `>= PLAYER_BOSS.crouchHeight + 16` (`>= 136 px`). `swoop` elevates the boss hitbox (`y0 = 150, y1 = 330`) and disables 1D `playerWall` during active `swoop` so crouching Sonny ducks safely underneath.
  4. **`rain` safety:** Guaranteed safe horizontal gap `>= 140 px` whose center is placed within `<= 240 px` (`< 42 * 7.5 - 35 = 280 px`) of Sonny's `x` at telegraph start, telegraph `>= 42f`, catchable on descent, removed on `y <= 0 && vy < 0` even when `gravity === 0`.
  5. **`wave` / `hook` full-path check:** Projectile path across Sonny's x-band never spans both jump and crouch bands simultaneously; every pattern includes catchable items (`gold` / signature prop).
  6. **Spawn standoff:** Projectiles spawn at least `20 frames` of travel away from Sonny (boss min standoff / spawn clamp tested across left-wall to close-standoff positions).
  7. **Kill-time window:** Good catches alone (no melee, no launcher) kill every boss in **50–90 s (`3,000–5,400` frames)**; minimum kill time with launcher `>= 25 s`.

### 3.4 Bonus Chase Mode (`web/game/logic/chase.ts`)
- True 90° overhead 4-lane avenue (lane centers `[540, 820, 1100, 1380]`), starting at full 3-segment HP (`18`).
- Steer speed `15 px/f` (lane change `280 px = 19f`, comfortably under the `45f` headlight warning even at max Nitro speed), gentle keyboard lane-snap assist when steer released, `DOWN` brakes gently, `SPACE/LIGHT/HEAVY` triggers Ram boost (`18f` active i-frames + knockback, `120f` cooldown).
- Traffic spawner guarantees `>= 1` open & reachable lane per row (at most 2 lanes from Sonny's lane AND from the previous row's open lane: `560 px / 15 = 38f < 45f` warning; never 4-lane wall) and seeds deterministically from `(seed ^ Math.imul(chaseCheckpoint, 0x9e3779b1))`.
- Three checkpoints across ~1,600 frames (~27 s); hitting 0 HP triggers `down`/`gameover` and restarts at `chaseCheckpoint`.
- Progress `>= 1.0` enters 110-frame scripted **Harry's Tow Truck T-bone** (player invulnerable, inputs ignored, shake scaled by `settings.shake`) → `results` → `map` (Level 6).

### 3.5 Labyrinth & Dawn Ending (`web/game/logic/labyrinth.ts`)
- 4 sequential straight-on rooms (Mirror → Mask → Red → Collection), weary `0.72×` walk speed, zero enemies, combat buttons ignored, fixed bottom parchment cue `"Walk through the doorway ahead"`.
- Exiting Room 4 (`y < 200`) enters `ending`: Dawn stern railing cutscene, Lucy's fishing boat departing, `"She keeps running. You keep following. — THE END"` + quiet empty-locations credits montage.

### 3.6 Save `v1` Migration & Forward Compatibility (`web/game/logic/save.ts`)
- Preserves `SAVE_KEY = "sonnys-shining/save/v1"` and all Phase 1 keys (`version: 1`, `bestScore`, `levelReached`, `clearedBertie`, `reachedBoss`, `settings`).
- Additive fields: `clearedStages: string[]`, `currentStage: number`, `checkpoint: "room" | "boss" | "chase" | "labyrinth"`, `chaseCheckpoint: number`, `unlockedLauncher: boolean`, `completedCampaign: boolean`, `stageBest: Record<string, number>`, plus `extra?: Record<string, unknown>` preserving unknown keys across parse/serialize (forward-compatible!).
- **Exact migration rules:**
  - `clearedBertie === true` → adds `"bertie"` to `clearedStages`; `currentStage = Math.max(currentStage, 1)`.
  - `reachedBoss === true && !clearedBertie` → `currentStage = 0`, `checkpoint = "boss"`.
  - Filter `clearedStages` and `stageBest` keys strictly against `CAMPAIGN` IDs.
  - Clamp `currentStage` to `0..CAMPAIGN.length - 1` and `<= firstUnclearedIndex` (or `0` if `completedCampaign`).
  - Clamp `levelReached` to `0..CAMPAIGN.length - 1` (never overflows at 10).
  - First-run default (when storage has no key): `host.ts` checks `prefers-reduced-motion: reduce` and passes `{ prefersReducedMotion }` into `loadSave()` / `parseSave()` (keeping `save.ts` DOM-free).
  - `?level=<stageId>` (validated case-insensitively against `CAMPAIGN`, fallback to `title`), `?seed=` (`Number.isFinite`), and `?unlock=all` are strictly runtime-only and NEVER persisted.
  - `campaignStats` only commits room kills when a room is cleared (not inflated by failed attempts); `restartCheckpoint` resets `g.result = null` and restores checkpoint score & launcher state.

---

## 4. UX, Controls, Accessibility & 60 FPS Rendering

### 4.1 Accessibility (`reducedFlashing` & Motion)
- Central `flashAmp(settings)` helper in `render/fx.ts`:
  - **Always (`reducedFlashing: false`):** no full-field luminance or saturated-red oscillation `> 3 Hz` (period `>= 20f` at 60 Hz).
  - **`reducedFlashing: true`:** Bessie's gel lights/strobe become **static** low-alpha pools (`0 Hz`); gates Tippi disco glints, Harry wire sparks, Ivy `LIGHTS OUT` surge, Kewpie `POP` flash, Chase/T-bone crash flashes, enemy `hitFlash`, boss `flash`, and player `hurt` screen flash.
  - Unit test samples Bessie's strobe brightness + FX flash curves over 180 frames asserting `<= 3 Hz` when OFF and `0` flashes when ON.
- `settings.shake === 0` disables camera shake, Chase/T-bone shake, and visual yacht deck tilt.

### 4.2 Device-Aware Prompts & Dynamic Touch Controls
- Extend `label()` in `hud.ts` with `jump`, `special`, `back`, `ram`, `brake`; map ALL finisher steps (`J`/`K`/`L`/`E`) and K.O. hints dynamically from `def.finisher`; render Controls panel per active input device.
- `host.ts` publishes `TouchUiState` (`{ scene, paused, panel, launcherUnlocked, launcherReady }`) to `PlayClient.tsx`:
  - `room`: PUNCH, SWING, TOWEL, DODGE (+ LAUNCH when unlocked)
  - `boss`: PUNCH, SWING, TOWEL, DODGE, **JUMP** (+ LAUNCH when unlocked)
  - `chase`: **RAM**, **BRAKE**
  - Menus / `levelSelect` / `map` / `labyrinth` / `ending`: stick + **OK** (+ **BACK** where applicable)
  - Show touch pad on first touch `pointerdown` as well as `(pointer: coarse)`; add `aria-label` on all touch buttons.
- Level Select marks locked stages with a padlock icon + explicit `"LOCKED"` label (never color alone). Pause menu omits "RESTART CHECKPOINT" in `labyrinth`.

### 4.3 60 FPS Canvas & Bounded Memory (`web/game/render/`)
- **Bounded offscreen backdrop cache (`backdrops.ts`):** At most **2 active offscreen canvases** (`key = "${stageId}:${mode}"`, 1× logical `1920×H`, never DPR-multiplied), evicting old entries (`c.width = c.height = 0`) on stage change and `host.dispose()`. Graceful direct-draw fallback when `makeOffscreen` returns `null` (Node/`@napi-rs/canvas`).
- **Pre-baked low-res lighting:** Static vignettes and chandelier glows baked once per stage at `480×270` (`1/4` res). Level 7 Ivy's wharf uses **one reusable `480×270` lightmap canvas** (`destination-out` spotlight cones), blitted once before enemy eye-glints & telegraphs.
- **Fix Phase 1 render issues:** Key `introRoom` by `stageId` and clear when leaving `"intro"`; skip `drawRoomAtStart()` in `drawIntro` while `fp >= 1`; pre-tint gold projectiles onto a small transparent offscreen canvas (fixing `{ alpha: false }` `source-atop` box tint bug); clear `hud.ts` `tints` cache on `dispose()`; cap `fx.parts.length <= 160`.
- **New render modules:** `backdrops.ts` (all 8 room & boss stages), `enemies.ts` (7 canonical ensemble rigs), `fatalities.ts` (all 8 bespoke 3-panel comic fatalities), `chaseView.ts`, `labyrinthView.ts`, `mapView.ts`, and per-stage WebAudio jazz/noir progressions in `audio.ts`.

---

## 5. Verification & Test Suite (`cd web && bun run check`)

1. **Room layout & soft-lock tests (ALL 8 rooms):** BFS at `Math.max(PLAYER_ROOM.radius, maxEnemyRadius)` verifying `start → bossTrigger`, `start → every spawn`, `start → every pickup`; zero spawns/pickups inside permanent hazards; every wave `triggerY` crossed; direct unit test for hardened multi-radius component-safe enemy soft-lock guard (incl. Level 3 fire escape).
2. **Boss fairness & art-invariant tests (ALL 8 bosses):** `enragedTelegraph >= 30f`, `fanGap >= JUMP_AIRTIME`, every `PatternId` in `sequence`/`forms` has a params block, live `stepBoss` 0-damage avoidance tests for `charge` (jump), `swoop`/`hook` (crouch), `rain`/`wave` (dodge/catch), Kewpie 2-form HP clamp + transition + Form 2, boss-mode towel honesty (incl. `grace` & `inside` reset), kill-time `50–90 s` with good catches only, all 8 finishers via `stepMatcher`, text-cutout no-flip denylist.
3. **Mode, Accessibility, Save & AssetLoader unit tests:**
   - Chase (curb bounds, 45f telegraph + guaranteed open lane, ram i-frames vs 120f cooldown, pickups, checkpoint restore, scripted crash invuln).
   - Labyrinth (4-room chain, 0.72× walk, zero enemies, ending → title).
   - Ball Launcher (unlock at Tippi, no chip-hit charge exploit, 3 shots, room pierce + boss 24 dmg, checkpoint snapshot).
   - Save `v1` migration (exact Phase 1 payload upgrade, forward-compat unknown keys, corrupt fallback, `getItem`/`setItem` throws).
   - `reducedFlashing` <=3 Hz / 0 Hz luminance test.
   - `AssetLoader` injected-mock tests (dedup, partial fail non-deadlock, 10 s timeout + zero dangling timers, Stage A → B race, `dispose()`).
   - Manifest test (every `ALL_ASSET_IDS` file exists non-empty in `web/public/game/canon/`, `keyart-wallsrc.jpg` deleted) + headless `assets = {}` smoke-render across every scene via `@napi-rs/canvas`.
4. **Full-campaign seeded bot + multi-mode replay:** Bot invalidates `grid`/`path`/`seqStep` on stage/scene change, completes all 10 stages (`bertie` → `labyrinth` → `ending`) cleanly (`{ timeout: 30_000 }`), plus per-stage multi-seed stress tests and multi-mode deterministic state-hash replay (Room, Boss, Chase, Labyrinth).
5. **Visual inspection & deploy:** Inspect regenerated cutouts (`prep-bosses.ts`, `cut-plates.ts`, `build-wall.ts`) + extended `render-frames.ts` screenshots (synced with `clearFx(fx)`) from every stage via `read_file`; run `cd web && bun run check`; run Final Diff Review (STANDARD: 3 Opus + 3 Neon); run `gitleaks git --staged --redact`; push to `main` as `"Michael C. Hurley"`; deploy via `cd web && vercel deploy --prod --yes --scope hustle-launch`; curl-verify HTTP 200 + `Content-Type: image/*` on `/play` and every asset in `ALL_ASSET_IDS`.
