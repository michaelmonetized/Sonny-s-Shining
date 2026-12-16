# Art Provenance — Cuphead-Sheet Style & Animation Overhaul (All 10 Stages + Shell)

This document records the exact source, generation pipeline, reference plates, and packed output for every raster sprite sheet, backdrop, FX set, HUD asset, and post-processing texture shipped under `web/public/game/overhaul/`.

> **Copyright & Reference Hygiene:** The private 22-sheet Cuphead timing reference set (`~/Projects/_private-reference/sonnys-cuphead/`) was inspected locally for **animation timing, silhouette readability, smear spacing, and 1930s layout principles only**. Zero pixels, frames, characters, or text from those sheets were copied, traced, committed, or deployed. The excluded `"Sonny & The Alley Cats"` plate was never used. Every subject in `web/public/game/overhaul/` is Michael's original character/world design from `art/reference/*.jpeg`.

---

## 1. Production Pipeline Summary

1. **Direct Extraction from Canonical Hand-Inked Sheet (`web/scripts/extract-sonny-sheet.ts`):**
   - Extracted 12 original hand-inked poses from Rows 2 & 3 of `art/reference/sonny-animation-sheet.jpeg` (4 rear-walk frames, 3 side-run reference frames, and all 5 bowling swing frames) into an untracked working contact grid (`_overhaul-raw/sheet-ink/sonny-rows23-ink-grid.png`).
