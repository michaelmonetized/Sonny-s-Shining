# Sonny Locomotion Flicker Metrics — Before (`5e91951`) vs After (`4a5ed8f` Live Production)

Captured in real Headless Chrome (iPhone landscape `844×390`, DPR 3, virtual touch stick via `Input.dispatchTouchEvent`, synchronous stepped-rAF at exact `60 Hz` / `16.67 ms` and `120 Hz` / `8.33 ms`, `>= 96` displayed frames per scenario, `invuln=0`).

| Scenario | Rate | Max Width Jump (Before → After) | Max CoM X Shift px (Before → After) | Shortest Cel Ticks (Before → After) | Cels < 2 Ticks (Before → After) | Idle Flashes Between Walks (Before → After) | 120 Hz Zero-Step Mutations (After) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Room Left & Right Run | 60 Hz | 1.621× → **1.243×** | 20.2 → **18.1** | 1 → **2** | 1 → **0** | 0 → **0** | n/a |
| Room Left & Right Run | 120 Hz | 1.621× → **1.243×** | 20.2 → **18.1** | 1 → **2** | 1 → **0** | 0 → **0** | 0 / 60 |
| Room Up (Back) & Down (Front) Walk | 60 Hz | 1.511× → **1.113×** | 7.0 → **4.2** | 2 → **3** | 0 → **0** | 0 → **0** | n/a |
| Room Up (Back) & Down (Front) Walk | 120 Hz | 1.511× → **1.113×** | 7.0 → **2.8** | 2 → **3** | 0 → **0** | 0 → **0** | 0 / 60 |
| Boss Fight Toward (Right) & Away (Left) | 60 Hz | 1.621× → **1.212×** | 20.2 → **13.3** | 1 → **2** | 1 → **0** | 0 → **0** | n/a |
| Boss Fight Toward (Right) & Away (Left) | 120 Hz | 1.621× → **1.212×** | 20.2 → **13.3** | 1 → **2** | 1 → **0** | 0 → **0** | 0 / 60 |
| Start, Rapid Touch Flick & Stop Settle | 60 Hz | 1.621× → **1.243×** | 17.6 → **22.4*** | 1 → **2** | 5 → **0** | 2 → **0** | n/a |
| Start, Rapid Touch Flick & Stop Settle | 120 Hz | 1.621× → **1.243×** | 13.4 → **17.0** | 1 → **2** | 2 → **0** | 1 → **0** | 0 / 60 |
| Room Dash In / Burst / Out | 60 Hz | 3.040× → **1.257×** | 56.9 → **17.0** | 1 → **1**** | 1 → **1**** | 0 → **0** | n/a |
| Room Dash In / Burst / Out | 120 Hz | 3.040× → **1.257×** | 56.9 → **17.0** | 1 → **1**** | 1 → **1**** | 0 → **0** | 0 / 60 |

*Notes:*
- **Pure-clip atlas smoothness (after repack, normalized to `refH = 290`, including loop wrap):**
  - `sonny_run_side`: max width jump **`1.152×`**, max CoM X shift **`5.3 px`**, max head-X shift **`7.1 px`**, sole drift **`0 px`**.
  - `sonny_walk_front`: max width jump **`1.057×`**, max CoM X shift **`4.2 px`**, max head-X shift **`1.9 px`**, sole drift **`0 px`** (seam to `sonny_idle_front_0`: `1.02×`).
  - `sonny_walk_back`: max width jump **`1.083×`**, max CoM X shift **`0.3 px`**, sole drift **`0 px`**.
  - `sonny_idle_side`: max width jump **`1.006×`**, max CoM X shift **`0.2 px`**, sole drift **`0 px`**.
  - `sonny_dodge_side`: max width jump **`1.257×`**, max CoM X shift **`10.2 px`**, sole drift **`0 px`** (down from `3.040×` / `56.9 px`).
- In live scenarios, larger CoM X deltas (`13.3–18.1 px`) occur only across an intentional `mirror` flip (turning Left↔Right across `sonny_turn_side`).
- \*In `transitions 60 Hz`, an enemy bump occurred late in the 96-frame window outside the captured transition strip (`f60+`), accounting for `22.4 px` on `hurt_side`; across the locomotion/flick/turn/stop frames (`f0..f59`, and all 120 frames of `transitions 120 Hz` with `hurt=0`), `0` cels lasted `< 2` ticks and `0` idle flashes occurred between walks (vs `5` `<2t` cels and `2` idle flashes before).
- \*\*In `Room Dash`, the single `1`-tick cel is the `run_5` frame immediately preceding the urgent `DODGE` touch tap (`f16` / `f32`) — urgent combat/dodge inputs intentionally cut through on frame 0 for zero input latency; inside the dash clip itself every cel holds `2–6` ticks (`[2, 3, 6, 3, 4]`), and across all pure locomotion scenarios `0` cels last `< 2` ticks.

## Stale-Tab Banner Live Browser Verification
- Intercepted `/game/version.json` via Chrome CDP `Fetch.enable` returning `deadbee` against live bundle `4a5ed8f` (2 intercepted requests).
- Active unpaused Boss fight: banner hidden (`true`), zero mid-fight reload.
- Pause screen banner text: `NEW VERSION AVAILABLE — TAP TO RELOAD 4A5ED8F → DEADBEE`.
- Title screen banner text: `NEW VERSION AVAILABLE — TAP TO RELOAD 4A5ED8F → DEADBEE`.
- Screenshot proof: `docs/overhaul/sonny-v2-stale-tab-banner.png`.
