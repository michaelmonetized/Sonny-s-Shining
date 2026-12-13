# Sonny's Shining — Phase 3 Part 1 Plan (Rev 2 — Post Plan Review Round 1)

**OPUS_LIMITED** — Plan & final diff reviews run with **4 Gemini 4 Neon extra** reviewers (proceed at 3/4), zero Opus subagents.
**Base commit:** `0569cb6` (`origin/main`).
**Hard constraints:** `art/reference/` is canonical; straight-on front-facing isometric rooms, side-view bosses, 90° overhead Chase; never use `"Sonny & The Alley Cats"` or Neon-era art; zero `ctx.shadowBlur`/`ctx.filter`; `<= 3 Hz` flash/blink cap when `reducedFlashing` is OFF and `0 Hz` static when ON; never touch `publish/`; no `.github/workflows`; do **not** guess gameplay difficulty/feel balance numbers (document tuning knobs in `docs/PLAYTEST.md` for Michael's playtest).

---

## 1. Phase 2 Verification Audit & Concrete Fixes

Every one of the 9 unconfirmed Phase 2 post-round fixes was inspected in code and visually via rendered cutouts/frames:

| # | Area | Audit Result | Concrete Fix |
|---|------|-------------|--------------|
| 1 | Cutout parchment holes / erases (`art/pipeline/cutouts.json`, `web/scripts/cut-plates.ts`) | **Defects found:** `desi-b.png` has a warm-parchment triangle trapped inside his bent elbow; `ivy-a.png` has a wooden crate sliver behind her lower-right skirt; `harry-a.png` has floor bolts/gears below his boots; `desi-a.png` has a stray floor tick behind his robe. | Add `desi-b` elbow hole seed, tighten `ivy-a` right-side erase polygon, add bottom floor erase strips for `harry-a` and `desi-a`, re-run `bun run art:cut`, and visually inspect all updated cutouts on dark teal. |
| 2 | `prep-bosses.ts` lapel / name-tape isolation | **Defects found:** `harry-a.png` copies an unmasked axis-aligned bounding box around `HARRY` (rectangular navy/alpha notch + stray diagonal ink line); `desi-a.png` leaves a faint flat-teal blotch over the shaded fold under erased mirrored letters. | For `harry-a`: close/dilate the cream tape mask by 2px (so dark `HARRY` letters touching the ink border never split the component), select the largest closed tape mask, erase the mirrored region using **local neighbor coverall navy sampling**, and stamp upright ONLY masked tape pixels where `flipped[di + 3] > 200` (opaque coverall interior). For `desi-a`/`desi-b`: use **local neighbor teal sampling** for erasing mirrored interior monogram letters, and stamp ONLY `letters` (not `eraseHalo`, preserving exact plate lettering with lapels untouched). |
| 3 | `build-wall.ts` right window | **Defect found:** `copy(1560, 544, 84, 52, 1784, 544)` leaves a visible horizontal patch seam at `y=544`, clips the curling smoke, and erases the lower right inner window frame (`x~1850..1868`). | Replace single rectangle copy with: (a) clean sill strip (`y=576..598`) stopping before the right vertical frame, (b) clean right vertical inner frame copied from above (`y=460..520` → `y=540..596`), and (c) seamless glass + cel smoke continuation covering only the wolf patron's ears/head. |
| 4 | `InputLatch` (`web/game/core/input.ts`) & unified source tracking (`web/game/engine/devices.ts`) | **Defects found:** `InputLatch.releaseAll()` leaves `pressedLatch` and `tapped` set (allowing ghost taps across pause/blur/scene transitions). `devices.ts` also drops shared buttons when one alias key (`KeyW` vs `ArrowUp`, `Space` vs `ShiftLeft`, LMB vs `KeyJ`, gamepad vs keyboard) is released while another is still held. | Clear `pressedLatch = 0`, `releasedLatch = 0`, `tapped = 0`, `down = 0`, `axisX = 0`, `axisY = 0` inside `InputLatch.releaseAll()`. In `devices.ts`, track keyboard/mouse active sources in a unified map alongside polled gamepad mask, compute one combined held bitmask, emit `latch.press`/`latch.release` strictly on bit transitions, keep `if (!e.repeat)` on `keydown`, and expose `devices.releaseAll()` called by `onBlur`, `onVis`, and `host.ts` (pause/scene swaps) so source trackers never desync. |
| 5 | Touch-button release (`web/app/play/PlayClient.tsx` + pure `web/game/engine/touchController.ts`) | **Defects found:** (a) Stick `onPointerUp`/`onPointerCancel` calls `releaseAllTouch()`, cancelling held `TOWEL`/`BRAKE` whenever the player lifts their movement thumb. (b) Missing per-pointer ID checks, `onLostPointerCapture`, and `BTN.PAUSE` cleanup. (c) Chase stick `BTN.DOWN` and `BRAKE` (`BTN.DOWN`) cancel each other. | Extract a DOM-free testable `TouchController` (`web/game/engine/touchController.ts`) managing: (a) single active `stick` pointer (ignores secondary pointers while active; center-anchored so chevron taps work in menus; dynamic `radius = Math.max(32, el.clientWidth * 0.4)`; `releaseStick(pointerId)` releases ONLY stick dirs/axis); (b) `Map<number, { id: string; bits: number }>` for all buttons including `BTN.PAUSE`; (c) unified `nextMask = stickDirs | union(activeBtnBits)` diffed against `prevMask` (`press(added)` / `release(removed)`), plus `host.press(0)` on stick `pointerDown` for gate dismissal. Handle `pointerup`, `pointercancel`, `lostpointercapture`, wrap `setPointerCapture` in `try/catch`, and add `onContextMenu={(e) => e.preventDefault()}` on `.pad`. |
| 6 | Chase `FxSpace` | **Verified working:** `host.ts` uses `space = "chase"`, `chase.ts` emits screen coords, `chaseView.ts` renders `"chase"` FX. | Add unit test verifying Chase events populate `"chase"`-space FX particles and render cleanly via `drawChase`. |
| 7 | `?unlock=all` save isolation | **Verified working in code** (`canPersistProgress` guards checkpoints, boss reach, stage clear, campaign clear; `newRun` preserves `runtimeUnlockAll`). **Test gap:** only `startBoss` was tested. | Add test clearing Tippi (Launcher unlock), Chase, and full Labyrinth → Dawn Ending under `unlockAll: true`, asserting `g.saveDirty === false` and byte-for-byte unchanged `serializeSave(g.save)`. |
| 8 | HUD / Map / BossCard layout + 7.5 Hz invuln blink audit | **Defects found:** (a) On `mapView.ts`, moon at `x=1680` & Lucy overlap `LABYRINTH` on late stages; moving moon to `x=1480` would straddle the `x=1460` sky/harbor seam. (b) `hud.ts` combo text touches SCORE panel bottom border and lacks `maxWidth`. (c) Existing invulnerability blink (`Math.floor(time / 4) % 2` = 7.5 Hz) exceeds the 3 Hz accessibility cap in `bossView.ts`, `roomView.ts`, `chaseView.ts`. | (a) Place moon cleanly in the night sky at `(1340, 126)`; position Lucy at `±84px` (flipped left when `cur.mapX > 1520` along with her `"♪"` note at `lx - 36` vs `lx + 36`) and clamp `ly` to `[240, 845]` clear of `NEXT STOP` (`y=888`) and labels. (b) Shift combo text to `y = extra ? 182 : 148` with `maxWidth: 396`. (c) Slow invuln blink to `Math.floor(time / 12) % 2 === 0` (2.5 Hz, strictly `<= 3 Hz`, static `0.65` alpha when `reducedFlashing` ON) across `bossView.ts`, `roomView.ts`, `chaseView.ts`. |
| 9 | Boss replay / `writeSave` tests + Phase 2 nits | **Verified present** (`sim.test.ts` boss replay, `logic.test.ts` `writeSave`). Three Phase 2 handoff nits + ESLint audio globals remain. | Add nested `settings.extra` forward-compat bag in `save.ts` flattened in `serializeSave()` (`{ ...settingsExtra, ...knownSettings }`), extract `web/game/logic/launcher.ts` (breaking `boss.ts → room.ts`), extract `checkpointForKind(kind)` (keeping `"boss"` valid on `"level"` stages in `parseSave`), add `"AudioContext"`/`"webkitAudioContext"` to `web/eslint.config.mjs` sim `no-restricted-globals`, and add Kewpie Form 1→2 deterministic replay test asserting `boss.form === 1`. |

---

## 2. Period 1930s Audio System (Lazy-Loaded, In-Repo Code-Generated)

### Synthesis Pipeline, Gapless Looping & Licensing
- **Deterministic generator:** `web/scripts/build-audio.ts` (run via `bun run audio:build`) synthesizes 100% original 1930s compositions and Foley at **48 kHz mono** using deterministic per-ID seeded PRNG (zero `Math.random()`), 25 Hz DC-blocking high-pass filter, `-1.8 dBFS` soft-limited headroom (no inter-sample MP3 clipping), and 4 ms cosine fades on all one-shots.
- **Zero-scratch piping & codec:** Streams raw Float32/PCM directly to `ffmpeg` via stdin (fails fast if `ffmpeg` is absent; zero temporary `.wav` files in repo) and encodes **64–80 kbps mono 48 kHz MP3** with `-write_xing 1 -map_metadata -1 -id3v2_version 0 -bitexact` (authentic 1930s optical-film mono; cuts both repo size ~25–33% and mobile WebAudio PCM RAM in half!).
- **Cross-browser gapless MP3 loops:** All 12 music loops are rendered via 2-pass tail-wrapped PCM with a **100 ms circular pre-roll and post-roll** (`[end - 0.1s | loop L | start + 0.1s]`). Runtime playback starts at `offset = 0.1`, sets `loopStart = 0.1`, and `loopEnd = Math.min(buf.duration, 0.1 + L)` (clamped strictly `0 <= loopStart < loopEnd <= buf.duration` with `loopEnd > loopStart + 0.1`). Because 100 ms exceeds all browser LAME delay variations (Chrome vs Safari vs Firefox), the loop point ALWAYS falls inside identical periodic signal with zero click or gap.
- **Single source of truth manifest (`web/game/engine/audioManifest.ts`):** Defines all 42 `AudioId` entries (12 music loops with exact `loopStart`/`loopDuration`, 8 boss stingers typed `Partial<Record<StageId, AudioId>>`, 4 Lucy giggles, 18 Foley SFX) and byte-budget helpers.
- **Licensing (`web/public/game/audio/LICENSES.md`):** Explicitly affirms all melodies, harmonies, arrangements, and Foley are **100% original compositions synthesized in-repo** by `web/scripts/build-audio.ts` (zero copyrighted 1930s standards transcribed, zero third-party samples, impulse responses, or soundfonts; `ffmpeg`/`libmp3lame` used strictly as codec).
- **HTTP caching:** Add `/game/audio/:path*` `Cache-Control: public, max-age=86400, stale-while-revalidate=604800` in `web/next.config.ts`.

### Lazy-Loading Budget & Runtime Engine (`web/game/engine/audio.ts`)
- **0 KB fetched before the click/tap start gate** (`CORE_ASSETS` untouched at ~278 KB).
- **Prioritized concurrency-limited loader (max 3 in-flight):** Priority `0` (active music & boss stinger) > `1` (core SFX + 4 Lucy giggles, ~140–180 KB total) > `2` (stage music/stinger prefetch, ~85–130 KB per stage). Never blocks `stageLoading` or gameplay.
- **Fetch/decode & memory hardening:**
  - Injectable `AudioOptions` (`fetchImpl`, `createAudioContext`, `timeoutMs = 10_000`) mirroring `createAssetLoader` for deterministic headless unit tests.
  - Check `if (!res.ok) throw ...` before `res.arrayBuffer()`.
  - Per-fetch `AbortController` + 10 s timeout + **retry cap (max 2 attempts) & 15 s cooldown** per failed clip ID (zero fetch storms on 404/offline).
  - Guard **every `await` boundary** (`fetch`, `arrayBuffer`, `decodeAudioData`) with `disposed || this.ctx !== targetCtx || targetCtx.state === "closed"`; swallow `AbortError` and non-Error WebKit rejections cleanly with zero unhandled promise rejections.
  - **Decoded `AudioBuffer` LRU cap:** Pin core SFX + `music-title`; evict decoded stage music/stingers beyond the **4 most-recently-used stages** (keeps iOS Safari WebAudio PCM RAM under ~15 MB; evicted files re-decode quickly from browser HTTP cache).
  - `audio.close()` sets `disposed = true`, aborts all in-flight fetches, clears timers, stops/disconnects all active nodes, clears cache, and closes `AudioContext`.
- **iOS Safari unlock, background-tab silence & Firefox-safe mixing:**
  - `host.ts`: suspend/silence music on `document.hidden` AND `pagehide` across **ALL** scenes (not just `isPlayScene`), resuming cleanly when visible + `!gate`.
  - `audio.ts`: attach `ctx.onstatechange` and reconcile desired music playback inside `resume().then()` and `onstatechange` whenever `ctx.state === "running"` (handles iOS `"interrupted"` and `touchend`/`click` deferred unlock). Never start `AudioBufferSourceNode` while suspended.
  - Gentle `DynamicsCompressorNode` limiter on `master` (protects combined music + SFX from clipping).
  - Per-SFX **35 ms retrigger cooldown**, **18-voice polyphony cap**, subtle `±3%` playbackRate variation on combat impacts, node `.disconnect()` in `onended`.
  - **Firefox-safe gain ramps:** Always use `cancelScheduledValues(t)` + `setValueAtTime(param.value, t)` + `linearRampToValueAtTime(target, t + fade)` (never `exponentialRampToValueAtTime(0)` or `cancelAndHoldAtTime`).
  - **Zero-silence fallback:** Procedural WebAudio synth includes `title` and `ending` grooves in addition to all 10 stages, and halts synth lookahead scheduling the moment the decoded MP3 loop crossfades in.
- **Exhaustive `Scene` → Audio routing (`audio.setScene(scene, stageId, { paused, loading, hidden })`):**
  - `hidden || paused || loading || scene === "gameover" || scene === "down"` → silence/fade out music; stop active stinger if hidden/gameover.
  - `title | levelSelect | map` → `music-title`
  - `intro | room | results` → `music-${stageId}` (for `chase`→`music-chase`, `labyrinth`→`music-labyrinth`)
  - `bossCard` → stop music, trigger `STINGER_BY_STAGE[stageId]` **once** on transition into active `scene === "bossCard" && !loading && !paused && !hidden` (fixes `CONTINUE: <BOSS> BOSS` during `stageLoading`), guarded by monotonic `stingerToken` and stopped cleanly when leaving `bossCard`.
  - `boss` → `music-${stageId}` (subtle `playbackRate = 1.02`, preserving pitch match with stinger).
  - `chase` → `music-chase`
  - `labyrinth` → `music-labyrinth`
  - `ending` → `music-ending`
  - `finisher` → stop loop; panel-reveal cues (`g.sf === 120`, `250`, `330` when `g.result === "fatal"`) fire strictly **inside the fixed-step loop** in `host.ts` (edge-triggered on `!g.paused`, never in rAF).
  - `giggle` event cycles through all 4 Lucy giggles without repeating back-to-back.

---

## 3. Polish & Juice

### 3.1 Enemy & Boss Hit Reactions
- **Enemies (`render/roomView.ts`, `render/enemies.ts`, `render/waitress.ts`):**
  - Pass hit-reaction state (`hitFlash`, `recoilDir`) to BOTH `drawEnemy` and `drawWaitress` so Waitresses and all 7 other enemy classes share crisp rubber-hose squash-and-stretch (`sx = 1 + pulse * 0.16`, `sy = 1 - pulse * 0.14`), micro-recoil shake, and hurt sweat-drop/dizzy-star accents placed above tall headgear (`y = 438` in local coords).
  - Add hurt-eye expression for `patron` (`enemies.ts:255-259` currently bypasses `hurt`).
- **Bosses (`render/bossView.ts`):**
  - Clamp `const flashFrac = Math.min(1, b.flash / 8)` and apply recoil `squash` (+`0.08 * flashFrac`) and `lean` (+`0.06 * flashFrac`) **additively** so telegraph/dazed leans stay intact.
  - Emit celebratory tuxedo-rip confetti burst on Kewpie's `transform` event in `fx.ts`.
- **Combat FX (`render/fx.ts`):**
  - Add `"ring"` (flat-cel expanding comic impact ring with `#0d0a07` ink outline) on heavy `hit`, `bossHit`, `perfect` `catch`, `launcher`, and `crash`, strictly inside `MAX_FX_PARTS = 160` and zero strobe under `reducedFlashing`.

### 3.2 Boss-Card & Fatality Cut-In Flourishes
- **Boss Card (`render/screens.ts`):**
  - 1930s boxing-poster diagonal speed-stripes behind boss cutout (low-contrast & **static** when `reducedFlashing` is ON), `"STAGE N · MAIN EVENT"` badge using `getStage(g.stageIndex).index + 1`, elastic `easeOutBack` slide capped at `<= 24px` overshoot (never crowds `x = 920` text), comic starburst stamp behind boss lettering (frames 12–28), and staggered opacity reveals settled by frame 45.
- **Fatalities (`render/fatalities.ts`):**
  - Elastic cut-in slide/scale transform applied cleanly to **both** the panel clip rect AND its `#f3e6c8` `strokeRect` border at `f = 0, 120, 250` (instant/subtle when `reducedFlashing` is ON), radial comic action lines inside peak impact panels (static under `reducedFlashing`), and an animated theatrical ribbon/stamp pop for `"FATALITY · <NAME>"` with `maxWidth: 1760`.

### 3.3 Mobile Touch Controls Polish (`web/app/play/page.tsx`, `PlayClient.tsx`, `play.css`)
- Export `viewportFit: "cover"` in `export const viewport: Viewport` (`web/app/play/page.tsx`).
- Use `env(safe-area-inset-*)` on all touch clusters; place utility buttons (`Pause`, `Pad Preset`, and feature-detected toggling `Fullscreen`, hidden on iPhone Safari where unsupported) **top-center** in the clear gap between Sonny HUD (`x <= 404`) and SCORE HUD (`x >= 1500`), all `>= 44px`.
- Responsive `clamp()` button sizing (`>= 48px` min even in `Compact`), translucent idle opacity (`0.78`) rising to `0.98` + `.pressed` scale `0.92` driven by active pointer state (`-webkit-tap-highlight-color: transparent`).
- Center-anchored virtual stick with `▲ ▼ ◄ ►` chevrons (supports both menu taps and drags) and dynamic measured radius.
- Touch-only Pad Preset cycle (`Standard / Compact / High-Vis`), hydrated inside `useEffect` with `try/catch`-wrapped `sessionStorage`.
- Reposition portrait `.rotate-hint` to centered pill (`top: 12vh`) so it never collides with bottom `.pad-stick`/`.pad-buttons`.

---

## 4. Playtest Checklist & Handoff (Zero Guessed Balance Changes)
- Create **`docs/PLAYTEST.md`** for Michael: QA URLs (`?level=`, `?unlock=all`, `?seed=`, `?debug=hitboxes`), exact current numeric constants from `difficulty.ts`/`bosses/*.ts`, targeted feel questions (towel windows, Launcher pacing, Chase handling, all 8 bosses especially Charlie/Harry/Ivy/Kewpie, 1930s audio mix, real iOS/Android touch ergonomics), and a sign-off table.
- Create **`docs/PHASE3_PART1_HANDOFF.md`** for Phase 3 Part 2 / Christmas RC.

---

## 5. Verification & Test Plan
1. `cd web && bun run art:cut` → visually inspect updated cutouts & `wall-room.jpg` on dark teal.
2. `cd web && bun run audio:build` → verify all 42 MP3s generated deterministically, `LICENSES.md` committed.
3. Comprehensive tests (`bun run check` = `eslint`, `tsc --noEmit`, `bun test game`, `next build`):
   - **Headless DI `Audio` tests:** zero throws without DOM/AudioContext/fetch; 0-KB pre-gate isolation; 404/error/decode-fail/timeout + retry cap + synth fallback; `close()` / closed-context mid-fetch & mid-decode cancellation; rapid `setScene()` zero-overlap + stinger stop on leaving `bossCard` + `boss` 1.02× lift; LRU eviction cap; exhaustive 14-scene routing; 4-giggle non-repeating cycle.
   - **Audio manifest & disk budget tests:** all 42 MP3s exist non-empty with valid MP3 headers; `LICENSES.md` exists; every `CAMPAIGN` stage has music & every `ALL_BOSSES` entry has a stinger; `0 <= loopStart < loopEnd`; zero audio in `CORE_ASSETS`; core/stage/total byte budgets enforced.
   - **Phase 2 & Polish tests:** `InputLatch.releaseAll()` clears all latches; `devices.ts` multi-key/gamepad alias tracking & blur reset; `TouchController` stick-release never drops held `TOWEL`/`BRAKE` & shared `BTN.DOWN` never clobbers; nested `settings.extra` round-trip; full `?unlock=all` isolation across Tippi + Chase + Labyrinth; Chase `FxSpace` + `"ring"` FX + `MAX_FX_PARTS = 160` + `reducedFlashing` render smoke (`bossCard` `0, 20, 50` & `finisher` `0, 120, 250, 340`); Kewpie Form 1→2 deterministic replay explicitly asserting `boss.form === 1`.
4. Render frames via `bun scripts/render-frames.ts` and visually inspect Map, Room/Boss HUDs, BossCards, and Fatalities.
5. Final 4-Neon diff review, `gitleaks git --staged --redact`, verify commit author `"Michael C. Hurley"`, push to `main`, and verify `https://sonnys-shining.vercel.app/play` + audio assets return `200`.
