# Art & Animation Overhaul Status (Vertical Slice → Full Campaign)

**Last updated:** 2026-12-13  
**Current Milestone:** Vertical Slice COMPLETE & SHIPPED (Sonny + Level 1 Bertie's Bustling Bubbles + Boss Bertie + Shared FX/HUD/Title Cards/Post Layer + `/play?gallery=1` + Live `version.json` stamp).

Everything still rendered with legacy canvas shapes or Phase 2/3a static cutouts is explicitly marked **NOT DONE** below. Nothing is silently left behind.

---

## 1. Completed in This Vertical Slice (DONE — Hand-Inked Raster, Drawn on Twos)

| Area | Status | What Shipped |
|---|---|---|
| **Animation & Atlas Engine** | **DONE** | Deterministic 60 Hz cel engine (`web/game/render/anim.ts`), content-hashed WebP manifest (`atlasData.ts`), sole-line pivot compositor with `allowMirror` text-protection & single `640×640` hit-flash scratch (`atlas.ts`), dedicated lazy `OverhaulLoader` (`overhaulAssets.ts`) with max-3 concurrency and zero pre-gate download. |
| **Sonny (All Room, Boss & Labyrinth Views)** | **DONE** | Hand-inked raster frames across `sonny-a` & `sonny-b`: front idle (4f breathe/blink, `allowMirror: false`), front walk (4f), rear walk (4f from `sonny-animation-sheet.jpeg`), side run (8-pose 16f stride on twos with footstep dust), 18f dodge/dash (crouch anticipation → 2 horizontal smear frames → snap-back + hollow dust ring), light punch (front/side/back, hit-frame tick 4), 32f heavy bowling swing (all 5 canonical sheet poses, hit-frame tick 13), towel catch/hold/throw, boss crouch/block, jump takeoff/apex/fall, landing squash, side shoot/throw with cycling 4-shape muzzle flash, hurt & KO. Used across **every** room, boss, fatality, down screen, and Below-Deck Labyrinth (including Mirror Room reflection). |
| **Level 1 (`Bertie's Bustling Bubbles`)** | **DONE** | 3-layer painted gouache backdrop: Layer 0 Room back wall (`HAPPY 1935` neon windows, blank clock dial with live animated hands, back bar, chandelier & neon glow), Layer 1 painted checkered floor + hand-inked props (tables, chairs, velvet booths, bar stools, palms, jazz stage curtain, puddle, glass shards, hotdog/pie pickups, mahogany bar front), animated Waitresses (8 poses), 4 seated animal patrons, 2f dancing couples, jazz horn & drummer, Layer 2 silhouetted corner parallax overlays + 3 drifting smoke wisps, and painted True Side-View Boss Arena. |
| **Boss 1 — Bertie** | **DONE** | Legacy static cutouts (`bertie-juggle.png`, `bertie-crossed.png`, `bertie-ears.png`) **100% removed from `STAGE_ASSETS.bertie` and all render modules**. Replaced at all 5 sites (Room bar lobber, Boss fight, Boss Card, `LAST CALL` trash-can fatality, Gallery) with `bertie` atlas: 4f arms-crossed idle/taunt, 4f juggle anticipation wind-up, fast throw + follow-through, low slide wind-up/throw + floor impact dust, hurt recoil, `"BERTIE'S STEAMED!"` flushed recoil + steam cloud bursts, KO wobble, and upside-down trash-can fatality sprite. |
| **Shared FX & 1935 Title Cards** | **DONE** | Pre-drawn raster frame sets (`fx-shared`, `hud-cards`): 4 rotating muzzle flash shapes, 2f hit starburst sparks, hollow dash dust ring, footstep/slam dust puffs, 3f enemy death explosion, 4f vibrant hot-pink perfect-parry starburst, enrage steam clouds, hand-inked Level 1 projectiles (champagne bottle, shaker, golden martini, silver tray, bowling ball), ornate Art Deco HUD plaque + golden martini HP pips, and Sonny-original flickering 1935 title cards (`"READY?"`, `"LAST CALL!"`, `"KNOCKOUT!"`). |
| **Global Celluloid Post Layer** | **DONE** | Single-pass pre-baked 4-frame `480×270` film grain + warm vignette + subtle edge flicker (`post-grain` + `postfx.ts`). Toggleable via `SETTINGS → FILM GRAIN`; `REDUCED FLASHING` enforces strictly 0 Hz static grain/vignette and disables all flicker/jitter. |
| **Live Version Stamp & Gallery** | **DONE** | Build-time `web/public/game/version.json` displayed bottom-left on Title screen (`build <shortSha>`); runtime-only zero-storage `/play?gallery=1` (3 pages + `←/→`, `SPACE`, `.` 60 Hz single-step, `G` grain toggle, plus `&strip=run` / `&strip=dash`). |

---

## 2. Still Legacy / NOT DONE (Next Thread Rollout: Levels 2–9 & Bosses 2–8)

The items below remain on their pre-overhaul Phase 2/3a visuals (canvas-path backdrops/props/enemies or static turnaround cutouts). Note that **Sonny**, **Shared FX**, **HUD Plaque/HP Pips**, **1935 Title Cards**, and the **Global Post Layer** already render in the new hand-inked overhaul style inside every one of these stages!

| Item | Status | Current Renderer | Exact Reference Plate(s) for Next Thread |
|---|---|---|---|
| **Level 2 — Charlie's Cantina Back Alley** (Room backdrop, props, Kitchen Rats enemies, Boss Charlie & Mouse Chef, Fatality #2) | **NOT DONE** | Legacy `backdrops.ts`, `props.ts`, `enemies.ts`, static `charlie-*.png` cutouts | `art/reference/charlie-turnaround.jpeg`, `art/reference/ensemble-characters.jpeg` (#2 kitchen rats) |
| **Level 3 — Desi's Penthouse Apartments** (Room backdrop, props, Nightwear Tenants enemies, Boss Desi, Fatality #3) | **NOT DONE** | Legacy `backdrops.ts`, `props.ts`, `enemies.ts`, static `desi-*.png` cutouts | `art/reference/desi-turnaround.jpeg`, `art/reference/ensemble-characters.jpeg` (#3 nightwear tenants) |
| **Level 4 — Tippi's Cabaret Theater** (Room backdrop, props, Cabaret Waitresses/Bouncers, Boss Tippi, Fatality #4) | **NOT DONE** | Legacy `backdrops.ts`, `props.ts`, `enemies.ts`, static `tippi-*.png` cutouts | `art/reference/tippi-turnaround.jpeg`, `art/reference/ensemble-characters.jpeg` (#1, #4, #5) |
| **Level 5 — Bessie's Bouncing Ballroom** (Room backdrop, props, Club Patrons/Bouncers, Boss Bessie DJ Booth, Fatality #5) | **NOT DONE** | Legacy `backdrops.ts`, `props.ts`, `enemies.ts`, static `bessie-*.png` cutouts | `art/reference/bessie-turnaround.jpeg`, `art/reference/ensemble-characters.jpeg` (#4, #5) |
| **Stage 6 — The Midnight Chase** (Overhead road/skyline layers, Sonny's 1935 getaway coupe, police sedans, Tow Truck boss obstacle) | **NOT DONE** | Legacy `chaseView.ts` procedural shapes | `art/reference/sonny-color-turnaround.jpeg`, `art/reference/harry-turnaround.jpeg` |
| **Level 7 — Harry's Chop-Shop** (Room backdrop, props, Hyena Mechanics, Boss Harry + overhead winch hook, Fatality #7) | **NOT DONE** | Legacy `backdrops.ts`, `props.ts`, `enemies.ts`, static `harry-*.png` cutouts | `art/reference/harry-turnaround.jpeg`, `art/reference/ensemble-characters.jpeg` (#6 hyena mechanics) |
| **Level 8 — Ivy's Dark Harbor Wharf** (Room backdrop, `IMPORTS` crates, Walrus/Seal Dock Workers, Boss Ivy, Fatality #8) | **NOT DONE** | Legacy `backdrops.ts`, `props.ts`, `enemies.ts`, static `ivy-*.png` cutouts | `art/reference/ivy-turnaround.jpeg`, `art/reference/ensemble-characters.jpeg` (#7 dock workers) |
| **Level 9 — Kewpie's Yacht & Engine Room** (Deck room backdrop, Sailor Penguins, Boss Kewpie Form 1 + Form 2 transform, Fatality #9) | **NOT DONE** | Legacy `backdrops.ts`, `props.ts`, `enemies.ts`, static `kewpie-*.png` cutouts | `art/reference/kewpie-turnaround.jpeg`, `art/reference/ensemble-characters.jpeg` (#8 sailor penguins) |
| **Stage 10 — Below-Deck Labyrinth & Dawn Ending** (4 labyrinth room backdrops/props, Lucy rescue sprites, Dawn deck painting) | **NOT DONE** *(Sonny uses new overhaul sprites)* | Legacy `labyrinthView.ts` & `screens.ts` | `art/reference/lucy-turnaround.jpeg`, `art/reference/sonny-color-turnaround.jpeg` |
| **Title Screen Hero, Intro Cutscene, World Map & Level Select Portraits** | **NOT DONE** *(Title has live `version.json` stamp & post layer)* | Legacy `screens.ts`, `worldMap.ts` | `art/reference/sonny-color-turnaround.jpeg`, `art/reference/lucy-turnaround.jpeg`, `art/reference/berties-bustling-bubbles-keyart.jpeg` |

---

## 3. Exact Next-Thread Handoff Instructions (Rollout Blueprint)

The core animation engine, lazy loader, chroma-key/island-segmentation packer, post layer, gallery, and verification harness are **already built and tested** — the next thread does not need to rebuild infrastructure:

1. **Batch Levels 2–5 first, then Stage 6 + Levels 7–10:**
   - Add new sheet jobs to `web/scripts/generate-overhaul-art.ts` using the canonical plates in the table above (keep concurrency = 1 against OpenRouter `google/gemini-3-pro-image-preview` to avoid `in_flight_budget_exhausted`).
   - Visually inspect every generated sheet before packing; re-roll any off-model uniform/silhouette immediately.
   - Add per-stage atlas groups (`charlie`, `desi`, `tippi`, `bessie`, `chase`, `harry`, `ivy`, `kewpie`, `labyrinth`) in `web/scripts/pack-overhaul.ts` -> `STAGE_OVERHAUL_KEYS[stageId]` so each level lazy-loads independently (`<= 2048×2048` per atlas, `< 6 MB` per active stage, `< 128 MB` decoded RGBA active simultaneously — add LRU stage eviction in `overhaulAssets.ts` once >3 stages have overhaul atlases).
2. **Wire Stage Renderers & Remove Legacy Cutouts Per Stage:**
   - Follow `web/game/render/level1Layer.ts` and `web/game/render/bertie.ts` as the exact template.
   - Remove each replaced boss's legacy `*-*.png` files from `STAGE_ASSETS[stageId]` in `web/game/engine/assets.ts` once its animated atlas ships.
3. **Verify Before Shipping Each Batch:**
   - Run `cd web && bun run check` (extend `overhaul.test.ts` to assert each new boss's legacy cutouts are removed).
   - Capture live Headless Chrome CDP before/after screenshots on `https://sonnys-shining.vercel.app/play?level=<id>` and verify `version.json` matches deployed HEAD.
   - After all levels/bosses are overhauled, hand off to **Phase 3b** (human playtest feel/difficulty tuning + Christmas Release Candidate under COUNCIL).
