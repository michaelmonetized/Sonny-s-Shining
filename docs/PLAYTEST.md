# Sonny's Shining — Human Playtest & Feel Tuning Checklist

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
