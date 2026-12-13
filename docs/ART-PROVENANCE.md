# Art Provenance — Cuphead-Sheet Style & Animation Overhaul (Levels 1–5)

This document records the exact source, generation pipeline, reference plates, and packed output for every raster sprite sheet, backdrop, FX set, HUD asset, and post-processing texture shipped under `web/public/game/overhaul/`.

> **Copyright & Reference Hygiene:** The private 22-sheet Cuphead timing reference set (`~/Projects/_private-reference/sonnys-cuphead/`) was inspected locally for **animation timing, silhouette readability, smear spacing, and 1930s layout principles only**. Zero pixels, frames, characters, or text from those sheets were copied, traced, committed, or deployed. The excluded `"Sonny & The Alley Cats"` plate was never used. Every subject in `web/public/game/overhaul/` is Michael's original character/world design from `art/reference/*.jpeg`.

---

## 1. Production Pipeline Summary

1. **Direct Extraction from Canonical Hand-Inked Sheet (`web/scripts/extract-sonny-sheet.ts`):**
   - Extracted 12 original hand-inked poses from Rows 2 & 3 of `art/reference/sonny-animation-sheet.jpeg` (4 rear-walk frames, 3 side-run reference frames, and all 5 bowling swing frames) into an untracked working contact grid (`_overhaul-raw/sheet-ink/sonny-rows23-ink-grid.png`).
