# Sonny's Shining — Phase 2 Handoff

## Summary
Phase 2 delivers the complete **10-stage playable campaign** under `web/game/` (shipped at `https://sonnys-shining.vercel.app/play`):
- **All 8 Levels & 8 Bosses** with distinct straight-on front-facing isometric rooms (`FLOOR_SY = 0.55`), true side-view boss arenas, per-boss pattern blocks, and bespoke 3-panel comic-book Fatalities:
  1. **Bertie's Bustling Bubbles** (`bertie`) — Barroom, Waitresses, Bertie (`juggle`, `slide`, `fan`, `taunt`)
  2. **Charlie's Cracking Cantina** (`charlie`) — Back Alley, Kitchen Rats, Charlie (`juggle`, `charge`, `wave`, `taunt`)
  3. **Desi's Darling Dwellings** (`desi`) — Fire Escape, Angry Tenants, Desi (`juggle`, `swoop`, `rain`, `taunt`)
  4. **Tippi's Tantalizing Tango** (`tippi`) — Dance Studio, Club Patrons, Tippi (`juggle`, `swoop`, `fan`, `taunt`) — **unlocks the Ball Launcher (`BTN.SPECIAL = 4096`)**
  5. **Bessie's Bouncing Ballroom** (`bessie`) — Art Deco Club with `reducedFlashing`-safe gel lights (`<= 1.25 Hz` OFF, `0 Hz` static ON), Gorilla Bouncers & Patrons, Bessie (`juggle`, `wave`, `swoop`, `taunt`)
  6. **The Midnight Chase** (`chase`) — True 90° overhead 4-lane cab chase with `<= 2`-lane reachable open lanes (`< 45f` warning), Nitro/Wrench/Spare pickups, Ram i-frames (`18f < 120f` cooldown), 3 checkpoints with deterministic checkpoint-seeded traffic, and scripted 110f invulnerable Tow Truck T-bone
  7. **Harry's Holy Haulers** (`harry`) — Chop-Shop Hangar with sparking wire & oil hazards, Hyena Mechanics, Harry (`juggle`, `charge`, `hook`, `rain`, `taunt`)
  8. **Ivy's Illuminating Imports** (`ivy`) — Dark Harbor Wharf (`480x270` lightmap with always-readable telegraphs & eye glints), Walrus Dockers, Ivy (`juggle`, `swoop`, `rain`, `wave`, `taunt`)
  9. **Kewpie's Kicking Klipper** (`kewpie`) — Swaying 10-lane Yacht Bowling Deck, Sailor Penguins, **2-Form Kewpie** (HP clamp at 55% + 75f invulnerable tuxedo-rip transform + Form 2 attack sequence)
  10. **Below Deck Labyrinth & Dawn Ending** (`labyrinth` → `ending`) — 4 non-combat atmospheric rooms (`0.72×` walk, Mirror Room reflection, Trophy Room, Red Corridor, Stern Door) leading to the Dawn Ending & credits
