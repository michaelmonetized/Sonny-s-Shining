# Art Provenance — Cuphead-Sheet Style & Animation Overhaul (Vertical Slice)

This document records the exact source, generation pipeline, reference plates, and packed output for every raster sprite sheet, backdrop, FX set, HUD asset, and post-processing texture shipped under `web/public/game/overhaul/`.

> **Copyright & Reference Hygiene:** The private 22-sheet Cuphead timing reference set (`~/Projects/_private-reference/sonnys-cuphead/`) was inspected locally for **animation timing, silhouette readability, smear spacing, and 1930s layout principles only**. Zero pixels, frames, characters, or text from those sheets were copied, traced, committed, or deployed. Every subject in `web/public/game/overhaul/` is Michael's original character/world design from `art/reference/*.jpeg`.

---

## 1. Production Pipeline Summary

1. **Direct Extraction from Canonical Hand-Inked Sheet (`web/scripts/extract-sonny-sheet.ts`):**
   - Extracted 12 original hand-inked poses from Rows 2 & 3 of `art/reference/sonny-animation-sheet.jpeg` (4 rear-walk frames, 3 side-run reference frames, and all 5 bowling swing frames) into an untracked working contact grid (`_overhaul-raw/sheet-ink/sonny-rows23-ink-grid.png`).
2. **Reference-Guided Multimodal Raster Generation (`web/scripts/generate-overhaul-art.ts`):**
   - Generated 18 batched sheets via **OpenRouter `google/gemini-3-pro-image-preview`** (multimodal image+text → image), always passing the matching canonical plate(s) from `art/reference/*.jpeg` as direct visual references so costumes, proportions, and palettes stayed strictly on-model.
   - All character, prop, HUD, and warm-FX sheets used solid `#FF00FF` pure magenta chroma key; the hot-pink parry burst sheet used solid `#00FF00` pure green chroma key so vibrant magenta/pink FX pixels stayed intact.
   - Every generated sheet was visually inspected before packing. One sheet (`bertie_idle_windup`) failed initial costume fidelity and was re-rolled once with `art/reference/bertie-turnaround.jpeg` + `bertie_attacks_reactions.png` as dual references until Bertie's canonical black pinstripe vest, bow tie, gold sleeve garters, and cream apron matched on all 8 poses.
3. **Segmentation, Chroma Key, Despill, Sole-Pivot & Atlas Packing (`web/scripts/pack-overhaul.ts`):**
   - Whole-sheet 8-connected component island segmentation (`sharp` raw pixel buffers) so wide smears and outstretched limbs are never clipped by rigid cell bounds.
   - Flood-filled chroma removal + 2-pixel spill suppression + alpha fringe cleanup.
   - Uniform retina scaling (`2×` logical targets, e.g., Sonny `refH = 290 px`, Bertie `refH = 440 px`, Waitress `refH = 260 px`), automatic shoe-sole baseline pivots (`pivotX = center`, `pivotY = bottom soles`), and shelf-packed content-hashed **WebP** atlases capped strictly at `<= 2048×2048` px per texture.
   - Pre-baked 4-frame `480×270` 1930s celluloid film-grain + radial vignette atlas (`post-grain`) directly in `pack-overhaul.ts` (zero runtime per-pixel grain synthesis).

---

## 2. Generated Source Sheets & Reference Plates

