# Phase 1 Plan — Vertical Slice on the Canonical Art (2026-12-11 restart) — v2

Status: revised after plan-review round 1 (both reviewers DISAGREE → all points addressed below).
Sources: `art/reference/ART-DIRECTION.md` + all 14 plates, GDD.md (Bertie, Level 1, §4.1–4.7), PLAN.md,
README.md, `web/` (Next.js 16 site), deprecated branch `origin/agent/launch-web-game`.

## 0. Repo reality
- `main` has **no game code**; the Neon-era `game/` never landed. The only shipped game is the Aug-16
  branch build on Vercel production (side-scrolling belt brawler + Neon JPGs) — deprecated, not merged,
  left on origin for comparison. Fresh game module under `web/game/`.
- Vercel project `hustle-launch/sonnys-shining`: Root Directory `.`, so canonical deploy = `vercel` CLI
  from `web/` (now linked). Git-triggered builds from repo root get cancelled (no app at root) — no race.

## 1. Delivery order and budget (playability #1)
Phase 1 cap ≈ 220 own tool calls (thread budget 600 covers later handoff work only; Phases 2–4 run in
new threads). Order:
1. **Stub deploy first**: `/play` canvas + "click to start" + loading screen → `vercel` preview → `--prod`.
   Proves build/URL on day 1. Then redeploy at milestones: room playable → boss → finisher/results.
2. Art pipeline v2 (cutout fixes, Bertie-free wall, lettering) — contact sheets on black and red.
3. Core sim + tests → room mode → boss mode → cutscenes/menus/save/SFX.
4. Lint/typecheck/test/build every milestone. Final diff review → fixes → prod.
Deferred to Phase 2+: other bosses' fights (their poses are already pre-cut, zero extra tuning), mouse /
right-stick aim, enemy pathfinding (direct steering + simple avoidance; BFS only in the layout test),
2 s camera pan (simple wipe instead), multi-angle fatality camera.
Build fixes already done: Stripe client constructed inside `POST` (local build w/o key), `@types/bun`
added, scripts `test`/`typecheck`/`art:cut`/`check`. Cutout PNGs are committed; Vercel never runs sharp.

## 2. Art

### 2.1 Contracts (art #3, #5, #6)
- **Logical resolution 1920×1080**, letterboxed, backing store = CSS px × min(DPR,2); sprite cache rendered
  at device scale. No runtime upscaling of cutouts — each cutout is generated at its exact display height
  (variants per mode if needed).
- **Scale**: back wall ≈1:1 full-res plate (1806 → 1920). Floor tile 100 world px wide. Sonny 210 px tall in
  room mode, bar stool ≈110, Bertie 480–520 in boss mode.