- **World Map (`map`)**, **Level Select (`levelSelect`)**, **Ball Launcher** (anti-cheese charge honesty: no charge on boss off-taunt chip hits or bowling ball hits; pierces rooms, 24 dmg on bosses; snapshotted at checkpoints), **runtime-only `?level=` / `?unlock=all` / `?seed=`** dev/QA flags (never persisted to `localStorage`), and **Save v1 migration** (cleanly upgrades Phase 1 saves, clamps corrupt checkpoints, preserves unknown future keys in `extra`, and respects `prefers-reduced-motion`).
- **Art Pipeline & Lazy Asset Weight**:
  - Canonical plates in `art/reference/` remain sole source of truth (`ART-DIRECTION.md`); excluded `"Sonny & The Alley Cats"` plate never used; zero Neon-era art; zero `ctx.shadowBlur` / `ctx.filter`.
  - Pre-flipped text-bearing bosses (`desi-a.png`, `desi-b.png`, `harry-a.png`) via `web/scripts/prep-bosses.ts` with upright `DDD.` (lapels untouched) and tight `HARRY` name tape; runtime `flip === false` enforced by tests across all text-bearing cutouts (`desi-a/b`, `bessie-a`, `harry-a/b`, `kewpie-a`).
  - Border-sampled strict warm-parchment hole punching in `web/scripts/cut-plates.ts`; palette-quantized PNGs + `1440w` `keyart-full.jpg`; unused `keyart-wallsrc.jpg`, `prop-bottle2.png`, `prop-shaker2.png` deleted.
  - Total `web/public/game/canon/` weight cut from **6.3 MB → ~2.1 MB** (51 canonical files); **Gate `CORE_ASSETS` boot bundle is ~278 KB** (`keyart-full.jpg` + `letter-sonny.png`), with per-stage lazy loading (`createAssetLoader()` in `web/game/engine/assets.ts`), opportunistic prefetching, 10 s timeout cleanup, and `Cache-Control` headers in `web/next.config.ts`.
- **Phase 1 `167412c` & Final Diff Review Hardening**:
  - Single tagged `g.play` union, zero `LEVEL`/`BOSS` globals, `isPlayScene` single source of truth, shared `resolveCatch` resetting `inside = 0` outside radius, hardened reachable `>= 220 px` soft-lock enemy relocation with `30f` grace, per-bit `InputLatch` edge detection, dynamic `TouchUiState` button layout with automatic touch release on scene/pause/panel changes, 1.3× angular sectors on touch/gamepad/crouch, device-aware prompts for all finishers/menus/controls, Chase `FxSpace` rendering, and stricter ESLint determinism rules.

## Verification
- `cd web && bun run check`:
  - `eslint`: 0 errors (1 pre-existing warning in untouched `app/components/PreorderButton.tsx:49`)
  - `tsc --noEmit`: 0 errors
  - `bun test game`: **53/53 pass (3,162 expect() calls)** including a full 10-stage seeded bot campaign playthrough, 8-level BFS reachability & clearance, 8-boss structural & live avoidance fairness, Chase reachability & crash invulnerability, Labyrinth, Ball Launcher anti-cheese, Save v1 migration, `reducedFlashing` strobe test, `AssetLoader` unit tests, manifest integrity, and headless `assets = {}` render smoke across every scene/stage.
  - `next build`: clean production build (10 routes).
- Visual verification: all regenerated cutouts verified on dark-teal background and 25 rendered frames verified across Title, World Map, Level Select, Rooms 1–8, Bosses 1–8, Chase, and Labyrinth via `@napi-rs/canvas`.
- `publish/` untouched; no `.github/workflows` added.

## Next Phase (Phase 3 — Polish, Audio & Release Candidate)
Start Phase 3 in a **NEW thread** from this handoff:
1. **Human playtest & feel tuning**: evaluate towel-catch timing feel, Ball Launcher pacing, Chase handling, and difficulty curve across all 8 bosses (especially Charlie `charge`, Harry `hook`, Ivy `darkness`, Kewpie 2-form).
2. **Full period audio & voice/foley pass**: replace placeholder WebAudio stride/noir synth loops with richer 1930s big-band jazz arrangements, distinct boss stingers, Lucy giggle variations, and Foley SFX (or curated audio sprites with lazy loading).
3. **Polish & juice**: refine enemy hit reactions, animated cut-in flourishes on boss cards/fatalities, optional touch button size/opacity polish on iOS Safari & Android Chrome, and address non-blocking Phase 2 review nits (nested `settings.extra` forward-compat bag, extracting `logic/launcher.ts`, `checkpointForKind` helper).
4. **Christmas Release Candidate (`COUNCIL` review tier)**: final full-game QA pass, cross-browser check, and production launch before **Friday 2026-12-25 6:00am ET**.