2. **Reference-Guided Multimodal Raster Generation (`web/scripts/generate-overhaul-art.ts`):**
   - **Vertical Slice (19 sheets):** Generated via OpenRouter `google/gemini-3-pro-image-preview` passing canonical `art/reference/*.jpeg` plates directly as visual references.
   - **Levels 2–5 Rollout (28 sheets):** Generated 26 sheets via OpenRouter `google/gemini-3-pro-image-preview` (`CONCURRENCY = 1`, exponential backoff retries) and 2 final sheets (`desi_left_b` forward-monogram edit and `level5_props_and_fg`) via Antigravity's built-in `image-generator` subagent after OpenRouter image credits hit their spending cap.
   - **Chroma Key Color Separation:** Solid `#FF00FF` pure magenta chroma for green/teal/red/brown/grey subjects; solid `#00FF00` pure green chroma for purple/violet/pink subjects (`fx_parry_green`, `tenant_variants_sheet`, Tippi & Level 4 props, Bessie & Level 5 props/crowd) so magenta keying never punches holes through purple dresses, pink nightcaps, or iridescent feathers.
   - **Visual Inspection & Re-Rolls:** Every generated sheet was inspected before packing. Off-model rolls were re-rolled until locked:
     - `bertie_idle_windup` (1 re-roll to lock pinstripe vest + gold garters).
     - `charlie_boss_attacks_reactions` (2 re-rolls to lock BOTH Charlie's blonde wig AND canonical grey tuxedo Mouse Chef on all 8 poses).
     - `tenant_variants_sheet` (1 re-roll to keep Tabby Cat bipedal in striped pajamas across all 4 poses).
     - `desi_left_a` & `desi_left_b` (flipped right-facing poses to face LEFT natively and edited the chest monogram to read forward `"DDD."` so zero horizontal mirroring ever occurs at runtime).
3. **Segmentation, Chroma Key, Despill, Sole-Pivot & Atlas Packing (`web/scripts/pack-overhaul.ts`):**
   - Whole-sheet 8-connected component island segmentation (`sharp` raw pixel buffers) with proportional `maxW` clamping so every combat sprite fits inside the `640×640` hit-flash scratch buffer.
   - Flood-filled chroma removal + 2-pixel spill suppression + alpha fringe cleanup.
   - Seamless painted gouache floor baking (`level1..5-bg-room-floor`, plus `level3-bg-brick`) and full-bleed wall cropping (`level2_bg_room_wall.png` cropped 3.4% margin to eliminate paper border).
   - Shared room pickups/hazards (`prop_puddle`, `prop_glass`, `prop_hotdog`, `prop_pie`) promoted into `fx-shared`, and Noir Club Patrons + `proj_stiletto` packed into shared `patron-actors` (referenced by both `tippi` and `bessie`).
   - All textures shelf-packed as content-hashed **WebP** atlases capped strictly at `<= 2048×2048` px, verified per-stage `< 5.2 MB` overhaul (`< 6 MB` total) and every unordered 2-stage LRU pair `< 128 MB` decoded RGBA.

---

## 2. Generated Source Sheets & Reference Plates

### Vertical Slice (Sonny, Level 1, Boss Bertie, Shared FX, HUD & Post)

| Sheet ID | Source Reference Plate(s) | Generator / Model | Chroma | Output Role |
|---|---|---|---|---|
| `sonny_idles_walk_front` | `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny 4f front idle (breathe/blink) + 4f front walk |
| `sonny_rows23_colored` | `_overhaul-raw/sheet-ink/sonny-rows23-ink-grid.png` + `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Colorized original 4f rear walk, 3f sheet run, & 5f heavy bowling swing |
| `sonny_run_side_8` | `sonny-color-turnaround.jpeg` + `sonny-animation-sheet.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny 8-pose side run stride (16f on twos) |
| `sonny_dash_combat_side` | `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny dash crouch/snap-back, 2f side light punch, side towel, side shoot/throw |
| `sonny_dash_smear_and_muzzle` | `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny 2× wide horizontal dash smears, 4th muzzle flash starburst, martini HUD pip |
| `sonny_front_actions` | `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny front punch windup/strike, front/back towel catch & hold, front heavy, hurt, back punch |
| `sonny_boss_reactions` | `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny boss crouch/block, jump takeoff, apex curl, landing squash, side/back idles, hurt, KO |
| `bertie_idle_windup` | `bertie-turnaround.jpeg` + `bertie_attacks_reactions.png` (1 re-roll) | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Bertie 4f arms-crossed idle/taunt + 4f juggle wind-up |
| `bertie_attacks_reactions` | `bertie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Bertie fast throw, follow-through, low slide, hurt, steamed enrage, KO, `LAST CALL` trash-can gag |
| `waitress_sheet` | `ensemble-characters.jpeg` (#1) + `berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Black-cat maid waitress idle, side/front walks, broom windup & sweep, tray throw, hurt/KO |
| `level1_crowd_sheet` | `berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | 4 seated patrons, 2f dancing couple, jazz horn & drummer |
| `level1_bg_room_wall` | `berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted Level 1 Room back wall + seamless checkered floor strip |
| `level1_bg_boss_arena` | `berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted true side-view Level 1 Boss Arena |
| `level1_props_sheet` | `berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Level 1 furniture + shared puddle, broken glass, hotdog & cherry pie pickups (`fx-shared`) |
| `level1_fg_and_barfront` | `berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Mahogany bar counter front, Layer 2 silhouetted foreground framing, 3 smoke wisps |
| `fx_muzzle_hit_dust` | `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | 4 muzzle flashes, 2 hit starbursts, hollow dash dust ring, footstep/slam dust puff |
| `fx_parry_green` | `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#00FF00` | 4-frame hot-pink perfect-parry starburst sequence |
| `fx_death_and_projectiles` | `bertie-turnaround.jpeg` + `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | 3f death burst, enrage steam cloud, bottle, shaker, gold glass, tray, bowling ball |
| `hud_and_title_cards` | `berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | 1935 hand-lettered `"READY?"`, `"LAST CALL!"`, `"KNOCKOUT!"` cards + HUD plaque & HP pip |

### Levels 2–5 Rollout (Charlie, Desi, Tippi, Bessie & Stage Casts)

| Sheet ID | Source Reference Plate(s) | Generator / Model | Chroma | Output Role |
|---|---|---|---|---|
| `charlie_boss_idle_windup` | `art/reference/charlie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Charlie & Mouse Chef 4f idle + 2f pan wind-up + 2f crab-charge wind-up |
| `charlie_boss_attacks_reactions` | `charlie-turnaround.jpeg` + `charlie_boss_idle_windup.png` (2 re-rolls) | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Charlie pan throw, 2f charge lunge, foam roar, hurt, enrage, KO, `SPECIAL OF THE DAY` stockpot gag |
| `kitchen_rat_sheet` | `ensemble-characters.jpeg` (#2) + `charlie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Kitchen Rat idle, side/front walks, skillet windup & swing, throw windup, hurt |
| `level2_props_and_fg` | `charlie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Dual-aspect dumpsters (tall/wide), crate stack, steam grate & plume, frying pan, gold pan, foam wave, L2 foreground |
| `level2_bg_room_wall` | `charlie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted cantina back alley wall (`CHARLIE'S` marquee, truck, dangling bulb) |
| `level2_bg_boss_arena` | `charlie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted cantina back-alley true side-view Boss Arena |
| `desi_left_a` | `desi-turnaround.jpeg` (flipped + forward `"DDD."` edit) | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Desi natively left-facing 3f idle, rain windup, vase throw, crow inhale/roar, swoop windup (all forward `"DDD."`) |
| `desi_left_b` | `desi-turnaround.jpeg` + `desi_boss_attacks_reactions.png` (flipped + forward `"DDD."` edit) | Antigravity `image-generator` | `#FF00FF` | Desi natively left-facing 2f roof swoop, 2f cornice wind/throw, hurt, enrage, KO, robe fall (all forward `"DDD."`) |
| `desi_boss_idle_windup` | `desi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Supplies dedicated right-facing `desi_card_right` Boss Card portrait with forward `"DDD."` |
| `desi_boss_attacks_reactions` | `desi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Supplies Fatality #3 `desi_zipline` & `desi_robe_fall` with forward `"DDD."` |
| `tenant_sheet` | `ensemble-characters.jpeg` (#3) + `desi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Nightcap Raccoon tenant (8 combat poses) |
| `tenant_variants_sheet` | `ensemble-characters.jpeg` (#3) (1 re-roll for bipedal Cat) | OpenRouter `google/gemini-3-pro-image-preview` | `#00FF00` | Bipedal Striped-Pajama Cat (4 poses) + Pink-Cap Pigeon (4 poses) |
| `level3_props_and_fg` | `desi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Lit apartment window, wrought-iron railing, clothesline, ceramic vase, rent note, sonic crow wave, L3 iron-railing foreground |
| `level3_bg_room_wall` | `desi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted apartment courtyard wall & fire escapes (`level3-bg-brick` also baked from red-brick palette) |
| `level3_bg_boss_arena` | `desi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted moonlit penthouse rooftop Boss Arena |
| `tippi_boss_idle_windup` | `art/reference/tippi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#00FF00` | Cabaret Raven Tippi 4f idle, flourish wind, stiletto fan wind, juggle wind, swoop wind |
| `tippi_boss_attacks_reactions` | `tippi-turnaround.jpeg` + `tippi_boss_idle_windup.png` | OpenRouter `google/gemini-3-pro-image-preview` | `#00FF00` | Tippi high kick, flourish follow-through, 2f tango swoop, hurt, enrage, KO, `LAST DANCE` pole gag |
| `patron_enemy_sheet` | `ensemble-characters.jpeg` (#4) + `tippi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Shared Fedora Trenchcoat Noir Club Patron (7 combat poses) + spinning crimson stiletto (`patron-actors`) |
| `level4_props_and_fg` | `tippi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#00FF00` | Gilded hanging birdcage, brass cabaret pole, plush crimson banquette booth, gold stiletto, L4 foreground |
| `level4_bg_room_wall` | `tippi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted red-and-gold Deco cabaret theatre back wall |
| `level4_bg_boss_arena` | `tippi-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted crimson-curtain cabaret stage Boss Arena |
| `bessie_boss_idle_windup` | `art/reference/bessie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#00FF00` | DJ Cat Bessie 4f idle, vinyl scratch wind, record wind, bass slam wind, fan wind |
| `bessie_boss_attacks_reactions` | `bessie-turnaround.jpeg` + `bessie_boss_idle_windup.png` | OpenRouter `google/gemini-3-pro-image-preview` | `#00FF00` | Bessie record fling, follow-through, bass slam, hurt, enrage, KO, `FINAL SPIN` gag + un-mirrored `"Bessie's BOUNCING BALLROOM"` DJ booth |
| `bouncer_sheet` | `ensemble-characters.jpeg` (#5) + `bessie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Gorilla Bouncer (straight black tie + 5-toed bare feet; idle, walks, guard, shove windup & swing, hurt) |
| `level5_props_and_fg` | `bessie-turnaround.jpeg` | Antigravity `image-generator` | `#00FF00` | Fluted marble pillar, brass stanchion velvet rope, purple cocktail table & chairs, shattered doors, vinyl record, gold record, purple-gold bass wave, clear glass, L5 foreground |
| `level5_crowd_sheet` | `bessie-turnaround.jpeg` + `ensemble-characters.jpeg` (#4) | OpenRouter `google/gemini-3-pro-image-preview` | `#00FF00` | 4 seated Art Deco VIP ballroom patrons + 2f ballroom dancing couple |
| `level5_bg_room_wall` | `bessie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted purple-and-gold grand ballroom back wall (twin speakers + sunrise doors) |
| `level5_bg_boss_arena` | `bessie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted grand ballroom chandelier & balcony Boss Arena |

---

## 3. Shipped Packed Atlases (`web/public/game/overhaul/`)

All **36 shipped WebP files** are generated reproducibly by `cd web && bun run art:pack` and indexed in `web/game/render/atlasData.ts`.

| Atlas Key | Content-Hashed File | Dimensions (px) | Disk Weight | Decoded RGBA | Load Group |
|---|---|---:|---:|---:|---|
| `sonny-a` | `sonny-a.f3b67035.webp` | `1936 × 856` | ~356 KB | 6.3 MB | Shared |
| `sonny-b` | `sonny-b.865d0e1b.webp` | `2016 × 1152` | ~419 KB | 8.9 MB | Shared |
| `fx-shared` | `fx-shared.fd4eb32e.webp` | `2008 × 640` | ~270 KB | 4.9 MB | Shared |
| `hud-cards` | `hud-cards.355e0735.webp` | `1992 × 536` | ~88 KB | 4.1 MB | Shared |
| `post-grain` | `post-grain.784e7af1.webp` | `960 × 540` | ~524 KB | 2.0 MB | Shared |
| `bertie` | `bertie.5cf03a66.webp` | `1872 × 1176` | ~237 KB | 8.4 MB | `bertie` |
| `level1-actors` | `level1-actors.ce275f36.webp` | `1968 × 536` | ~182 KB | 4.0 MB | `bertie` |
| `level1-props` | `level1-props.c3713ddb.webp` | `1728 × 592` | ~87 KB | 3.9 MB | `bertie` |
| `level1-bg-room-wall` | `level1-bg-room-wall.a1a0f0fb.webp` | `1920 × 640` | ~87 KB | 4.7 MB | `bertie` |
| `level1-bg-room-floor` | `level1-bg-room-floor.c1efc67f.webp` | `1920 × 480` | ~22 KB | 3.5 MB | `bertie` |
| `level1-bg-boss` | `level1-bg-boss.3d7b5f97.webp` | `1920 × 1080` | ~153 KB | 7.9 MB | `bertie` |
| `charlie` | `charlie.de415b09.webp` | `1904 × 1064` | ~336 KB | 7.7 MB | `charlie` |
| `level2-actors` | `level2-actors.2c247711.webp` | `1832 × 280` | ~100 KB | 2.0 MB | `charlie` |
| `level2-props` | `level2-props.8e6b47f3.webp` | `1896 × 408` | ~72 KB | 3.0 MB | `charlie` |
| `level2-bg-room-wall` | `level2-bg-room-wall.0e141680.webp` | `1920 × 640` | ~116 KB | 4.7 MB | `charlie` |
| `level2-bg-room-floor` | `level2-bg-room-floor.30640f94.webp` | `1920 × 480` | ~37 KB | 3.5 MB | `charlie` |
| `level2-bg-boss` | `level2-bg-boss.e2f613e6.webp` | `1920 × 1080` | ~155 KB | 7.9 MB | `charlie` |
| `desi` | `desi.1b4d1855.webp` | `1920 × 1368` | ~318 KB | 10.0 MB | `desi` |
| `level3-actors` | `level3-actors.0d851195.webp` | `1856 × 520` | ~208 KB | 3.7 MB | `desi` |
| `level3-props` | `level3-props.0027eda7.webp` | `1328 × 312` | ~51 KB | 1.6 MB | `desi` |
| `level3-bg-room-wall` | `level3-bg-room-wall.d3603efa.webp` | `1920 × 640` | ~84 KB | 4.7 MB | `desi` |
| `level3-bg-room-floor` | `level3-bg-room-floor.c8d531e2.webp` | `1920 × 480` | ~46 KB | 3.5 MB | `desi` |
| `level3-bg-brick` | `level3-bg-brick.a00c9909.webp` | `640 × 180` | ~4 KB | 0.4 MB | `desi` |
| `level3-bg-boss` | `level3-bg-boss.8882f70a.webp` | `1920 × 1080` | ~135 KB | 7.9 MB | `desi` |
| `tippi` | `tippi.e5c3004e.webp` | `1912 × 1096` | ~251 KB | 8.0 MB | `tippi` |
| `patron-actors` | `patron-actors.6bf1b920.webp` | `1680 × 280` | ~56 KB | 1.8 MB | `tippi + bessie` |
| `level4-props` | `level4-props.d0048b81.webp` | `1200 × 312` | ~50 KB | 1.4 MB | `tippi` |
| `level4-bg-room-wall` | `level4-bg-room-wall.8afcf2f4.webp` | `1920 × 640` | ~83 KB | 4.7 MB | `tippi` |
| `level4-bg-room-floor` | `level4-bg-room-floor.d1ab051d.webp` | `1920 × 480` | ~15 KB | 3.5 MB | `tippi` |
| `level4-bg-boss` | `level4-bg-boss.3dd7b5b2.webp` | `1920 × 1080` | ~95 KB | 7.9 MB | `tippi` |
| `bessie` | `bessie.42c4270b.webp` | `2000 × 1088` | ~219 KB | 8.3 MB | `bessie` |
| `level5-actors` | `level5-actors.e46ee464.webp` | `1816 × 600` | ~136 KB | 4.2 MB | `bessie` |
| `level5-props` | `level5-props.987787d4.webp` | `1968 × 312` | ~89 KB | 2.3 MB | `bessie` |
| `level5-bg-room-wall` | `level5-bg-room-wall.f8fa3a37.webp` | `1920 × 640` | ~119 KB | 4.7 MB | `bessie` |
| `level5-bg-room-floor` | `level5-bg-room-floor.27262545.webp` | `1920 × 480` | ~18 KB | 3.5 MB | `bessie` |
| `level5-bg-boss` | `level5-bg-boss.c3bb174b.webp` | `1920 × 1080` | ~140 KB | 7.9 MB | `bessie` |

### Per-Stage & LRU Budget Summary

| Stage | Overhaul Disk (Shared + Stage) | Legacy Disk (Core + Shared + Stage) | Total Active Stage Disk | Single-Stage RGBA | Budget Status |
|---|---:|---:|---:|---:|---|
| `bertie` (Level 1) | 2.37 MB | 0.49 MB | **2.86 MB** | 58.6 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `charlie` (Level 2) | 2.41 MB | 0.52 MB | **2.94 MB** | 54.9 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `desi` (Level 3) | 2.44 MB | 0.50 MB | **2.95 MB** | 58.0 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `tippi` (Level 4) | 2.16 MB | 0.51 MB | **2.66 MB** | 53.5 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `bessie` (Level 5) | 2.38 MB | 0.50 MB | **2.88 MB** | 58.8 MB | PASS (`< 6 MB` / `< 128 MB`) |
| **All 5 Stages CDN Total** | **5.23 MB** (36 WebPs) | — | — | **Worst 2-stage LRU pair (`bertie+bessie`): 91.3 MB** | **36.7 MB RGBA headroom** |
