# Sonny's Shining — Phase 3 Part 1 Handoff

## Summary
Phase 3 Part 1 verifies and closes every Phase 2 final-diff verification target, replaces placeholder synth loops with a full **lazy-loaded period 1930s audio library**, delivers **combat polish, BossCard/Fatality flourishes, and iOS/Android mobile touch ergonomics**, and leaves human feel/difficulty tuning in a dedicated playtest checklist (`docs/PLAYTEST.md`) rather than guessed balance edits.

### 1. Phase 2 Verification Fixes (All 9 Targets Verified & Resolved)
1. **Cutout parchment holes & erases (`art/pipeline/cutouts.json`, `web/scripts/cut-plates.ts`):** Added `desi-b` elbow parchment hole seed (`[814, 300]`), tightened `ivy-a` right-side erase polygon to clear the remaining wooden crate sliver behind her dress, and stripped detached floor gears/bolts beneath `harry-a`'s boots. Rebuilt and visually verified on dark teal.
2. **`prep-bosses.ts` lapel & name-tape isolation (`web/scripts/prep-bosses.ts`):** Replaced `harry-a`'s raw bounding-box copy with a morphologically closed name-tape mask (`dilate 3 → largestComponent → fillHoles → erode 2`), local-neighbor navy coverall erase fill, and opaque-coverall-only upright stamping (eliminating the chest notch and stray diagonal ink line). Upgraded `desi-a`/`desi-b` monogram erase fill to local-neighbor teal sampling and letter-only upright stamping (lapels untouched).
3. **`build-wall.ts` right window (`web/scripts/build-wall.ts`):** Replaced the single visible horizontal patch seam with targeted glass replacement over the wolf patron's ears, clean bottom sill strip, smoke-free right vertical inner frame restoration, corner join, and cel smoke finish.
4. **`InputLatch` & unified multi-source alias tracking (`web/game/core/input.ts`, `web/game/engine/devices.ts`):** `InputLatch.releaseAll()` now clears `pressedLatch`, `releasedLatch`, `tapped`, `down`, and axes. Added `DeviceSourceTracker` unifying keyboard aliases, mouse buttons, and polled gamepads into one held bitmask with `devices.releaseAll()` synced across `blur`, `visibilitychange`, and `host.ts` pause/scene swaps (suppressing physically held gamepad bits until released to prevent phantom presses).
5. **Touch-button release (`web/game/engine/touchController.ts`, `web/app/play/PlayClient.tsx`):** Extracted DOM-free `TouchController` isolating stick release (`stickUp`) from held action buttons (`TOWEL`, `BRAKE`), guarding against secondary stick fingers, tracking all touch buttons including `BTN.PAUSE` by `pointerId`, resolving shared `BTN.DOWN` (stick vs Chase `BRAKE`) via unified bitmask diffs, and handling `pointercancel` / `lostpointercapture` / `onContextMenu`.
6. **Chase `FxSpace` (`web/game/engine/host.ts`, `web/game/render/chaseView.ts`, `web/game/render/fx.ts`):** Verified end-to-end and locked down with unit + render tests.
7. **`?unlock=all` save isolation (`web/game/logic/game.ts`):** Verified and tested across full Tippi clear (Ball Launcher runtime unlock), Bonus Chase clear, and Below-Deck Labyrinth → Dawn Ending completion (`saveDirty === false`, serialized save byte-for-byte unchanged).
8. **HUD / Map / BossCard layout & `<= 3 Hz` accessibility (`web/game/render/mapView.ts`, `hud.ts`, `bossView.ts`, `roomView.ts`, `chaseView.ts`):** Moved World Map moon to `(1340, 126)` (clear of `x = 1460` seam), flipped Lucy + `"♪"` note to the left of eastern stops (`cur.mapX > 1520`) clamped clear of `NEXT STOP`, moved HUD combo to `y = extra ? 182 : 148` with `maxWidth: 396`, and slowed invulnerability blink from `7.5 Hz` (`time / 4`) to `2.5 Hz` (`time / 12`, strictly `<= 3 Hz`, static `0.65` alpha when `reducedFlashing` is ON).
9. **Phase 2 maintenance nits & tests:** Added flattened nested `settings.extra` forward-compatibility bag in `web/game/logic/save.ts`, extracted `checkpointForKind(kind)` (preserving `"boss"` checkpoints on `"level"` stages), extracted `web/game/logic/launcher.ts` (decoupling `boss.ts` from `room.ts`), restricted `AudioContext`/`webkitAudioContext` in `web/eslint.config.mjs` sim globals, and added Kewpie Form 1→2 deterministic boss replay test explicitly asserting `boss.form === 1`.

