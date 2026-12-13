# Art & Animation Overhaul Status (Vertical Slice → Levels 2–5 Rollout → Full Campaign)

**Last updated:** 2026-12-13  
**Current Milestone:** **Levels 1–5 & Bosses 1–5 COMPLETE** (Sonny + Levels 1–5 Rooms, Bosses 1–5, Fatalities #1–#5, Shared FX/HUD/Title Cards/Post Layer + LRU Stage Eviction in `overhaulAssets.ts` + 5-Page `/play?gallery=1` + Live `version.json` stamp).

Everything still rendered with legacy canvas shapes or Phase 2/3a static cutouts is explicitly marked **NOT DONE** below. Nothing is silently left behind.

---

## 1. Completed Across Levels 1–5 (DONE — Hand-Inked Raster, Drawn on Twos)

| Area | Status | What Shipped |
|---|---|---|
| **Animation, Atlas & LRU Engine** | **DONE** | Deterministic 60 Hz cel engine (`web/game/render/anim.ts`), content-hashed 36-WebP manifest (`atlasData.ts`), sole-line pivot compositor with `allowMirror` text-protection & `640×640` hit-flash scratch (`atlas.ts`), shared `overhaulShared.ts` (0 Hz `reducedFlashing` ambient/catchable modulation, `fx-shared` pickups/hazards, unified `drawStageProjectile`), and race-safe **LRU Stage Eviction** in `overhaulAssets.ts` (`maxLoadedStages = 2`, `pinStage` / `pinStages`, shared-key retention for `patron-actors`, per-stage epoch isolation, bitmap release on eviction/dispose). Worst-case 2-stage LRU pair (`bertie+bessie`) is **91.3 MB / 128 MB RGBA**; every active stage total payload is **2.66–2.95 MB / 6 MB**. |
| **Sonny (All Room, Boss & Labyrinth Views)** | **DONE** | Hand-inked raster frames across `sonny-a` & `sonny-b`: front idle (4f breathe/blink, `allowMirror: false`), front walk (4f), rear walk (4f from `sonny-animation-sheet.jpeg`), side run (8-pose 16f stride on twos), 18f dodge/dash with hollow dust ring, light punch, 32f heavy bowling swing, towel catch/hold/throw, boss crouch/block, jump takeoff/apex/fall, landing squash, side shoot/throw with cycling 4-shape muzzle flash, hurt & KO. |
| **Level 1 & Boss 1 — Bertie (`Bertie's Bustling Bubbles`)** | **DONE** | 3-layer painted speakeasy Room + Boss Arena, Waitresses, 4 seated patrons, dancing couples, jazz trio, animated Boss Bertie (`bertie-juggle/crossed/ears.png`, `wall-room.jpg`, `wall-barfront.png` removed), Fatality #1 `LAST CALL`. Shared pickups/hazards (`puddle`, `glass`, `hotdog`, `pie`) promoted to `fx-shared` so they remain resident after Stage 1 LRU eviction. |
| **Level 2 & Boss 2 — Charlie (`Charlie's Cracking Cantina`)** | **DONE** | `level2Layer.ts` + `charlie.ts`: painted foggy back-alley wall (`CHARLIE'S` marquee, delivery truck, dangling tungsten bulb), seamless wet cobblestone floor, dual-aspect dumpsters (tall flank + wide mid-alley), crate stacks, steam grates & Y-sorted steam plumes, drifting alley mists + Layer 2 foreground trash silhouettes, animated **Kitchen Rats** (`level2-actors`), hand-inked frying pans / golden pans / sea-foam waves, and animated **Crab Charlie & Mouse Chef** (blonde wig + grey tuxedo Mouse Chef locked on all poses) across Boss Fight, Boss Card, and Fatality #2 `SPECIAL OF THE DAY` (`charlie_stockpot`). Legacy `charlie-a.png`, `charlie-b.png`, `prop-pan.png` removed from `STAGE_ASSETS.charlie` and all render modules. |
| **Level 3 & Boss 3 — Desi (`Desi's Darling Dwellings`)** | **DONE** | `level3Layer.ts` + `desi.ts`: painted brick apartment cornice Room wall + `level3-bg-brick` interior switchback masonry + seamless steel fire-escape grating floor, painted moonlit rooftop penthouse Boss Arena, lit apartment windows, wrought-iron railings, clotheslines & iron-railing Layer 2 foreground, **3 distinct animated Nightwear Tenants** (Raccoon nightcap, bipedal Striped-Pajama Cat, Pink-Cap Pigeon) in `level3-actors`, hand-inked ceramic vases / fluttering rent notes / sonic crow waves, and **Rooster Slumlord Desi** with **natively left-facing combat/cornice frames + dedicated right-facing `desi_card_right`** so `"DDD."` reads strictly forward (`allowMirror: false` on every `desi_*` clip) across Room cornice lobber, Boss Fight, Boss Card, and Fatality #3 `LINE DRY` (`desi_zipline` + `desi_robe_fall`). Legacy `desi-a.png`, `desi-b.png` removed. |
| **Level 4 & Boss 4 — Tippi (`Tippi's Tantalizing Tango`)** | **DONE** | `level4Layer.ts` + `tippi.ts`: painted crimson-and-gold Deco cabaret theatre Room wall, seamless crimson hardwood floor, painted crimson-curtain cabaret stage Boss Arena, gilded hanging birdcages, brass cabaret poles, plush velvet banquettes, cabaret foreground framing, shared **Fedora Trenchcoat Noir Club Patrons** (`patron-actors`, referenced by both `tippi` & `bessie` so direct `?level=bessie` and Level 4 LRU eviction never lose patron art), spinning crimson & gold stilettos, and **Cabaret Raven Tippi** across Boss Fight, Boss Card, and Fatality #4 `LAST DANCE` (`tippi_pole`). Legacy `tippi-a.png`, `tippi-b.png` removed. |
| **Level 5 & Boss 5 — Bessie (`Bessie's Bouncing Ballroom`)** | **DONE** | `level5Layer.ts` + `bessie.ts`: painted purple-and-gold Art Deco grand ballroom Room wall (twin bass speakers, sunrise double doors), seamless plum-and-charcoal checkered ballroom floor, painted chandelier & balcony Boss Arena, fluted marble pillars, brass stanchion velvet ropes, purple cocktail tables & chairs, 4 seated Art Deco VIP patrons & 2f ballroom dancing couples, **Gorilla Bouncer** (`level5-actors`, straight black necktie + 5-toed bare feet), shared Noir Patrons (`patron-actors`), spinning vinyl records / golden records / purple-and-gold sonic bass waves / clear cocktail glasses, and **DJ Cat Bessie** + standalone un-mirrored **`"Bessie's BOUNCING BALLROOM"` DJ booth** (`bessie_booth`, `allowMirror: false`, anchored smoothly to `b.x` with zero hit-flash teleport and proper Z-swap behind/in front of booth during taunt/dazed) across Boss Fight, Boss Card, and Fatality #5 `FINAL SPIN` (`bessie_final_spin`). Legacy `bessie-a.png`, `bessie-b.png`, `bessie-booth.png`, `prop-record.png`, and unused `ens-patrons.png` removed from `STAGE_ASSETS.bessie`. |
| **Shared FX, Title Cards, Post Layer & 5-Page Gallery** | **DONE** | `fx-shared`, `hud-cards`, `post-grain`, 0 Hz `reducedFlashing` invariant across all Levels 1–5 ambient/catchable glows & post-grain, live `version.json` build stamp, and expanded **5-page `/play?gallery=1`** (`?page=1..5` + `←/→`, `SPACE`, `.`, `G`, `&strip=run|dash`) with atomic multi-stage overhaul pinning (`["bertie"]`, `["charlie", "desi"]`, `["tippi", "bessie"]`), stage-owned backdrops, and strict zero-storage isolation. |

---

## 2. Still Legacy / NOT DONE (Next Thread Rollout: Stage 6 & Levels 7–10)

The items below remain on their pre-overhaul Phase 2/3a visuals. **Sonny**, **Shared FX**, **HUD Plaque/HP Pips**, **1935 Title Cards**, and the **Global Post Layer** already render in the new hand-inked overhaul style inside every one of these stages.

| Item | Status | Current Renderer | Exact Reference Plate(s) for Next Thread |
|---|---|---|---|
| **Stage 6 — The Midnight Chase** (Overhead road/skyline layers, Sonny's 1935 getaway coupe, police sedans, Tow Truck boss obstacle) | **NOT DONE** | Legacy `chaseView.ts` procedural shapes | `art/reference/sonny-color-turnaround.jpeg`, `art/reference/harry-turnaround.jpeg` |
| **Level 7 — Harry's Chop-Shop** (Room backdrop, props, Hyena Mechanics, Boss Harry + overhead winch hook, Fatality #7) | **NOT DONE** | Legacy `backdrops.ts`, `props.ts`, `enemies.ts`, static `harry-*.png` cutouts | `art/reference/harry-turnaround.jpeg`, `art/reference/ensemble-characters.jpeg` (#6 hyena mechanics) |
| **Level 8 — Ivy's Dark Harbor Wharf** (Room backdrop, `IMPORTS` crates, Walrus/Seal Dock Workers, Boss Ivy, Fatality #8) | **NOT DONE** | Legacy `backdrops.ts`, `props.ts`, `enemies.ts`, static `ivy-*.png` cutouts | `art/reference/ivy-turnaround.jpeg`, `art/reference/ensemble-characters.jpeg` (#7 dock workers) |
| **Level 9 — Kewpie's Yacht & Engine Room** (Deck room backdrop, Sailor Penguins, Boss Kewpie Form 1 + Form 2 transform, Fatality #9) | **NOT DONE** | Legacy `backdrops.ts`, `props.ts`, `enemies.ts`, static `kewpie-*.png` cutouts | `art/reference/kewpie-turnaround.jpeg`, `art/reference/ensemble-characters.jpeg` (#8 sailor penguins) |
| **Stage 10 — Below-Deck Labyrinth & Dawn Ending** (4 labyrinth room backdrops/props, Lucy rescue sprites, Dawn deck painting) | **NOT DONE** *(Sonny uses new overhaul sprites)* | Legacy `labyrinthView.ts` & `screens.ts` | `art/reference/lucy-turnaround.jpeg`, `art/reference/sonny-color-turnaround.jpeg` |
| **Title Screen Hero, Intro Cutscene, World Map & Level Select Portraits** | **NOT DONE** *(Title has live `version.json` stamp & post layer)* | Legacy `screens.ts`, `worldMap.ts` | `art/reference/sonny-color-turnaround.jpeg`, `art/reference/lucy-turnaround.jpeg`, `art/reference/berties-bustling-bubbles-keyart.jpeg` |

---

## 3. Next-Thread Handoff Blueprint (Stage 6 & Levels 7–10)

All core infrastructure — including **LRU Stage Eviction** (`overhaulAssets.ts`), shared `overhaulShared.ts` helpers, `pack-overhaul.ts` pairwise budget verification, and 5-page gallery loading — is **built and verified**. Next thread:

1. **Generate & Inspect Stage 6 + Levels 7–10 Art:**
   - Add sheet jobs for `chase`, `harry`, `ivy`, `kewpie` (Form 1 + Form 2!), `labyrinth` / Lucy / Dawn Ending, and Title/Map hero art in `web/scripts/generate-overhaul-art.ts`.
   - Use `#00FF00` green chroma for purple/pink subjects and `#FF00FF` magenta chroma for green/teal/red subjects (and watch for text-bearing props like `"IMPORTS"` crates on Ivy → enforce `allowMirror: false`).
   - Note: OpenRouter image-generation credits hit their budget limit on the final Level 5 sheet (worked around cleanly via the built-in Antigravity `image-generator` subagent); top up OpenRouter credits or route directly through `image-generator` for Stage 6 + Levels 7–10.
2. **Pack, Wire Renderers & Remove Legacy Cutouts:**
   - Register `STAGE_OVERHAUL_KEYS` for `chase`, `harry`, `ivy`, `kewpie`, `labyrinth` in `pack-overhaul.ts`; `overhaulAssets.ts` LRU eviction already bounds simultaneous RAM to `maxLoadedStages = 2` (`< 128 MB` RGBA across every pair).
   - Remove `harry-*.png`, `prop-muffler.png`, `ivy-*.png`, `prop-lamp.png`, `kewpie-*.png` from `STAGE_ASSETS` and `web/game/render/*.ts` once replaced.
   - Expand Gallery to add Pages 6–7 (`harry + ivy`, `kewpie + chase/labyrinth`).
3. **Verify & Hand Off to Phase 3b:**
   - Run `cd web && bun run check`, live Chrome CDP proofs, and `gitleaks`.
   - After Stage 6 + Levels 7–10 ship, hand off to **Phase 3b** (Michael's human playtest feel/difficulty tuning + Christmas Release Candidate under COUNCIL).
