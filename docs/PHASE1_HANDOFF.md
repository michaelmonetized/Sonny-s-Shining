# Phase 1 Handoff — Sonny's Shining (2026-12-11)

**Production:** https://sonnys-shining.vercel.app/play (marketing home `/` links to it)
**Commits:** 064b57d (slice) → 167412c (final-review fixes) on `main`
**Deploy:** `cd web && vercel deploy --prod --yes --scope hustle-launch` (project root dir is `.`, so deploy from `web/`; git-triggered builds from the repo root are not the deploy path).

## What shipped (Phase 1 = vertical slice)
- Level 1 **Bertie's Bustling Bubbles**: title → skippable intro (bubbles, 11:47) → straight-on front-facing room
  (3 waitress waves, tables maze with seated crowd, dancing couples, jazz trio, puddles/glass, Bertie lobbing
  bottles over the bar) → boss card → **true side-view Bertie fight** (juggle volley, shaker slide, glass fan with
  catchable gold glass, arms-crossed taunt window, enrage <50%) → FINISH HIM (→ → J) → **LAST CALL fatality**
  (trash can, ears poking out) or K.O. → results → "Next: Charlie's Cracking Cantina".
- Towel catch-and-return (perfect ≤6 f / good ≤15 f, late-press capped at good, hitstop on perfect), light/heavy,
  dodge i-frames, crouch-block; integer HP (6/segment), 3 lives, unlimited continues from checkpoint.
- Menus (title/controls/settings/pause/game over), localStorage save, WebAudio SFX + stride vamp, keyboard,
  gamepad, touch pad (stick → directions), auto-pause on blur/hidden, `?autoplay`, `?debug=hitboxes`.

## Art (canonical, art/reference/)
- Old Neon look is not used anywhere (branch `agent/launch-web-game` left untouched as deprecated).
- `web/scripts/cut-plates.ts` + `art/pipeline/cutouts.json`: transparent cutouts of every plate figure
  (all 8 bosses' two poses + ensemble already cut for Phase 2), props, plate hand-lettering.
- `web/scripts/build-wall.ts`: Bertie-free two-layer key-art wall (wall + bar front), clock hands live in code.
- Code rigs traced over the sheet: `web/game/render/sonny.ts` (front/back/side), `waitress.ts`, `crowd.ts`, `props.ts`.
- Visual checks without a browser: `bun scripts/sprite-sheet.ts out.png` (onion skin),
  `bun scripts/render-frames.ts outDir [seed]` (real renderer through the seeded bot).

## Checks
`cd web && bun run check` → lint (0 errors), `tsc --noEmit`, `bun test game` (36 pass incl. 20-seed bot
playthroughs, replay hash, fairness), `next build`.

## Next phase (Phase 2: all levels and bosses) — start in a NEW thread
1. Generalize `RoomState`/`BossDef` registry for Levels 2–8 (data under `web/game/data/levels|bosses`); each level
   needs a backdrop. Only Bertie's has key art; build other backdrops in code in the same ink/cel style
   (or from future plates) — no Neon-era art.
2. Boss patterns for Charlie, Desi, Tippi, Bessie, Harry, Ivy, Kewpie using the pre-cut `*-a/-b.png` cutouts.
3. Ensemble enemy rigs (kitchen rats, tenants, patrons, bouncers, mechanics, dockers, sailors) traced from
   `ensemble-characters.jpeg`; bonus chase (overhead) and labyrinth modes via the `Mode` pattern.
4. Ask a human for one playtest of `/play` (feel of towel windows, boss difficulty) — not possible in this loop.

## Known gaps / notes
- Final-review rounds were capped at 3: both reviewers' last must-fix lists were all applied in 167412c but not
  re-confirmed by them.
- `public/game/canon` ships ~6 MB including Phase 2 cutouts (only 18 assets load at runtime).
- Fonts: Bowlby One SC (logo/banners) and Patrick Hand SC (HUD); all other lettering is cut from the plates.