### 2. Period 1930s Lazy-Loaded Audio System
- **42 original in-repo DSP audio assets** (`web/public/game/audio/*.mp3`, **1.36 MB total**) reproducibly built via `cd web && bun run audio:build` (`web/scripts/build-audio.ts`, piped directly to `ffmpeg` `libmp3lame` 48 kHz mono 64 kbps with `-write_xing 1 -map_metadata -1 -id3v2_version 0 -bitexact`, zero scratch WAVs):
  - **12 seamless 1930s music loops** (`music-title`, `music-bertie`..`music-kewpie`, `music-chase`, `music-labyrinth`, `music-ending`) rendered with 2-pass reverb tail-wrap + **100 ms circular pre-roll/post-roll** and clamped `loopStart`/`loopEnd` for cross-browser gapless looping across Chrome, Firefox, and Safari.
  - **8 distinct Boss Entrance Stingers** (`stinger-bertie`..`stinger-kewpie`) triggered once on active `bossCard` entry and stopped immediately on exit.
  - **4 multi-formant Lucy Giggle variations** (`lucy-giggle-1..4.mp3`) cycling with zero back-to-back repeats.
  - **18 period Foley SFX** (`sfx-*.mp3`) covering punches, towel whip snaps, perfect/good catches, multi-shard glass shatters, bowling launcher fire & pin scatter, boss impacts, cartoon slide-whistle slips/KOs, cab klaxon crashes, steam hiss, tuxedo-rip transform, and fatality fanfare.
- **Licensing (`web/public/game/audio/LICENSES.md`):** 100% original compositions & procedural DSP syntheses owned by Michael C. Hurley; zero copyrighted standards or third-party samples.
- **Lazy-loading & runtime hardening (`web/game/engine/audio.ts`, `audioManifest.ts`, `host.ts`, `next.config.ts`):**
  - **0 KB fetched before start gate** (`CORE_ASSETS` untouched at ~278 KB); ~112 KB shared SFX+giggles loaded post-gate; ~80–138 KB per stage lazy-loaded/prefetched via prioritized concurrency-limited queue (max 3 in-flight).
  - 10 s `AbortController` timeouts, `!res.ok` checks, retry cap + 15 s cooldown, post-`await` context/dispose guards, 4-stage LRU `AudioBuffer` eviction protecting active & pinned buffers, master `DynamicsCompressorNode` limiter, 35 ms per-SFX cooldown, 18-voice cap, Firefox-safe linear gain ramps, iOS `"interrupted"`/`onstatechange` reconciliation, `document.hidden`/`pagehide` silence across all 14 scenes, zero-silence synth fallback, and `/game/audio/:path*` `Cache-Control` headers.

### 3. Polish, Juice & Mobile Touch Controls
- **Hit reactions (`render/enemies.ts`, `waitress.ts`, `roomView.ts`, `bossView.ts`, `fx.ts`):** Rubber-hose impact squash-and-stretch, directional recoil jitter/lean, orbiting hurt stars above tall headgear (`y = 438`) + sweat drops across all 8 enemy classes (including Waitresses and Patron gold X-eyes), additive clamped boss hit recoil, comic inked impact `"ring"` particles, and Kewpie tuxedo-rip confetti bursts.
- **Boss-card & Fatality flourishes (`render/screens.ts`, `render/fatalities.ts`, `host.ts`):** Boxing-poster diagonal speed stripes, `"STAGE N · MAIN EVENT"` badge, capped `easeOutBack` slide (`<= 24px` overshoot), name starburst stamp, elastic Fatality panel cut-in transforms (clip + border together), radial comic action lines, theatrical finale ribbon banner (`maxWidth: 1660`), and fixed-step edge-triggered panel audio cues (all static/non-strobing when `reducedFlashing` is ON).
- **Mobile touch controls (`web/app/play/page.tsx`, `PlayClient.tsx`, `play.css`):** `viewportFit: "cover"`, `env(safe-area-inset-*)`, top-center safe-area utility cluster (`❚❚`, `PAD / PAD S / PAD+` preset persisted safely via `useEffect` + `try/catch` `sessionStorage`, feature-detected toggling `⛶` hidden on iPhone Safari), center-anchored virtual stick with `▲ ▼ ◄ ►` chevrons & dynamic measured radius, pointer-driven `.pressed` feedback, `clamp()` responsive targets (`>= 48px`), and portrait `.rotate-hint` clear of controls.

### 4. Human Playtest Checklist (`docs/PLAYTEST.md`)
- Documented all current difficulty/feel constants and QA URLs (`?level=`, `?unlock=all`, `?seed=`, `?debug=hitboxes`) for Michael's hands-on playtest — zero gameplay balance numbers were altered.

## Verification
- `cd web && bun run check`:
  - `eslint`: 0 errors (1 pre-existing warning in untouched `app/components/PreorderButton.tsx:49`)
  - `tsc --noEmit`: 0 errors
  - `bun test game`: **66/66 pass (3,611 expect() calls)** across 5 test files (`core`, `logic`, `sim`, `phase2`, `phase3`)
  - `next build`: clean production build (10 routes)
- Visual verification: inspected updated cutouts (`desi-a`, `desi-b`, `harry-a`, `ivy-a`), `wall-room.jpg`, World Map (`kewpie`), Room HUD + hit reactions, BossCard flourish, and Fatality cut-in flourish via `@napi-rs/canvas`.
- `publish/` untouched; no `.github/workflows` added; `gitleaks git --staged --redact` clean.

## Next Phase (Phase 3 Part 2 — Playtest Tuning & Christmas Release Candidate)
Start the next thread from this handoff and `docs/PLAYTEST.md`:
1. Apply any difficulty/feel/audio/touch tuning adjustments from Michael's `docs/PLAYTEST.md` feedback.
2. Run cross-browser final QA (desktop Chrome/Safari/Firefox + iOS Safari + Android Chrome) and performance/memory verification.
3. Run the **Christmas Release Candidate** under **`COUNCIL`** review tier before **Friday 2026-12-25 6:00am ET**.
