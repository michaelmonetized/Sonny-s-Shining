# Sonny's Shining — Human Playtest & Feel Tuning Checklist

## 2026-12-16: Real-Time 3D Gory Cinematic Fatalities & Mobile Fatality Input Rework

### How to Trigger the Fatality on iPhone Now
1. Beat any boss to enter the **`FINISH HIM!`** window (now a generous **5.5 s**, or **6.0 s** on Kewpie, plus **+0.6 s grace** added each time you land a step). The old `KNOCKOUT!` card no longer covers the prompt, and directional arrows automatically flip if the boss is standing to Sonny's left.
2. On touchscreen, the virtual thumbstick automatically swaps into a dedicated **4-button Fatality Pad** (`◄` / `►` on the left, `PUNCH` / `SWING` on the right):
   - Follow the highlighted gold/crimson **`TAP`** / **`FINISH!`** button — each landed step turns emerald green (`✓`) with a chime.
   - Rapid double-taps (`→ →`) and thumb rolls (`►` + `PUNCH`) register cleanly without dropped edges, while wrong taps never reset your progress.
3. On keyboard / gamepad, enter the shown arrows + `J` / `K` (or D-pad + `X` / `Y`) as usual.

### How to Preview Any Boss's 3D Fatality Directly (`?fatality=1`)
- Open **`https://sonnys-shining.vercel.app/play?fatality=1`** (defaults to Bertie) or jump straight to any of the 8 bosses with **`&boss=<id>`**:
  - `bertie`, `charlie`, `desi`, `tippi`, `bessie`, `harry`, `ivy`, `kewpie`
  - Example: **`https://sonnys-shining.vercel.app/play?fatality=1&boss=kewpie`**
- At the end of the preview, tap/click **`REPLAY`** (or press `R` / `Enter`) to rewatch, or **`NEXT BOSS ▸`** (`→` / `N`) to cycle through all 8 bosses without touching your campaign save progress.
- **What's new in the payoff:** Replaced the old 3-panel comic strip with a real-time **Three.js WebGL 3D noir-gore cinematic** (6-shot camera choreography: Dutch push-in, telephoto Sonny snarl + weapon close-up, 180° boss terror dolly-zoom, hitstop + 0.16× slow-mo arterial eruption with exposed cracked ribs, 3 rapid carnage cuts, expanding glossy blood pool, dripping lens blood splatters, 2.39:1 letterbox, synchronized gore DSP audio, and embossed `FATALITY` stamp; respects `reducedFlashing` at 0 Hz and falls back cleanly to a matching 2D cinematic if WebGL is unavailable).

### How to Skip After First Viewing
- The **first time** you watch a boss's fatality, it plays out in full and saves that boss locally (`seenFatalities`).
- On **every repeat viewing** of that boss (in campaign play or via `REPLAY` in `?fatality=1`), a gold-bordered **`SKIP ▸▸`** button appears in the bottom-right corner after ~0.4 s — tap/click it, or press **`Enter`** / **`Space`** / Gamepad **`A`** to jump straight to the results (or preview end bar).

---

## 2026-12-14 (Pass 2): Rebuilt Sonny Run/Front-Walk/Dash Art, Transitions, Touch Hysteresis & Stale-Tab Auto-Update