2. **Reference-Guided Multimodal Raster Generation:**
   - **Vertical Slice (19 sheets):** Generated via OpenRouter `google/gemini-3-pro-image-preview` passing canonical `art/reference/*.jpeg` plates directly as visual references (`web/scripts/generate-overhaul-art.ts`).
   - **Rollout #1 — Levels 2–5 (28 sheets):** Generated 26 sheets via OpenRouter `google/gemini-3-pro-image-preview` and 2 final sheets (`desi_left_b`, `level5_props_and_fg`) via Antigravity's built-in `image-generator` subagent after OpenRouter image credits hit their spending cap.
   - **Rollout #2, Part 1 — Stage 6 & Levels 7–9 (25 sheets — 23 core sheets + 2 targeted 2-pose patches):** Generated 100% via Antigravity's built-in `image-generator` subagent ($0 external spend, zero OpenRouter calls, zero purchases).
   - **Rollout #2, Part 2 — Stage 10 Labyrinth, Dawn Ending & Shell Hero/Map/Medallions (12 sheets, 0 re-rolls needed):** Generated 100% via Antigravity's built-in `image-generator` subagent ($0 external spend, zero OpenRouter calls, zero purchases).
   - **Chroma Key Color Separation & `borderFlood` Protection:** Solid `#FF00FF` pure magenta chroma for green/teal/red/brown/grey/mustard/gold subjects (`shell_medallions_a` Bertie/Charlie/Desi/Harry/Ivy + brass/ruby UI icons, plus earlier stages); solid `#00FF00` pure green chroma for purple/violet/pink/crimson/auburn subjects (`lucy_sheet`, `labyrinth_props_and_fg`, `labyrinth_fg_railing`, `shell_medallions_b` Tippi/Bessie/Chase/Kewpie/Lucy + crimson X / gold notes / playbill crest, plus earlier stages). Added `borderFlood?: boolean` in `pack-overhaul.ts` for all 10 closed circular Art Deco medallions so interior pixels inside the gold rim can never key out.
   - **Visual Inspection & Precision Patching:** Every generated sheet was inspected before packing:
     - `bertie_idle_windup` (1 re-roll to lock pinstripe vest + gold garters).
     - `charlie_boss_attacks_reactions` (2 re-rolls to lock BOTH Charlie's blonde wig AND canonical grey tuxedo Mouse Chef on all 8 poses).
     - `tenant_variants_sheet` (1 re-roll to keep Tabby Cat bipedal in striped pajamas across all 4 poses).
     - `desi_left_a` & `desi_left_b` (natively left-facing poses with forward `"DDD."` monogram so zero horizontal mirroring ever occurs at runtime).
     - `harry_charge_patch` (2-pose precision patch correcting chest patch typo to crisp forward `"HARRY"` on `harry_charge_wind` and locking distinct opposite-foot lunge stride on `harry_charge_1`).
     - `kewpie_f2_patch` (2-pose precision patch locking crisp forward `"KEWPIE"` chest lettering on `kewpie_inflate_0` and matching torn left sleeve + opposite-foot stride on `kewpie_f2_charge_1`).
3. **Segmentation, Chroma Key, Despill, Sole-Pivot & First-Fit Shelf Atlas Packing (`web/scripts/pack-overhaul.ts`):**
   - Whole-sheet 8-connected component island segmentation (`sharp` raw pixel buffers) with proportional `maxW` clamping so every combat sprite fits inside the `640×640` hit-flash scratch buffer.
   - Flood-filled chroma removal + 2-pixel spill suppression + alpha fringe cleanup.
   - Seamless painted gouache floor & road baking (`level1..5-bg-room-floor`, `level3-bg-brick`, `chase-bg-road` `1920×540`, `level7-bg-room-floor` oil-stained hangar concrete, `level8-bg-room-floor` moonlit timber pier, `level9-bg-room-floor` 10-lane maple bowling yacht deck, `labyrinth-bg-floor` inlaid below-deck walnut parquet + central crimson-gold Art Deco carpet runner).
   - Shared room pickups/hazards (`prop_puddle`, `prop_glass`, `prop_hotdog`, `prop_pie`) in `fx-shared`, shared Noir Club Patrons + `proj_stiletto` in `patron-actors` (`tippi + bessie`), shell-first shared bundle (`shell-title-bg`, `shell-ui`, `lucy-actors`, `shell-map-bg`), and Boss Kewpie split cleanly across `kewpie` (Form 1 + Transform) and `kewpie-f2` (Form 2 + Fatality #9) so every texture stays strictly `<= 2048×2048` px.
   - Verified all 10 stages `< 5.2 MB` overhaul (`< 6 MB` total active payload) and all 45 unordered 2-stage LRU pairs `< 128 MB` decoded RGBA.

---

## 2. Generated Source Sheets & Reference Plates

### Vertical Slice (Sonny, Level 1, Boss Bertie, Shared FX, HUD & Post)

| Sheet ID | Source Reference Plate(s) | Generator / Model | Chroma | Output Role |
|---|---|---|---|---|
| `sonny_idles_walk_front` | `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny 4f front idle (breathe/blink) + 4f front walk |
| `sonny_rows23_colored` | `_overhaul-raw/sheet-ink/sonny-rows23-ink-grid.png` + `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Colorized original 4f rear walk, 3f sheet run, & 5f heavy bowling swing |
| `sonny_run_side_8` | `sonny-color-turnaround.jpeg` + `sonny-animation-sheet.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny 8-pose side run stride (16f on twos) |
| `sonny_dash_combat_side` | `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny dash crouch/snap-back, 2f side light punch, side towel, side shoot/throw |
| `sonny_dash_smear_and_muzzle` | `sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | 4th muzzle flash starburst (`fx_muzzle_2`) & martini HUD pip (2× dash smears retired in v2 pass in favor of on-model `sonny_dash_combat_side` lunge frames) |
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

### Rollout #1 — Levels 2–5 (Charlie, Desi, Tippi, Bessie & Stage Casts)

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

### Rollout #2, Part 1 — Stage 6 & Levels 7–9 (Chase, Harry, Ivy, Kewpie Form 1 + Form 2 & Casts)

| Sheet ID | Source Reference Plate(s) | Generator / Model | Chroma | Output Role |
|---|---|---|---|---|
| `chase_vehicles_props` | `sonny-color-turnaround.jpeg`, `harry-turnaround.jpeg`, `kewpie-turnaround.jpeg` | Antigravity `image-generator` | `#00FF00` | Overhead 1935 checkered `"TAXI"` cab (2f drive + 2f ram surge), Kewpie white bowling-pin stretch limo, 4 oncoming sedans/police cruiser, `"HARRY'S"` Tow Truck |
| `chase_rooftops_and_fg` | `berties-bustling-bubbles-keyart.jpeg` | Antigravity `image-generator` | `#FF00FF` | 2 overhead Art Deco night rooftops, curb fire hydrant, wrought-iron streetlamp, Shield & Nitro pickups, Layer 2 skyscraper cornice silhouettes |
| `harry_boss_idle_windup` | `art/reference/harry-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Bulldog Mechanic Harry natively left-facing 4f idle, 2f muffler wind-up, hook wind-up (forward `"HARRY"` chest patch) |
| `harry_boss_attacks_reactions` | `art/reference/harry-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Harry muffler/wrench fling, follow-through, hook yank, bulldog charge lunge, hurt, enrage, KO, `CHOP SHOP CHOP` winch-wrapped gag (forward `"HARRY"`) |
| `harry_extras` | `art/reference/harry-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Dedicated right-facing Boss Card portrait (`harry_card_right`, forward `"HARRY"`) + Fatality #7 deli-counter chip stack (`harry_chop_stack`) |
| `harry_charge_patch` | `art/reference/harry-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Precision 2-pose patch locking crisp `"HARRY"` chest lettering on `harry_charge_wind` and distinct opposite-foot stride on `harry_charge_1` |
| `mechanic_sheet` | `ensemble-characters.jpeg` (#6) + `harry-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Hyena Mechanic (8 combat poses: idle, side/front walks, wrench windup & swing, throw windup, hurt/KO) |
| `level7_props_and_fg` | `art/reference/harry-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Rusted 1930s car wreck, tire stack, oil slick, 2f sparking wire (`prop_wire_spark`), steel crane winch hook, muffler & box wrench projectiles, L7 hangar foreground |
| `level7_bg_room_wall` | `art/reference/harry-turnaround.jpeg` | Antigravity `image-generator` | Opaque | Painted chop-shop airplane hangar back wall (overhead steel trusses, `"HARRY'S HOLY HAULERS"`, tungsten cage lamps) |
| `level7_bg_boss_arena` | `art/reference/harry-turnaround.jpeg` | Antigravity `image-generator` | Opaque | Painted chop-shop true side-view Boss Arena with riveted ceiling pulley carriage & oil-stained concrete floor |
| `ivy_boss_idle_windup` | `art/reference/ivy-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Antiques Owl Ivy natively left-facing 3f idle (`ivy_idle_0..2`), rain/fan/swoop wind-ups, cast follow-through & tower lob |
| `ivy_boss_attacks_reactions` | `art/reference/ivy-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Ivy cast throw, tower perch wind-up, 2f wing swoop, hurt, enrage, KO, Fatality #8 `LIGHTS OUT` (`ivy_lamp_head` + `ivy_lamp_glow`) |
| `docker_sheet` | `ensemble-characters.jpeg` (#7) + `ivy-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Walrus Dock Worker Variant 0 (Brown Turtleneck, 8 combat poses incl. Tiffany-lamp throw windup) |
| `docker_variant_sheet` | `ensemble-characters.jpeg` (#7) + `ivy-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Walrus Dock Worker Variant 1 (Slate-Grey Overalls + dual iron cargo hooks, 4 poses) |
| `level8_props_and_fg` | `art/reference/ivy-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Un-mirrored `"IMPORTS"` shipping crate, 1935 midnight-blue luxury import roadster, cast-iron wharf streetlamp, Tiffany lamp / pearl / gold heirloom projectiles, L8 dock foreground |
| `level8_bg_room_wall` | `art/reference/ivy-turnaround.jpeg` | Antigravity `image-generator` | Opaque | Painted moonlit dark harbor waterfront wall (`"IVY'S IMPORTS"` crate tower + distant lit Kewpie yacht) |
| `level8_bg_boss_arena` | `art/reference/ivy-turnaround.jpeg` | Antigravity `image-generator` | Opaque | Painted moonlit timber pier Boss Arena with antique lamp crates & cast-iron harbor streetlamps |
| `kewpie_f1_sheet` | `art/reference/kewpie-turnaround.jpeg` | Antigravity `image-generator` | `#00FF00` | Boss Kewpie Form 1 (Cream Tuxedo with bowling-pin lapels, 3-hole bow tie, pink cummerbund, cigar: 2f idle `kewpie_f1_idle_0..1`, pin/slide/fan wind-ups, pin throw, low gutter slide, hurt) |
| `kewpie_f2_idle_transform` | `art/reference/kewpie-turnaround.jpeg` | Antigravity `image-generator` | `#00FF00` | Boss Kewpie 2-stage jacket-rip `kewpie_transform` (`kewpie_transform_0..1`, `hold: [34, 41]` = 75f non-looping) + Form 2 3f idle, juggle wind-up, charge wind-up (torn jacket, forward mustard `"KEWPIE"` shirt, bare pink hooves) |
| `kewpie_f2_attacks_reactions` | `art/reference/kewpie-turnaround.jpeg` | Antigravity `image-generator` | `#00FF00` | Boss Kewpie Form 2 pin/spiked-ball throw, slide wind-up & release, belly charge lunge, hurt, KO, Fatality #9 `PERFECT 300` inflate & text-free starburst pop |
| `kewpie_f2_patch` | `art/reference/kewpie-turnaround.jpeg` | Antigravity `image-generator` | `#00FF00` | Precision 2-pose patch locking crisp forward `"KEWPIE"` lettering on `kewpie_inflate_0` and torn left sleeve + opposite-foot stride on `kewpie_f2_charge_1` |
| `sailor_sheet` | `ensemble-characters.jpeg` (#8) + `kewpie-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Sailor Penguin (8 combat poses: idle, side/front walks, oar/pin windup & swing, throw windup, hurt/KO) |
| `level9_props_and_fg` | `art/reference/kewpie-turnaround.jpeg` | Antigravity `image-generator` | `#FF00FF` | Mahogany bowling pin rack, tiered gold champagne fountain, bowling pin / gold pin / spiked bowling ball / cigar smoke projectiles, L9 yacht & boiler foreground |
| `level9_bg_room_wall` | `art/reference/kewpie-turnaround.jpeg` + `lucy-turnaround.jpeg` | Antigravity `image-generator` | Opaque | Painted Art Deco bowling-yacht stern cabin back wall with Lucy's red curls in upper brass porthole |
| `level9_bg_boss_arena` | `art/reference/kewpie-turnaround.jpeg` | Antigravity `image-generator` | Opaque | Painted below-deck steam Engine Room Boss Arena with brass boilers, furnace grates & steel riveted floor |

### Rollout #2, Part 2 — Stage 10 Labyrinth, Dawn Ending & Shell Hero Art / World Map / Medallions

| Sheet ID | Source Reference Plate(s) | Generator / Model | Chroma | Output Role |
|---|---|---|---|---|
| `lucy_sheet` | `art/reference/lucy-turnaround.jpeg` | Antigravity `image-generator` | `#00FF00` | 8 canonical Lucy poses (left-cheek beauty mark, backless black slit gown, white pearls, 4-fingered white opera gloves, cream-tipped tail, silver heels): `lucy_idle_0..1`, `lucy_giggle_0`, `lucy_wave`, `lucy_flee_0..1`, `lucy_gasp`, `lucy_boat_helm` (all `allowMirror: false`) |
| `labyrinth_bg_mirror` | `berties-bustling-bubbles-keyart.jpeg` | Antigravity `image-generator` | Opaque | Straight-on `1920×480` painted Mirror Hall back wall with twin rectangular gilded Art Deco mirror frames & empty silver glass for live clipped Sonny reflections |
| `labyrinth_bg_mask` | `berties-bustling-bubbles-keyart.jpeg` | Antigravity `image-generator` | Opaque | Straight-on `1920×480` painted Mask Parlor bulkhead with empty deep-plum velvet panels for 12 live tracking theatrical masks |
| `labyrinth_bg_red` | `berties-bustling-bubbles-keyart.jpeg` | Antigravity `image-generator` | Opaque | Straight-on `1920×480` painted Red Room crimson quilted velvet drapes, gilded oval cameos & golden-threshold double doors |
| `labyrinth_bg_collection` | `berties-bustling-bubbles-keyart.jpeg` | Antigravity `image-generator` | Opaque | Straight-on `1920×480` painted Collection trophy gallery wall with illuminated mahogany cases & open sunlit `"STERN DECK"` brass doorway |
| `labyrinth_bg_dawn` | `berties-bustling-bubbles-keyart.jpeg` | Antigravity `image-generator` | Opaque | Full-HD `1920×1080` painted New Year's Day Dawn Ending sunrise over calm harbor ocean with hazy far-left 1935 skyline & distant seagulls |
| `labyrinth_props_and_fg` | `berties-bustling-bubbles-keyart.jpeg` | Antigravity `image-generator` | `#00FF00` | Fluted marble pillar, velvet candlelit cocktail table, crimson banquette booth, mahogany pin/trophy rack, solid-`#FFFFFF`-sclera Comedy & Tragedy masks, dropped white opera glove, 3/4 rear-right wooden single-engine fishing boat |
| `labyrinth_fg_railing` | `berties-bustling-bubbles-keyart.jpeg` | Antigravity `image-generator` | `#00FF00` | Layer 2 velvet/brass porthole & candelabrum corner frames (`lab_fg_left/right`) + full-span straight horizontal varnished teak & brass yacht stern railing (`dawn_railing`, `maxW: 1280`) |
| `shell_title_bg` | `sonny-color-turnaround.jpeg`, `lucy-turnaround.jpeg`, `berties-bustling-bubbles-keyart.jpeg` | Antigravity `image-generator` | Opaque | `1440×810` painted 1935 New Year's Eve Title Screen Hero Art (clean moody left 48% safe zone for logo/menu; canonical Sonny + Lucy tableau on right 52%; zero baked title text; zero Alley Cats) |
| `shell_map_bg` | `berties-bustling-bubbles-keyart.jpeg` | Antigravity `image-generator` | Opaque | `1440×810` painted 1935 New Year's Eve Noir City & Harbor World Map spatially aligned to all 10 `CAMPAIGN` stops (moon at `x≈70%, y≈12%`, wharf pier, anchored yacht, zero baked text/lines/pins) |
| `shell_medallions_a` | `bertie`, `charlie`, `desi`, `harry`, `ivy` turnarounds | Antigravity `image-generator` | `#FF00FF` (`borderFlood`) | 5 text-free circular Art Deco portrait medallions (`med_bertie`, `med_charlie`, `med_desi`, `med_harry`, `med_ivy`) + `ui_map_pin_active`, `ui_padlock`, `ui_bubble_gold` |
| `shell_medallions_b` | `tippi`, `bessie`, `kewpie`, `lucy` turnarounds | Antigravity `image-generator` | `#00FF00` (`borderFlood`) | 5 text-free circular Art Deco portrait medallions (`med_tippi`, `med_bessie`, `med_chase`, `med_kewpie`, `med_labyrinth`) + `ui_map_wreck`, `ui_music_note`, `ui_playbill_crest` |

### Sonny Locomotion Continuity Pass (2026-12-14)

| Sheet ID | Source Reference Plate(s) | Generator / Model | Chroma | Output Role |
|---|---|---|---|---|
| `sonny_run_side_v2` | `art/reference/sonny-color-turnaround.jpeg`, `art/reference/sonny-animation-sheet.jpeg`, `sonny_run_0` ref | Antigravity `image-generator` | `#FF00FF` | Cohesive forward-leaning side-run Contact/Down/Passing poses (`sonny_run_0..2, 4..6`, sheet-uniform scaled, replacing jarring upright/squat mismatches; paired with on-model reach pose from `sonny_run_side_8`) |
| `sonny_front_and_transitions_v2` | `sonny_idle_front_0`, `sonny_idle_side_0`, `sonny_run_0` refs (derived from `sonny-color-turnaround.jpeg`) | Antigravity `image-generator` | `#FF00FF` | Row 1: 4 true straight-on frontal walk poses (`sonny_walk_front_0..3`, forward `"Sonny"` pocket, `allowMirror: false`). Row 2: matched side-idle breathe (`sonny_idle_side_1` in `sonny-b`) + side transitions (`sonny_run_start`, `sonny_run_stop`, `sonny_turn_side` in `sonny-a`, `allowMirror: true`) |

---

## 3. Shipped Packed Atlases (`web/public/game/overhaul/`)

All **68 shipped WebP files** (driving **204 deterministic clips**) are generated reproducibly by `cd web && bun run art:pack` and indexed in `web/game/render/atlasData.ts`.

| Atlas Key | Content-Hashed File | Dimensions (px) | Disk Weight | Decoded RGBA | Load Group |
|---|---|---:|---:|---:|---|
| `sonny-a` | `sonny-a.aabb8765.webp` | `1944 × 848` | ~277 KB | 6.3 MB | `Shared` |
| `sonny-b` | `sonny-b.b2b7983f.webp` | `2032 × 1152` | ~410 KB | 8.9 MB | `Shared` |
| `fx-shared` | `fx-shared.1824ab16.webp` | `2016 × 640` | ~270 KB | 4.9 MB | `Shared` |
| `hud-cards` | `hud-cards.355e0735.webp` | `1992 × 536` | ~88 KB | 4.1 MB | `Shared` |
| `post-grain` | `post-grain.784e7af1.webp` | `960 × 540` | ~524 KB | 2.0 MB | `Shared` |
| `bertie` | `bertie.90f71a1e.webp` | `2016 × 1176` | ~238 KB | 9.0 MB | `bertie` |
| `level1-actors` | `level1-actors.ce275f36.webp` | `1968 × 536` | ~182 KB | 4.0 MB | `bertie` |
| `level1-props` | `level1-props.8e3fc09c.webp` | `2048 × 592` | ~87 KB | 4.6 MB | `bertie` |
| `level1-bg-room-wall` | `level1-bg-room-wall.a1a0f0fb.webp` | `1920 × 640` | ~87 KB | 4.7 MB | `bertie` |
| `level1-bg-room-floor` | `level1-bg-room-floor.c1efc67f.webp` | `1920 × 480` | ~22 KB | 3.5 MB | `bertie` |
| `level1-bg-boss` | `level1-bg-boss.3d7b5f97.webp` | `1920 × 1080` | ~153 KB | 7.9 MB | `bertie` |
| `charlie` | `charlie.908919b6.webp` | `1976 × 1064` | ~336 KB | 8.0 MB | `charlie` |
| `level2-actors` | `level2-actors.2c247711.webp` | `1832 × 280` | ~100 KB | 2.0 MB | `charlie` |
| `level2-props` | `level2-props.8e6b47f3.webp` | `1896 × 408` | ~72 KB | 3.0 MB | `charlie` |
| `level2-bg-room-wall` | `level2-bg-room-wall.0e141680.webp` | `1920 × 640` | ~116 KB | 4.7 MB | `charlie` |
| `level2-bg-room-floor` | `level2-bg-room-floor.30640f94.webp` | `1920 × 480` | ~37 KB | 3.5 MB | `charlie` |
| `level2-bg-boss` | `level2-bg-boss.e2f613e6.webp` | `1920 × 1080` | ~155 KB | 7.9 MB | `charlie` |
| `desi` | `desi.1b4d1855.webp` | `1920 × 1368` | ~318 KB | 10.0 MB | `desi` |
| `level3-actors` | `level3-actors.fa293b14.webp` | `2040 × 520` | ~209 KB | 4.0 MB | `desi` |
| `level3-props` | `level3-props.0027eda7.webp` | `1328 × 312` | ~51 KB | 1.6 MB | `desi` |
| `level3-bg-room-wall` | `level3-bg-room-wall.d3603efa.webp` | `1920 × 640` | ~84 KB | 4.7 MB | `desi` |
| `level3-bg-room-floor` | `level3-bg-room-floor.c8d531e2.webp` | `1920 × 480` | ~46 KB | 3.5 MB | `desi` |
| `level3-bg-brick` | `level3-bg-brick.a00c9909.webp` | `640 × 180` | ~4 KB | 0.4 MB | `desi` |
| `level3-bg-boss` | `level3-bg-boss.8882f70a.webp` | `1920 × 1080` | ~135 KB | 7.9 MB | `desi` |
| `tippi` | `tippi.bc1f33fc.webp` | `2032 × 1096` | ~250 KB | 8.5 MB | `tippi` |
| `patron-actors` | `patron-actors.6bf1b920.webp` | `1680 × 280` | ~56 KB | 1.8 MB | `tippi + bessie` |
| `level4-props` | `level4-props.d0048b81.webp` | `1200 × 312` | ~50 KB | 1.4 MB | `tippi` |
| `level4-bg-room-wall` | `level4-bg-room-wall.8afcf2f4.webp` | `1920 × 640` | ~83 KB | 4.7 MB | `tippi` |
| `level4-bg-room-floor` | `level4-bg-room-floor.d1ab051d.webp` | `1920 × 480` | ~15 KB | 3.5 MB | `tippi` |
| `level4-bg-boss` | `level4-bg-boss.3dd7b5b2.webp` | `1920 × 1080` | ~95 KB | 7.9 MB | `tippi` |
| `bessie` | `bessie.42c4270b.webp` | `2000 × 1088` | ~219 KB | 8.3 MB | `bessie` |
| `level5-actors` | `level5-actors.864506f5.webp` | `2032 × 600` | ~136 KB | 4.7 MB | `bessie` |
| `level5-props` | `level5-props.987787d4.webp` | `1968 × 312` | ~89 KB | 2.3 MB | `bessie` |
| `level5-bg-room-wall` | `level5-bg-room-wall.f8fa3a37.webp` | `1920 × 640` | ~119 KB | 4.7 MB | `bessie` |
| `level5-bg-room-floor` | `level5-bg-room-floor.27262545.webp` | `1920 × 480` | ~18 KB | 3.5 MB | `bessie` |
| `level5-bg-boss` | `level5-bg-boss.c3bb174b.webp` | `1920 × 1080` | ~140 KB | 7.9 MB | `bessie` |
| `chase-actors` | `chase-actors.da9627c9.webp` | `1992 × 384` | ~102 KB | 2.9 MB | `chase` |
| `chase-bg-road` | `chase-bg-road.8760cd89.webp` | `1920 × 540` | ~9 KB | 4.0 MB | `chase` |
| `harry` | `harry.0f8822eb.webp` | `1968 × 1120` | ~314 KB | 8.4 MB | `harry` |
| `level7-actors` | `level7-actors.a5ddafde.webp` | `1936 × 280` | ~114 KB | 2.1 MB | `harry` |
| `level7-props` | `level7-props.277bd714.webp` | `1680 × 304` | ~61 KB | 1.9 MB | `harry` |
| `level7-bg-room-wall` | `level7-bg-room-wall.77b244e3.webp` | `1920 × 640` | ~132 KB | 4.7 MB | `harry` |
| `level7-bg-room-floor` | `level7-bg-room-floor.01b3b448.webp` | `1920 × 480` | ~11 KB | 3.5 MB | `harry` |
| `level7-bg-boss` | `level7-bg-boss.38c3e22d.webp` | `1920 × 1080` | ~169 KB | 7.9 MB | `harry` |
| `ivy` | `ivy.f93b9c43.webp` | `2000 × 1168` | ~351 KB | 8.9 MB | `ivy` |
| `level8-actors` | `level8-actors.e13bbbeb.webp` | `1944 × 568` | ~153 KB | 4.2 MB | `ivy` |
| `level8-props` | `level8-props.331ba1ca.webp` | `1576 × 304` | ~68 KB | 1.8 MB | `ivy` |
| `level8-bg-room-wall` | `level8-bg-room-wall.6d57bec2.webp` | `1920 × 640` | ~97 KB | 4.7 MB | `ivy` |
| `level8-bg-room-floor` | `level8-bg-room-floor.bfbd17a9.webp` | `1920 × 480` | ~22 KB | 3.5 MB | `ivy` |
| `level8-bg-boss` | `level8-bg-boss.30dc8c2e.webp` | `1920 × 1080` | ~176 KB | 7.9 MB | `ivy` |
| `kewpie` | `kewpie.fc7c84e8.webp` | `2040 × 752` | ~200 KB | 5.9 MB | `kewpie` |
| `kewpie-f2` | `kewpie-f2.ab8f5e9f.webp` | `1968 × 1072` | ~279 KB | 8.0 MB | `kewpie` |
| `level9-actors` | `level9-actors.65c6e56d.webp` | `1744 × 264` | ~95 KB | 1.8 MB | `kewpie` |
| `level9-props` | `level9-props.ae36be09.webp` | `1224 × 304` | ~57 KB | 1.4 MB | `kewpie` |
| `level9-bg-room-wall` | `level9-bg-room-wall.b710d8be.webp` | `1920 × 640` | ~102 KB | 4.7 MB | `kewpie` |
| `level9-bg-room-floor` | `level9-bg-room-floor.242a584a.webp` | `1920 × 480` | ~14 KB | 3.5 MB | `kewpie` |
| `level9-bg-boss` | `level9-bg-boss.55f67fef.webp` | `1920 × 1080` | ~206 KB | 7.9 MB | `kewpie` |
| `shell-title-bg` | `shell-title-bg.dea1056d.webp` | `1440 × 810` | ~66 KB | 4.4 MB | `Shared` |
| `shell-map-bg` | `shell-map-bg.2c69eceb.webp` | `1440 × 810` | ~139 KB | 4.4 MB | `Shared` |
| `lucy-actors` | `lucy-actors.1ba77280.webp` | `1576 × 280` | ~106 KB | 1.7 MB | `Shared` |
| `shell-ui` | `shell-ui.30ded797.webp` | `2040 × 272` | ~106 KB | 2.1 MB | `Shared` |
| `labyrinth-props` | `labyrinth-props.ee7b4357.webp` | `1960 × 488` | ~121 KB | 3.6 MB | `labyrinth` |
| `labyrinth-bg-mirror` | `labyrinth-bg-mirror.a1ecae0d.webp` | `1920 × 480` | ~53 KB | 3.5 MB | `labyrinth` |
| `labyrinth-bg-mask` | `labyrinth-bg-mask.ad231aef.webp` | `1920 × 480` | ~39 KB | 3.5 MB | `labyrinth` |
| `labyrinth-bg-red` | `labyrinth-bg-red.5923a60e.webp` | `1920 × 480` | ~77 KB | 3.5 MB | `labyrinth` |
| `labyrinth-bg-collection` | `labyrinth-bg-collection.712165d4.webp` | `1920 × 480` | ~67 KB | 3.5 MB | `labyrinth` |
| `labyrinth-bg-floor` | `labyrinth-bg-floor.982ddff7.webp` | `1920 × 480` | ~28 KB | 3.5 MB | `labyrinth` |
| `labyrinth-bg-dawn` | `labyrinth-bg-dawn.24387a92.webp` | `1920 × 1080` | ~94 KB | 7.9 MB | `labyrinth` |

### Per-Stage & LRU Budget Summary

| Stage | Overhaul Disk (Shared + Stage) | Legacy Disk (Core + Shared + Stage) | Total Active Stage Disk | Single-Stage RGBA | Budget Status |
|---|---:|---:|---:|---:|---|
| `bertie` (Level 1) | 2.78 MB | 0.36 MB | **3.14 MB** | 72.7 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `charlie` (Level 2) | 2.82 MB | 0.35 MB | **3.17 MB** | 68.0 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `desi` (Level 3) | 2.85 MB | 0.34 MB | **3.20 MB** | 71.1 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `tippi` (Level 4) | 2.56 MB | 0.34 MB | **2.91 MB** | 66.8 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `bessie` (Level 5) | 2.78 MB | 0.35 MB | **3.13 MB** | 72.1 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `chase` (Stage 6) | 2.13 MB | 0.34 MB | **2.47 MB** | 45.8 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `harry` (Level 7) | 2.81 MB | 0.34 MB | **3.15 MB** | 67.5 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `ivy` (Level 8) | 2.87 MB | 0.34 MB | **3.21 MB** | 70.0 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `kewpie` (Level 9) | 2.96 MB | 0.35 MB | **3.30 MB** | 72.1 MB | PASS (`< 6 MB` / `< 128 MB`) |
| `labyrinth` (Stage 10) | 2.49 MB | 0.34 MB | **2.83 MB** | 68.1 MB | PASS (`< 6 MB` / `< 128 MB`) |
| **All 10 Stages + Shell CDN Total** | **8.69 MB** (68 WebPs) | — | — | **Worst 2-stage LRU pair (`bertie+bessie`): 105.9 MB** | **22.1 MB RGBA headroom** |

---

## 4. Real-Time 3D Cinematic Fatalities (2026-12-16)

- **Renderer & Dependency:** Real-time WebGL 3D fatality director (`web/game/render/fatalityDirector.ts`) and Three.js renderer (`web/game/render/fatality3d.ts`) powered by `three@0.187.0` (**MIT License**; see `web/public/game/LICENSES.md`).
- **Disk Footprint:** **0 bytes** of new raster, `.glb`, or video files added under `web/public/game/`. All 8 canon boss 3D rigs (Bertie bear bartender, Charlie crab + mouse chef duo, Desi rooster landlord, Tippi cabaret raven, Bessie sleek black cat DJ, Harry spotted bulldog mechanic, Ivy spotted great-horned owl socialite, Kewpie pig bowling kingpin), Sonny's 3D rig + 8 boss-specific weapons, arterial ribbons, bone/viscera/blood `InstancedMesh` pools, procedural dark-studio PMREM environment map, and 2.39:1 letterbox/lens-blood/`FATALITY` stamp overlays are built 100% procedurally in TypeScript.
- **Asset Reuse:** Reuses existing shipped boss arena backdrops (`level1..9-bg-boss.*.webp`) projected onto a curved stage cyclorama when available, with a pure-procedural dark velvet/noir backdrop fallback.
- **WebGL Fallback:** Automatically falls back to a synchronized 6-shot 2D Canvas cinematic (`web/game/render/fatalities.ts`) driven by the same deterministic `evalFatalityTimeline()` timeline when WebGL is disabled or context is lost.