| Sheet ID | Source Reference Plate(s) | Generator / Model | Chroma | Output Role |
|---|---|---|---|---|
| `sonny_idles_walk_front` | `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny 4f front idle (breathe/blink) + 4f front walk |
| `sonny_rows23_colored` | `_overhaul-raw/sheet-ink/sonny-rows23-ink-grid.png` (from `art/reference/sonny-animation-sheet.jpeg`) + `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Colorized original 4f rear walk, 3f sheet run, & 5f heavy bowling swing |
| `sonny_run_side_8` | `art/reference/sonny-color-turnaround.jpeg` + `art/reference/sonny-animation-sheet.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny 8-pose side run stride (16f on twos) |
| `sonny_dash_combat_side` | `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny dash crouch/snap-back, 2f side light punch, side towel, side shoot/throw |
| `sonny_dash_smear_and_muzzle` | `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny 2× wide horizontal rubber-hose dash smears #1 & #2, 4th asymmetrical comic muzzle flash starburst, clean golden martini HUD pip |
| `sonny_front_actions` | `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny front punch windup/strike, front/back towel catch & hold, front heavy swing, front hurt, back punch |
| `sonny_boss_reactions` | `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny boss crouch/block, jump takeoff, apex curl, landing squash, side & back idles, side hurt, KO |
| `bertie_idle_windup` | `art/reference/bertie-turnaround.jpeg` + `bertie_attacks_reactions.png` (1 re-roll for uniform lock) | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Bertie 4f arms-crossed idle/taunt + 4f juggle anticipation wind-up |
| `bertie_attacks_reactions` | `art/reference/bertie-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Bertie fast throw, follow-through, low slide wind-up/throw, hurt recoil, steamed enrage, KO wobble, `LAST CALL` trash-can gag |
| `waitress_sheet` | `art/reference/ensemble-characters.jpeg` (#1) + `art/reference/berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Black-cat maid waitress idle, side/front walks, broom windup & sweep, tray-throw windup, hurt/KO |
| `level1_crowd_sheet` | `art/reference/berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | 4 seated animal patrons (wolf, cat flapper, bear, raccoon), 2f dancing couple, jazz horn & drummer |
| `level1_bg_room_wall` | `art/reference/berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted straight-on Level 1 Room back wall (blank clock dial + `"HAPPY 1935"` neon windows + back bar) + seamless checkered floor strip |
| `level1_bg_boss_arena` | `art/reference/berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | Opaque | Painted true side-view Level 1 Boss Arena (empty of characters, blank clock dial, warm checkered stage) |
| `level1_props_sheet` | `art/reference/berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Cocktail table, bentwood chairs, velvet booth, bar stool, palm planter, jazz stage curtain, puddle, broken glass, hotdog & cherry pie pickups |
| `level1_fg_and_barfront` | `art/reference/berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Mahogany bar counter front, dark silhouetted left & right foreground parallax overlays (Layer 2), 3 drifting speakeasy smoke wisps |
| `fx_muzzle_hit_dust` | `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | 4 distinct muzzle flash shapes, 2 hit starburst frames, hollow O-ring dash dust, billowing footstep/slam dust cloud |
| `fx_parry_green` | `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#00FF00` | 4-frame vibrant hot-pink/magenta perfect-parry starburst sequence |
| `fx_death_and_projectiles` | `art/reference/bertie-turnaround.jpeg` + `art/reference/sonny-color-turnaround.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | 3-frame enemy death explosion, enrage steam cloud, spinning champagne bottle, cocktail shaker, golden martini glass, serving tray, bowling ball |
| `hud_and_title_cards` | `art/reference/berties-bustling-bubbles-keyart.jpeg` | OpenRouter `google/gemini-3-pro-image-preview` | `#FF00FF` | Sonny-original 1935 hand-lettered `"READY?"`, `"LAST CALL!"`, and `"KNOCKOUT!"` title cards + ornate HUD plaque & martini HP pip |

---

## 3. Shipped Packed Atlases (`web/public/game/overhaul/`)

All 11 shipped WebP files are generated reproducibly by `cd web && bun run art:pack` and indexed in `web/game/render/atlasData.ts`.

| Atlas Key | Content-Hashed File | Dimensions (px) | Disk Weight | Decoded RGBA | Load Group |
|---|---|---:|---:|---:|---|
| `sonny-a` | `sonny-a.f3b67035.webp` | `1936 × 856` | ~356 KB | 6.3 MB | Shared |
| `sonny-b` | `sonny-b.865d0e1b.webp` | `2016 × 1152` | ~419 KB | 8.9 MB | Shared |
| `fx-shared` | `fx-shared.50be226e.webp` | `2008 × 640` | ~256 KB | 4.9 MB | Shared |
| `hud-cards` | `hud-cards.355e0735.webp` | `1992 × 536` | ~88 KB | 4.1 MB | Shared |
| `post-grain` | `post-grain.784e7af1.webp` | `960 × 540` | ~524 KB | 2.0 MB | Shared |
| `bertie` | `bertie.5cf03a66.webp` | `1872 × 1176` | ~237 KB | 8.4 MB | Stage 1 (`bertie`) |
| `level1-actors` | `level1-actors.ce275f36.webp` | `1968 × 536` | ~182 KB | 4.0 MB | Stage 1 (`bertie`) |
| `level1-props` | `level1-props.5c2d7d97.webp` | `2040 × 904` | ~113 KB | 7.0 MB | Stage 1 (`bertie`) |
| `level1-bg-room-wall` | `level1-bg-room-wall.a1a0f0fb.webp` | `1920 × 640` | ~87 KB | 4.7 MB | Stage 1 (`bertie`) |
| `level1-bg-room-floor` | `level1-bg-room-floor.c1efc67f.webp` | `1920 × 480` | ~22 KB | 3.5 MB | Stage 1 (`bertie`) |
| `level1-bg-boss` | `level1-bg-boss.3d7b5f97.webp` | `1920 × 1080` | ~153 KB | 7.9 MB | Stage 1 (`bertie`) |
| **TOTAL (Shared + Level 1)** | **11 WebP files** | **all ≤ 2048 px** | **2.38 MB** | **61.7 MB** | **Well below 6 MB / 128 MB caps** |