- **Line weight**: one ink color `#0d0a07` (sampled plate range #060501–#14100c). Code art: outer contour 4 px
  drawn as a thicker stroke behind the fill with round joins; interior lines 2 px as tapered filled shapes
  (no uniform "Flash vector" stroke).
- **Palette** (`render/palette.ts`, sampled from `sonny-color-turnaround`, which beats the prose): Sonny skin
  `#d18c41`, muzzle/shirt cream `#f2e3c6`, collar/piping burgundy, ears solid brown `#7a4813` with darker
  blotches (NOT black-tipped), suspenders charcoal `#31322d`, slacks greenish charcoal `#40413c`, shoes oxblood
  `#3d181f` + cream, towel dusty rose `#a35c58` + separate thin caramel tail, white 4-finger gloves.
  Waitress: black cat, black dress, white apron/cap/gloves, **black stockings**.
- **Anti-clash rules**: one ink; cutout fills palette-snapped (only within a small RGB distance, removes JPEG
  noise/grain); one contact shadow for everything (flat ink ellipse, 22% alpha, no blur); never show a cutout
  and a code rig of the same character in one scene (no Sonny cutout in-fight; Sonny cutouts only on title/
  results/cards); never mirror text (pocket script redrawn unflipped; text-bearing cutouts never flipped);
  code art carries plate interior detail (brow lines, muzzle freckles, "Sonny" pocket script, cuff rolls,
  laces, # stitches on towel; waitress pie-cut eyes, apron ruffle, cap).

### 2.2 Cutout pipeline v2 (art #1, #10, #11, #12)
`web/scripts/cut-plates.ts` + `art/pipeline/cutouts.json`:
- per-cutout `holes: [[x,y]]` seed points (flood inside sealed ink → transparent): Sonny-rear akimbo
  triangles, Sonny-bowl suspender loop, waitress gaps, etc.; `erase` polygons for attached debris (motion
  arc by Bertie's apron string, floor-plank line under Sonny-bowl's shoe, Harry/Ivy floor strokes kept only
  if intended).
- `openEdges` option for partial crops (Bertie ears+brow for the trash-can fatality).
- `mode: "ink"` lettering extraction (alpha from darkness): "BERTIE'S BUSTLING BUBBLES" (key art),
  "BERTIE", "SONNY", "LUCY" name lettering. Fonts only for dynamic HUD text and the "SONNY'S SHINING"
  logo (no plate has that word-mark; closest hand-lettered caps face, ink-outlined) — flagged as the one
  intentional exception.
- palette-snap pass; contact sheets rendered over black and red tiles; self-check (corners clear, coverage).
- `ens-waitresses` is a card only (figures overlap). Bertie animates with whole-figure transforms only
  (squash/stretch, lean, beat-bob, hit flash, shake); props are separate cutouts.

### 2.3 Bertie's back wall (art #2)
Polygon-masked from the key art at ≈1:1, two layers:
- **Wall layer**: top at the crown molding (perspective tin ceiling dropped → flat code cornice band), sides at
  the side-wall junctions (no sliced patrons / booth tables / perspective checker corners), bottom = bar base.
  Bertie and the 3 frozen bottles removed: mirror rectangle repainted flat in code, bottle row refilled with
  bottles cut from the side shelves. Clock hands painted out and redrawn in code: 11:47, advancing.
- **Bar-front layer**: the bar counter, so a live, scale-matched Bertie cutout sits between the layers in the
  room (lobbing bottles over the bar). Boss backdrop uses the same Bertie-free wall → never two Berties.

### 2.4 Code-drawn figures (art #4, #8, #12)
- **Sonny rig traced, not freehand**: paths authored over the animation-sheet frames at 1:1 with an onion-skin
  check (`/play?debug=sprites` and an offline `bun scripts/sprite-sheet.ts` render via `@napi-rs/canvas` that
  composites the rig at 50% over the plate frame → contact sheet the lead inspects before building scenes;
  reviewers see it in the final review). Poses: front idle (body square to camera, head turned, snout in
  profile — as on the sheet; legs/shoes from the 7th top-row figure, not the smeared ones), back walk 4f,
  side run 3f, bowling 5f (heavy attack / throw), plus catch/hurt/dodge as pose variants of the same skeleton.
  Fallback if the trace fails the overlay check: colorize sheet frames with ink-bounded seeded fills and a
  split path for the muzzle/head boundary.
- **Waitress rig** from the ensemble sheet + the key art's front-walking waitress (black stockings).
- **Crowd**: inked, colored dancing couples (navy gown + black suit, per key art) — not silhouettes;
  seated patron busts (4 species/color variants sampled from the key art) behind tablecloths at ≥60% of tables.
- Tables (cream cloth, amber lamp), burgundy booths, stools, puddles, glass, food pickups.

### 2.5 Floor and lighting (art #7)
Cream tiles = key-art cream, black tiles = warm black, thin ink grid, whole-pixel tiles. Multiply amber light
pools under chandeliers/lamps + soft vignette. Paper wear only at screen edges, ≤5% opacity, static. No
animated grain/flicker.

## 3. Camera (art #9)
- `logic/projection.ts` (renamed from iso): straight-on orthographic oblique —
  `screen = (x − camX, WALL_BASE + y·FLOOR_SY − z − camY)`, **FLOOR_SY = 0.55** (low eye level matching the
  key-art bar). Tests: no x-skew; depth order by y.
- Facing rule (tested): 8-dir input → side only when |vx| > 2.4·|vy|; otherwise front (toward camera / idle
  default) or back (toward wall).
- Debug camera preset framing the key art (bar centered top, booths left, stage right); screenshot beside the
  plate in the contact sheet.
- Boss mode: true side view, backdrop = Bertie-free wall, floor = perspective checkerboard strip.

## 4. Architecture (playability #5, #6, #10)
```
game/core/   rng.ts (seeded) math.ts input.ts (InputFrame, edge latching) loop.ts (fixed 60 Hz,
             accumulator max 5 steps/rAF, pause on hidden) events.ts (sim → event list)
game/data/   difficulty.ts levels/bertie.ts (LevelDef) enemies.ts (EnemyDef) bosses/bertie.ts (BossDef)
game/logic/  health.ts towel.ts score.ts projection.ts facing.ts room.ts (generic room mode over LevelDef)
             boss.ts (generic side-view mode over BossDef) fatality.ts save.ts game.ts (scene FSM)
             bot.ts (seeded autoplayer)
game/render/ palette.ts ink.ts spriteCache.ts sonny.ts waitress.ts crowd.ts props.ts room.ts bossStage.ts
             hud.ts screens.ts fx.ts
game/engine/ assets.ts (img.decode gate) audio.ts (subscribes to events) devices.ts (kbd/gamepad/touch)
app/play/    page.tsx (server) → PlayClient.tsx ("use client", dynamic import of engine on mount)
```
- Generic data: `LevelDef` (layout grid, props, hazards, waves, pickups, backdrop, palette, bossId),
  `EnemyDef` (waitress = broom melee + tray throw), `BossDef` (patterns: telegraph frames, spawns, beat,
  enrage overrides, finisherId). `Mode` interface `init/step(input)/render/events`: room, bossSide, cutscene,
  menu now; chase/labyrinth/map later.
- Determinism enforced: integer frame counters, seeded RNG; ESLint `no-restricted-globals/properties` in
  `game/core`, `game/data`, `game/logic` banning `Math.random`, `Date`, `performance`, `window`, `document`.
  Sim emits events; audio/FX/shake subscribe. Replay test: seed + recorded `InputFrame[]` twice → same hash.
- Next/Canvas: no `window` at module scope in `game/`; ResizeObserver; `100dvh`; listeners on window,
  preventDefault arrows/space/right-click; clear keys on blur/visibilitychange; click/tap-to-start gate
  resumes AudioContext and focuses; gamepad polled per frame; touch: `touch-action:none`, pointer capture,
  landscape prompt, fullscreen button; canvas fonts via `next/font` `style.fontFamily` + `document.fonts.load`.

## 5. Game design (playability #7, #8, #9, #11)
Flow: Title (Play/Continue/Controls/Settings) → skippable ≤5 s intro (bubbles + confetti, clock 11:47, pull
back) → Room → Boss card ("BERTIE" plate lettering + cutout) → Boss → FINISH HIM → Fatality (trash-can
accordion, plate-cropped ears poking out, comic-panel freeze) or lesser finisher → Results → "Phase 2:
Charlie's Cracking Cantina" card. Pause (with controls overlay), restart from checkpoint.

- **Health**: integer HP, 6 units/segment, 3 segments (18). Minor hit 2, major 6, hot dog +3, pie +6.
  Lives 3; **unlimited continues** from checkpoint (room start / boss door). i-frame flicker after damage.
- **Towel**: press opens the catch window; quality = frames from press until a catchable projectile enters
  the catch radius: perfect ≤6 f (100 ms), good ≤15 f (250 ms), small early-press grace; holding past the good
  window → "raised/late" state + 20 f cooldown (no hold-forever). After a catch, holding keeps the item,
  releasing throws it along facing. Perfect catch = 8 f hitstop/slow-mo + bonus damage. Constants in
  `difficulty.ts`.
- **Feel**: hitstop + knockback on every hit; tutorial beat — first tray throw is slow with "HOLD L / Q TO
  CATCH" prompt.
- **Room**: entry at front, bar at back; maze tables; waitress waves (3); hazards: spilled drinks (slippery),
  broken glass (damage), dancing couples (moving obstacles); Bertie lobs bottles over the bar when Sonny is
  in the back third. Clear waves + reach bar → boss.
- **Boss (Bertie on the floor line; he vaults the bar at the card)**: patterns each with 0.5–1 s telegraph +
  SFX cue: juggle volley (3 arcing bottles), shaker floor-slide (jump; clearance ≥ hurtbox), glass fan (one gold
  catchable), arms-crossed taunt (melee vulnerability window). Enrage <50%: faster beat, 5-bottle volley.
  Returned projectiles are the main damage source; melee works mainly during taunt. **Block = hold Down**
  (crouch block, frontal hits ×1/3) to honor GDD's dedicated block. Target kill time 60–90 s.
  Fatality input shown on screen with a generous window (→ → J within 3 s).
- **Save**: localStorage `sonnys-shining/save/v1` (best score, progress, settings: volume, shake, reduced
  flashing), corrupt-data fallback. SFX: WebAudio synth on sim events + mute.
- Debug: `?debug=hitboxes`, `?debug=sprites`, `?autoplay` (seeded bot in the real renderer). A human
  playtest on the preview URL is requested in the handoff (no human available inside this loop).

## 6. Tests (playability #12) — `bun test game`
Priority: seeded bot playthrough room → boss → finisher within N frames with no stuck states; replay hash;
boss fairness invariants (each pattern avoidable by jump/dodge/block, killable with good catches only);
towel frame windows + late/cooldown; input edge latching across multi-step ticks; save corrupt fallback;
scene FSM incl. pause, game over → continue; health units; facing rule; projection no-skew; layout BFS.
No TDD for render code. Plus `tsc --noEmit`, `eslint`, `next build`.

## 7. Out of scope for Phase 1
Levels 2–8, other boss fights, chase, labyrinth, full music, cloud save, localization, remap UI.