### How to Force a Fresh Load on Your iPhone (One-Time Setup)
Because Safari keeps an already-open SPA tab (or Home-Screen web app) running its old JS bundle until reloaded—and older tabs didn't have the new version detector yet—do this once:
1. **Close** the existing `sonnys-shining.vercel.app` Safari tab completely (swipe it away in the tab switcher; if using a Home-Screen icon, force-quit it from the iOS App Switcher).
2. Open a fresh tab to **`https://sonnys-shining.vercel.app/play`** (or jump straight into Bertie's boss fight at **`https://sonnys-shining.vercel.app/play?level=bertie&boss=1`**).
3. Check the new enlarged **top-left `BUILD` pill badge** on the Title screen (and Pause screen) — it must show the latest commit SHA matching `https://sonnys-shining.vercel.app/game/version.json`.
4. **Going forward:** Whenever a new build ships while a tab is open or restored from iOS Safari bfcache, the game automatically detects the mismatch against `/game/version.json`, shows a gold **"NEW VERSION AVAILABLE — TAP TO RELOAD"** banner on the Title and Pause screens, and safely auto-reloads on Title/Pause (never mid-fight; tapping Resume cancels the Pause countdown).

### What Changed in Sonny's Run, Walk, Idle & Dash Art
- **Side Run (`sonny_run_side` — Rooms & Bosses, Left/Right):** Replaced the mismatched narrow upright poses (`run_2`/`run_6`, 195–203 px wide) that alternated every 2 ticks against stretched strides (280–316 px, 1.62× strobing) with a cohesive forward-leaning 8-cel hand-inked stride cycle (max consecutive width jump **1.15×**, CoM shift **5.3 px**, feet locked on baseline).
- **Walking Down / Toward Camera (`sonny_walk_front`) & Front Idle (`sonny_idle_front`):** Replaced the 3/4 sideways right-facing walk frames with a **true straight-on frontal walk cycle** matching Sonny's frontal idle stance (forward `"Sonny"` pocket script, 1.06× width smoothness, 1.02× idle↔walk seam), and removed the jarring sudden crouch (`idle_front_1`) from frontal idle.
- **Side Idle Breathe & Smooth Start / Stop / Turn Transitions:** Added a subtle 2-frame side-idle breathe (`sonny_idle_side_1`) plus dedicated 4-tick hand-inked transitions for idle-to-run push-off (`sonny_run_start`), run-to-idle heel-brake settle (`sonny_run_stop`), and Left↔Right turn-around pivot (`sonny_turn_side`).
- **Dash (`sonny_dodge_side`):** Replaced the 30 Hz alternating off-model scarf / pink-ghosting smears (3.04× width jump) with a clean monotonic 18-tick on-model lunge arc (`1.26×` max width jump, zero scarf flash).
- **Touch Thumbstick & Input Anti-Flap:** Added spatial radial deadzone hysteresis on the virtual stick, eliminated analog/digital sector jumps, added parallel locomotion grace & temporal facing debounce, fixed Boss wall pushback flipping idle Sonny left, and enforced a fixed-60 Hz `>= 2`-tick minimum locomotion cel duration (`0` `<2`-tick locomotion cels and `0` idle flashes across rapid L↔R thumbstick flicks at both 60 Hz and 120 Hz).

### What to Watch For on Your iPhone (120 Hz OLED)
- **Top-left `BUILD` badge:** Clearly readable on the Start Gate, Title screen, and Pause screen without colliding with the virtual stick or utility buttons.
- **Room Down & Up (`/play?level=bertie` or `?level=ivy`):** Walking straight down toward the camera now stays straight-on frontal with zero sideways snap; stopping settles cleanly into upright frontal idle.
- **Room Left/Right & Boss Fight (`/play?level=bertie&boss=1`):** Smooth forward-leaning sprint with zero upright/stretched strobing; rapid thumbstick Left↔Right flicks pivot cleanly through `turn_side` with zero 1-tick idle or wrong-direction flashes; stopping from a left run brakes left before settling; dodging plays a smooth lunge arc with zero flying-scarf flicker.

---

## 2026-12-14: Fixed Sonny's Walking, Running, Dashing & 120 Hz Sprite Flashing

**Answering your playtest note:** Good eyes — your iPhone's 120 Hz ProMotion OLED wasn't hallucinating a missing frame; there were **8 real sprite-stack, pivot, cadence, and state-flapping bugs** baked into Sonny's locomotion animations across every direction and mode, made razor-sharp by 120 Hz zero-blur display timing.

### Root Causes Found
1. **Side Idle (`sonny_idle_side`):** Looped a crouched dash anticipation pose (`sonny_dash_0`) and an angry punch wind-up (`sonny_punch_wind`) into standing idle — flashing dash/punch poses whenever Sonny stopped or reversed direction.
2. **Side Run (`sonny_run_side` — Left/Right in Rooms & Boss Fight):** Included a broken limp-arms flat-footed squat (`sonny_run_5`) and a flat-footed crouch (`sonny_run_1`, 40 px shorter), AND its foot-based `pivotX` swung **51 px horizontally** between extended stride and passing poses (teleporting Sonny's torso/head back and forth on every step, and ~90 px on left/right turns).
3. **Walking Down/Front (`sonny_walk_front`):** `sonny_walk_front_1` was a **180° opposite-facing (left) crouched sprint pose** spliced between upright right-facing walk frames, plus an uneven repeating second half.
4. **Walking Up/Back (`sonny_walk_back` & `sonny_idle_back`):** `sonny_walk_back_3` was a 3/4 profile turnaround that snapped Sonny's head 90° right every 12 frames, and `sonny_idle_back` whipped his head 180° over his shoulder twice a second when stopping.
5. **Dashing (`sonny_dodge_side`):** `sonny_dash_1` vs `sonny_dash_2` had an **89 px head/body pivot mismatch** (oscillating Sonny back and forth every 2 frames during smears), and a front-facing frog-squat (`sonny_land`) was spliced onto the end of horizontal dashes.
6. **Boss Stride Cadence & Moonwalking:** Boss speed (`7.5 px/f × 0.18 = 1.35 ticks/f`) skipped integer ticks so every odd run frame flashed for **1 single 60 Hz frame** (16.7 ms), post-dodge decay oversped `walkT`, and moving left away from a boss kept Sonny facing right (moonwalking).
7. **Direction-Reversal & Dodge-End Flapping:** Crossing zero velocity during Left↔Right or Up↔Down reversals (and on dodge/hurt/jump-land exit) dropped `state` to `"idle"` for **1 single frame**, flashing `sonny_punch_wind` / `sonny_dash_0` mid-run; analog thumbsticks near diagonals also lacked facing hysteresis.
8. **120 Hz & Pause Screen Shake:** `drawGame()` called `Math.random()` for screen shake per `requestAnimationFrame` callback (120 Hz jitter & continuous shake on pause), invuln blink ran on raw `time` instead of `animTick`, and `landSquash` skipped tick 0.

### What Was Fixed
- Cleaned every Sonny locomotion clip (`sonny_idle_side`, `sonny_idle_back`, `sonny_walk_front`, `sonny_walk_back`, `sonny_run_side`, `sonny_dodge_side`) using only verified existing hand-inked sprites in smooth order (zero foreign/broken poses; zero new art needed).
- Re-anchored Sonny's locomotion pivots to his upper-torso centroid (`torsoSole`) and nose-locked `sonny_dash_1`/`sonny_dash_2` (`0 px` smear oscillation) while leaving combat/KO/fatality anchors untouched.
- Normalized stride cadence per mode speed (`5.4` Room/Labyrinth, `7.5` Boss) with clamped `walkT`, added move-intent + hysteresis across Room/Boss/Labyrinth and diagonal `facingFor` hysteresis, made Sonny face left cleanly when running/dashing away in Boss fights, and locked screen shake + invuln blink strictly to fixed 60 Hz `animTick` / `stepFx`.
- Added automated WebP pixel/anchor/purity/anti-flap/60 Hz-vs-120 Hz unit tests (`web/game/tests/sonnyAnim.test.ts`) and 14 real Headless Chrome CDP before/after strips (`docs/overhaul/sonny-strip-before-after-*.png`).

### How to Check It on Your iPhone (120 Hz OLED)
1. Open **`https://sonnys-shining.vercel.app/play?level=charlie`** (or `?level=bertie`), hard-refresh once so the new build loads, and check all four directions with the virtual thumbstick:
   - **Left & Right:** Smooth, level head-and-torso stride with zero flat-footed squat flashes, zero horizontal jumping, and zero angry punch/dash pose on stop or sudden Left↔Right reversal.
   - **Up (Back) & Down (Front):** Walking up stays cleanly facing away (no snout flashing right, no 180° shoulder-whip on stop); walking down stays upright in one direction (no crouched left-flip).
   - **Dodge / Dash:** Crisp anticipation → steady horizontal smear with zero left-right shudder → clean braking tuck (no front-facing frog-squat or 1-frame flash into run/idle).
2. Enter **Boss Fight** (`CONTINUE: BERTIE'S BOSS` or `/play?unlock=all`): run toward (right) and away (left) from Bertie, flick Left↔Right rapidly, stop, jump/land, and dash — Sonny turns cleanly left when running away, turns right to face Bertie on stop/block/towel/attack, and plays rock-steady drawn-on-twos cels identical at 60 Hz and 120 Hz.

---

## 2026-12-14: Fair Health & Street Fighter Versus HUD in Boss-Fight Mode

**Answering your playtest note:** You're right—Sonny previously fought every boss with his 18 HP lead-up pool (`3 pips × 6`) against 240–340 HP bosses (over 13× smaller on Bertie alone), dying in 3–5 hits while bosses took 15–21 hits to KO.

### What Changed
1. **Lead-up rooms & Bonus Chase untouched:** Sonny still uses his **3 gold martini pips (`3 × 6 = 18 HP`)**, unchanged room damage (`DMG_MINOR = 2`, `DMG_MAJOR = 6`), unchanged hotdog/pie heals (`+3` / `+6`), unchanged lives (`3`), and unchanged lead-up HUD.
2. **Boss-mode health parity (all 8 bosses + Kewpie Form 1 & Form 2):** Whenever a boss fight starts, Sonny switches to a boss-mode health pool whose max HP **equals that boss's max HP** (`240` vs Bertie up to `340` vs Kewpie).
   - **Lead-up → Boss transition:** Finishing a lead-up room alive enters the boss fight at **full boss-mode HP** (`def.hp / def.hp`); the 18-point pip scale is never carried into boss mode.
   - **Boss → Next Stage:** Beating a boss and advancing into the next stage (next room or Stage 6 Midnight Chase) cleanly restores Sonny's normal **3-pip (`18 / 18`)** lead-up health.
   - **Retries, Continues, Pause Restart & Boss Checkpoints:** Dying in a boss fight with lives remaining (`down`), continuing from Game Over (3 fresh lives), picking `RESTART CHECKPOINT` from Pause, or loading a saved `CONTINUE: <BOSS> BOSS` checkpoint all start the rematch cleanly at **full parity HP (`def.hp / def.hp`)** against a full-HP boss.
   - **Kewpie Form 1 → Form 2:** Kewpie uses one shared `340 HP` pool across both forms (clamping at `Math.ceil(340 × 0.55) = 188 / 340` for the 75-frame tuxedo-rip transform without healing). Sonny keeps his matching `340` max HP and current HP intact across the transform.
3. **Street Fighter-style Versus HUD:** In boss mode, Sonny's 3-pip bar is replaced by a mirrored **7-segment gold health bar** across the top-left opposite the boss's **7-segment crimson/enraged bar** on the top-right, with `"VS"` centered between them and **both bars draining toward the center** as hits land. Lives (`LIVES x3`), Ball Launcher (when unlocked), Score, and Combo sit cleanly in Row 2 outside `FINISH HIM!`, leaving the arena floor and mobile touch controls unobstructed (on touch devices, the top-center utility buttons shift to bottom-center during boss fights).
4. **Re-tuned Boss Damage (Boss Mode Only):** Boss attacks now scale via `bossAttackDamage(rawDmg, bossMaxHp) = Math.ceil((rawDmg × bossMaxHp) / 42)` (`7 segments × 6`), preserving the exact 1/3-segment (minor), 2/3-segment (medium), and 1-segment (major) visual grammar on Sonny's 7-segment bar while keeping Sonny's outgoing damage (returns, melee, Launcher), boss HP pools, and crouch-block (`1/3` damage) intact.

### Boss HP Pools, Damage Numbers & Seeded Bot Results (10 Seeds / Boss)

| Stage | Boss | Sonny & Boss HP | Old Dmg (Min/Med/Maj) | New Boss Dmg (Unblocked) | New Blocked (1/3) | Careful Bot Win (Before → After) | Idle Hits-to-KO (Before → After) |
|-------|------|-----------------|-----------------------|--------------------------|-------------------|----------------------------------|----------------------------------|
| 1 | **Bertie** | 240 vs 240 | 2 / 4 / 6 | **12 / 23 / 35** | 4 / 8 / 12 | 10/10 → 10/10 (100% HP) | 5.0 → **11.0** |
| 2 | **Charlie** | 250 vs 250 | 2 / 4 / 6 | **12 / 24 / 36** | 4 / 8 / 12 | 10/10 → 10/10 (100% HP) | 5.0 → **15.0** |
| 3 | **Desi** | 260 vs 260 | 2 / 4 / 6 | **13 / 25 / 38** | 4 / 8 / 13 | 10/10 → 10/10 (100% HP) | 5.0 → **16.2** |
| 4 | **Tippi** | 260 vs 260 | 2 / 4 / 6 | **13 / 25 / 38** | 4 / 8 / 13 | 10/10 → 10/10 (100% HP) | 6.0 → **15.0** |
| 5 | **Bessie** | 280 vs 280 | 2 / 4 / 6 | **14 / 27 / 40** | 5 / 9 / 13 | 10/10 → 10/10 (100% HP) | 5.0 → **11.0** |
| 7 | **Harry** | 290 vs 290 | 2 / 4 / 6 | **14 / 28 / 42** | 5 / 9 / 14 | 10/10 → 10/10 (100% HP) | 4.0 → **9.0** |
| 8 | **Ivy** | 300 vs 300 | 2 / 4 / 6 | **15 / 29 / 43** | 5 / 10 / 14 | 10/10 → 10/10 (100% HP) | 4.3 → **12.5** |
| 9 | **Kewpie** (F1 & F2) | 340 vs 340 | 2 / 4 / 6 | **17 / 33 / 49** | 6 / 11 / 16 | 10/10 → 10/10 (100% HP) | 5.0 → **11.0** |

### How to Check It (`https://sonnys-shining.vercel.app/play`)
1. Open `/play?level=bertie` — confirm Sonny still has his **3 gold pips** during the speakeasy room lead-up.
2. Reach Bertie's boss fight (or use `/play?unlock=all` → Level Select, or `CONTINUE: BERTIE'S BOSS`) — confirm the **mirrored 7-segment Street Fighter bars** across the top with `"VS"` in the center, and let a bottle or shaker hit Sonny to watch his gold bar drain **rightward toward the center** (while holding `S`/`↓` crouch-blocks for 1/3 damage).
3. Check a later boss with the Ball Launcher unlocked (e.g. Bessie `/play?level=bessie` or Kewpie `/play?level=kewpie`) to confirm `LIVES x3` + `LAUNCHER` on Row 2 left and `SCORE` on Row 2 right stay completely clear of the health bars, arena, and `FINISH HIM!`.
4. Visual before/after proof plates: `docs/overhaul/boss-health-before-after-bertie.png`, `docs/overhaul/boss-health-before-after-bessie.png`, `docs/overhaul/boss-health-before-after-kewpie.png`, and `docs/overhaul/boss-health-after-damaged-bertie.png`.

---

## 2026-12-13: why you saw no change, and what is different now

**Why `/play` looked unchanged on 2026-12-13:**  
Phases 2 (`0569cb6`) and 3a (`d619ae4`) shipped 8 levels, 8 bosses, audio, touch controls, saves, and 66 tests, **but they never replaced the character art, animation, or visual look — and they never once referenced the 22 Cuphead timing contact sheets.** Phase 3a's report claiming the artwork was rebuilt and visually verified was wrong: production was still drawing Sonny and waitresses as flat canvas-path code rigs, props as vector shapes, and bosses as 2-frame static plate cutouts tweened in code, with no real browser screenshots ever checked.

**What is different right now (Vertical Slice Overhaul):**  
All character, enemy, prop, background, and FX visuals for **Sonny**, **Level 1 (`Bertie's Bustling Bubbles`)**, **Boss Bertie**, **Shared FX**, **HUD / 1935 Title Cards**, and the **Global Celluloid Post Layer** have been rebuilt from scratch as hand-inked 1930s rubber-hose raster animation frames drawn on twos (16f run stride, 18f squash-smear-snap dash, cycling 4-shape muzzle flashes, wind-up-to-strike boss attacks, 3-layer painted gouache environments, subtle animated film grain & vignette), verified in real Headless Chrome against live production (see `docs/overhaul/`).

### 60-Second Verification Checklist (`https://sonnys-shining.vercel.app/play`)

1. **Confirm live build stamp (5s):** Open `https://sonnys-shining.vercel.app/play` and look at the **bottom-left corner of the Title screen** — verify `build <commit-sha>` matches `https://sonnys-shining.vercel.app/game/version.json` (equal to the latest `origin/main` HEAD deployed from this overhaul; live evidence in `docs/overhaul/` captured against live `d5401e4`).
2. **Instant Art & Timing Showcase (15s):** Open `https://sonnys-shining.vercel.app/play?gallery=1` (runtime-only, never touches your save). Press `← / →` across all 3 pages to see every Sonny pose/clip, Boss Bertie's animations (cutouts 100% gone), Waitresses, Patrons/Dancers/Jazz Trio, Props, Shared FX, and 1935 Title Cards over the painted Boss Arena. Press `SPACE` to pause, `.` to single-step individual 60 Hz ticks (confirming every cel holds for 2 frames), and `G` to toggle film grain.
3. **Level 1 Room Run, Dash Smear & Combat (20s):** Start **Level 1 (Bertie's Bustling Bubbles)**:
   - Look at the **3-layer painted speakeasy backdrop**: painted back bar & `"HAPPY 1935"` neon windows, live ticking clock hands on the painted wall clock, painted checkered floor, animated seated animal patrons, swaying dancing couples, jazz band, silhouetted dark foreground corners with parallax, and drifting smoke wisps.
   - Run left/right (`A/D` or arrows): Sonny plays a **16-frame hand-inked rubber-hose run stride on twos** with body bob, footstep dust puffs, and flying ears/towel — zero vector shapes.
   - Press Dodge (`Shift` / `Space` / `L`): watch the **anticipation crouch → 2 horizontal stretch-smear frames → hollow white O-ring dash dust puff → crisp snap-back**.
   - Punch (`J` light / `K` heavy bowling swing) and Towel Catch (`I` / `E`): look for hand-inked **hit starbursts**, **vibrant hot-pink perfect-parry bursts**, **multi-frame enemy death explosions**, and **cycling 4-shape muzzle flashes** when throwing back trays/bottles.
4. **Boss Bertie & 1935 Title Cards (15s):** Fight Bertie (or continue at Bertie Boss):
   - Watch the hand-lettered flickering **`"READY?"` → `"LAST CALL!"`** 1935 title cards over the painted true side-view arena.
   - Watch Bertie's animated **arms-crossed idle → deep juggle wind-up → fast stretched throw**, **low slide-throw with floor dust**, **flushed crimson `"BERTIE'S STEAMED!"` recoil with pressurized steam clouds**, **dazed KO wobble**, **`"KNOCKOUT!"` title card**, and the hand-inked **upside-down trash-can fatality**.
5. **Post Layer & Accessibility Toggle (5s):** Open **Settings** (`Esc` → Settings) and verify the subtle **film grain + vignette + gentle edge flicker** toggles cleanly via **`FILM GRAIN`**, and **`REDUCED FLASHING`** freezes all grain/flicker/card jitter to strictly 0 Hz static.

### Still NOT Redrawn (Explicit Scope Boundary — copied from `docs/OVERHAUL_STATUS.md`)

Sonny, Shared FX, HUD Plaque/HP Pips, 1935 Title Cards, and the Film Grain Post Layer already appear everywhere, **but the following stage-specific art is NOT DONE yet** and rolls out in the next thread:
- **Levels 2–5** (Charlie's Alley, Desi's Penthouse, Tippi's Cabaret, Bessie's Ballroom): room backdrops, props, level-specific enemies, Bosses 2–5 (still static turnaround cutouts), and Fatalities 2–5.
- **Stage 6 (The Midnight Chase):** overhead road/cars/Tow Truck sprites.
- **Levels 7–9** (Harry's Chop-Shop, Ivy's Wharf, Kewpie's Yacht & Engine Room): room backdrops, props, level-specific enemies, Bosses 7–9 (still static cutouts), and Fatalities 7–9.
- **Stage 10 (Below-Deck Labyrinth & Dawn Ending):** labyrinth room backdrops/props, Lucy sprites, Dawn deck painting (Sonny & mirror reflection already use new sprites).
- **Title Hero / Intro Cutscene / World Map / Level Select Portraits:** still pre-overhaul art.

---

This checklist captures every difficulty, game-feel, audio-mix, and real-device ergonomics item that requires **Michael's hands-on playtest** before the Christmas Release Candidate (`Phase 3 Part 2`). No balance constants were guessed or altered in Phase 3 Part 1; all current numbers are listed below with exact source locations so any tweak you request can be applied surgically.

---

## Quick QA URLs (Production & Local)

Base URL: `https://sonnys-shining.vercel.app/play` (or `http://localhost:3000/play` via `cd web && bun run dev`).

- **Fresh campaign from start:** `/play`
- **All stages unlocked in Level Select (never pollutes saved progress):** `/play?unlock=all`
- **Jump straight to any stage (runtime-only, never saves):**
  - Bertie (Lvl 1): `/play?level=bertie`
  - Charlie (Lvl 2): `/play?level=charlie`
  - Desi (Lvl 3): `/play?level=desi`
  - Tippi (Lvl 4 — unlocks Ball Launcher): `/play?level=tippi`
  - Bessie (Lvl 5 — Ballroom gel lights): `/play?level=bessie`
  - The Midnight Chase (Stage 6): `/play?level=chase`
  - Harry (Lvl 7 — Chop-Shop & winch hook): `/play?level=harry`
  - Ivy (Lvl 8 — Dark Harbor Wharf): `/play?level=ivy`
  - Kewpie (Lvl 9 — Yacht + 2-Form Final Boss): `/play?level=kewpie`
  - Below-Deck Labyrinth + Dawn Ending (Stage 10): `/play?level=labyrinth`
- **Deterministic seed / hitbox debug:** append `&seed=1935` or `&debug=hitboxes`

---

## 1. Core Combat & Towel Catch Feel (`web/game/data/difficulty.ts`)

Current values:
- `TOWEL.perfect = 6` frames (100 ms), `TOWEL.good = 15` frames (250 ms), `TOWEL.grace = 3` frames (50 ms), `TOWEL.lateCooldown = 20` frames (333 ms), `TOWEL.radius = 78` px, `TOWEL.hitstopPerfect = 8` frames, `TOWEL.throwSpeed = 15` px/f
- `PLAYER_ROOM.speed = 5.4`, `lightDamage = 4` (16f), `heavyDamage = 9` (32f), `dodgeFrames = 18` (i-frames `2..16`), `dodgeCooldown = 28`
- `PLAYER_BOSS.speed = 7.5`, `jumpV = 21`, `gravity = 1.1` (apex ~200 px, airtime 39f), `blockFactor = 1/3`

Playtest questions:
- [ ] **Towel PERFECT window (6f / 100 ms):** Does catching a tray/bottle right before arrival feel crisp and fair, or too tight/too forgiving?
- [ ] **Towel GOOD window (15f / 250 ms) & late penalty (20f):** Does accidentally holding too early punish fairly without feeling sluggish?
- [ ] **Perfect-catch hitstop (8f):** Does the slow-mo freeze + golden ring + vibraphone chime feel punchy or overly long?
- [ ] **Melee combo rhythm (Punch 16f vs Bowling Swing 32f):** Does the heavy swing reward spacing enough vs spamming light punch?
- [ ] **Dodge i-frames (frames 2–16, 28f cooldown):** Does dodging through crowds and hazards feel snappy?

---

## 2. Ball Launcher Pacing (`web/game/data/difficulty.ts`, `web/game/logic/launcher.ts`)

Current values (unlocks after beating Level 4 Tippi):
- `LAUNCHER.maxCharge = 100`, `shotsPerCharge = 3`
- Charge gains: `chargeRoomHit = 10`, `chargeBossTauntHit = 12`, `chargeGoodCatch = 25`, `chargePerfectCatch = 40` (0 on boss chip hits & bowling balls)
- Damage: `roomDamage = 18` (piercing), `bossDamage = 24`, `speed = 19`, `cooldown = 22`

Playtest questions:
- [ ] **Charge cadence in rooms (Levels 5–8):** Do you earn a Launcher charge roughly 1–2 times per room, or too slowly/quickly?
- [ ] **Boss impact (24 dmg × 3 shots = 72 dmg per full charge):** Does firing the Launcher in Bessie/Harry/Ivy/Kewpie feel rewarding without trivializing the boss?
- [ ] **Ready cue clarity:** Is the `"LAUNCHER READY!"` banner + HUD highlight + audio flourish unmistakable mid-fight?

---

## 3. Bonus Chase Handling & Pacing (`web/game/data/difficulty.ts`, `web/game/logic/chase.ts`)

Current values:
- 4 lanes (`spacing = 280` px), `steerSpeed = 15` px/f, `telegraphFrames = 45` (750 ms headlight beams)
- `baseSpeed = 9` → `maxSpeed = 13.5`, `nitroBonus = +3`, `brakeFactor = 0.65×`
- `ramFrames = 18`, `ramCooldown = 120` (2 s)
- `totalDist = 17400` (~24–28 seconds clean run), checkpoints at `0% / 34% / 68%`, scripted Tow Truck T-bone `110` frames

Playtest questions:
- [ ] **Steering & lane-snap assist:** Does weaving between 2-car waves feel responsive without over-snapping or feeling twitchy?
- [ ] **Headlight telegraph duration (45f):** Enough warning to cross 2 lanes cleanly?
- [ ] **Ram vs Brake utility:** Do you feel reason to use both Ram and Brake, and is the 2 s Ram cooldown right?
- [ ] **Total chase length (~25 s) & Tow Truck T-bone payoff:** Good pacing, or should it run slightly shorter/longer?

---

## 4. Boss Difficulty Curve & Telegraphs (`web/game/data/bosses/*.ts`)

| Stage | Boss | HP | Enrage | Focus Checkpoints for Playtest |
|-------|------|----|--------|--------------------------------|
| 1 | **Bertie** | 240 | 50% | [ ] Good onboarding boss? Bottle juggle, low shaker slide, and 3-shot fan readable? |
| 2 | **Charlie** | 250 | 50% | [ ] **`charge` lunge (44f tel, 92 px high, speed 18):** Feels fair to jump over on sight? Foam wave clear? |
| 3 | **Desi** | 260 | 50% | [ ] Aerial `swoop` (crouchable) + roof `rain` safe gap comfortable? |
| 4 | **Tippi** | 260 | 50% | [ ] Stiletto `fan` + wing `swoop` rhythm fun? Launcher unlock celebration feels earned? |
| 5 | **Bessie** | 280 | 50% | [ ] Ballroom gel lights comfortable visually (both `REDUCED FLASHING` OFF & ON)? Vinyl `wave` + bass `slide` clear? |
| 7 | **Harry** | 300 | 50% | [ ] **Ceiling `hook` pendulum (minY 152, crouchable) + trailing wrench:** Clear when to duck vs catch? Hangar oil/wire hazards fair? |
| 8 | **Ivy** | 310 | 50% | [ ] **Dark Harbor Wharf lightmap (52% ambient) + lamp `rain`:** Can you always read enemies, eye glints, and telegraphs without squinting? |
| 9 | **Kewpie** | 340 | 55% (Form 2) | [ ] **Yacht sway + 2-Form tuxedo-rip transform (75f invuln):** Does Form 2 feel like a climactic finale without being a wall? |
| 10 | **Labyrinth & Dawn** | — | — | [ ] Does the `0.72×` walk pace through all 4 below-deck rooms + Mirror reflection + Dawn Ending land emotionally? |

- [ ] **Finisher window (`210f` = 3.5 s on all bosses):** Enough time to read and enter the 3-step comic fatality input?

---

## 5. 1930s Period Audio Mix & Playback (`web/game/engine/audio.ts`, `web/scripts/build-audio.ts`)

Test on laptop speakers, headphones, and a phone:
- [ ] **Music vs SFX balance:** Is the big-band/jazz music bed sitting cleanly underneath punches, towel snaps, glass shatters, and telegraphs without masking attack cues?
- [ ] **Loop seamlessness:** Listen across 2+ loops on Title, Bertie, Chase, Ivy, and Kewpie — any audible click or gap on Safari, Chrome, or Firefox?
- [ ] **Boss Stingers (`bossCard`):** Do the 8 distinct stingers punch cleanly and stop immediately if you skip the Boss Card early?
- [ ] **Lucy Giggles (World Map):** Do the 4 giggle variations read as playful/flirty 1930s fox laughter at the right volume?
- [ ] **Volume / Mute / Background Tab:** Verify `SETTINGS → VOLUME / SOUND` adjusts smoothly, switching browser tabs silences looping music immediately on every screen (including Title/Map/Ending), and returning resumes cleanly.

---

## 6. Mobile Touch Controls (Real iPhone Safari & Android Chrome)

Test in landscape (and briefly in portrait) on physical phones/tablets:
- [ ] **Thumb reach & Safe Areas:** Are the virtual stick and right-side buttons clear of the iPhone home indicator, Dynamic Island / notch, and top-center `❚❚ / PAD / ⛶` utility bar?
- [ ] **Stick + Action multi-touch:** Hold `TOWEL` (or Chase `BRAKE`), steer with the stick, then lift your left thumb — verify `TOWEL` / `BRAKE` stays held until you lift your right thumb!
- [ ] **Virtual stick menu tapping:** On Title / Level Select / Pause, tap the `▲` / `▼` chevrons on the stick — verify menu selection moves cleanly.
- [ ] **Pad Preset toggle (`PAD` / `PAD S` / `PAD+`):** Check whether Compact or High-Vis feels best on your screen size and whether idle opacity (`0.78`) stays unobtrusive over gameplay.
- [ ] **Boss controls (6-button layout with Launcher unlocked):** Can you comfortably hit `JUMP`, `TOWEL`, `DODGE`, and `LAUNCH` without mis-taps?
- [ ] **No Safari glitches:** Zero grey tap highlight flashes, zero long-press context menu when holding `TOWEL` or `BRAKE`, zero accidental page rubber-band scroll, and audio unlocks reliably on first tap.

---

## 7. Playtest Notes & Requested Tweaks (Fill In For Phase 3 Part 2 / Christmas RC)

| Area | Current Feel (Good / Too Easy / Too Hard / Needs Tweak) | Specific Change Requested |
|------|---------------------------------------------------------|---------------------------|
| Towel catch windows | | |
| Ball Launcher charge & dmg | | |
| Midnight Chase | | |
| Bosses 1–4 (Bertie–Tippi) | | |
| Bosses 5–8 (Bessie–Kewpie) | | |
| Labyrinth & Dawn Ending | | |
| 1930s Audio mix / loops / giggles | | |
| Polish / Boss Cards / Fatalities | | |
| Mobile Touch (iOS / Android) | | |
