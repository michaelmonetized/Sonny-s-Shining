# Sonny's Shining — Blender Fatality 10-Judge AAA Council Scorecard

Target: **AAA cinematic quality (≥90/100 from all 10 judges on every one of the 8 bosses)** — Mortal Kombat 1 brutal kinetic choreography & framing fused with 1930s Cuphead / Fleischer hand-inked cartoon-noir polish, faithful to `art/reference/*-turnaround.jpeg`.

## Council Roster (10 Internal AAA Judges + 1 Outside Calibrator Judge)
- **5 × Claude Opus 5.5** via Antigravity (`thought_level: "high"`, the highest effort Antigravity exposes for `claude-opus-5-5`; `claudeAgent` provider is disabled in this environment):
  - **Opus-1**: Character Modeling, Silhouette & Novel Fidelity
  - **Opus-2**: Rigging, Animation, Death Readability & Combat Choreography
  - **Opus-3**: Cinematography, Editing, Variety & Pacing
  - **Opus-4**: Lighting, Shading, Materials & Lookdev
  - **Opus-5**: Gore/VFX, Environment, Novel Accuracy & Technical QA
- **5 × Gemini 4 Neon** via Antigravity (`thought_level: "high"`):
  - **Neon-1**: Art Direction, Novel Accuracy & 1930s Cuphead-Noir Style
  - **Neon-2**: Animation, Weight, Corpse Poses & Mortal Kombat Payoff
  - **Neon-3**: Cinematography, Framing, Cut Cleanliness & Mobile Readability
  - **Neon-4**: Lighting, Shaders, Atmosphere & Stage Design
  - **Neon-5**: Gore/VFX, Render Engine, Compositing & Delivery
- **Outside Judge (11th Judge, Read-Only Calibration):**
  - **Grok-Outside**: **Grok 4.7** via `cursor` (`model: "grok-4.7"`, `reasoning_effort: "high"`), scoring independently from rendered 2 fps & 4 fps contact sheets + full-res stills against the outside-panel calibration bar.

## Explicit 100-Point AAA Rubric (Rebalanced for Round 4+ with Novel Accuracy)
> **Calibration Mandate (Outside Panel Round 3 Baseline = 41.4/100):** The internal Round 3 grand mean (`67.7`) was +26.3 pts inflated relative to the 11-judge outside panel (`kewpie 49.3`, `ivy 49.0`, `charlie 47.1`, `bertie 46.1`, `bessie 39.5`, `tippi 37.6`, `harry 31.5`, `desi 30.8`). Every judge MUST score ruthlessly against the outside-panel bar. Any boss that deviates from its novel kill method or leaves the boss looking upright/alive CANNOT score ≥90.

1. **Novel & Canon Accuracy (15 pts)** — strict fidelity to [`NOVEL.md`](../../../NOVEL.md), [`SCRIPT.md`](../../../SCRIPT.md), [`GDD.md`](../../../GDD.md), and [`art/reference/*-turnaround.jpeg`](../../reference/ART-DIRECTION.md) as audited in [`NOVEL-AUDIT.md`](NOVEL-AUDIT.md): exact kill method, signature weapon/prop, venue details, species/costume/face traits, and aftermath. Book wins on any conflict.
2. **Character Modeling & Silhouette (12 pts)** — turnaround fidelity, cohesive anatomy/costumes, clean silhouette, zero snowman/floating-limb/clipping/UV-bleed artifacts.
3. **Rigging, Animation & Death Readability (15 pts)** — articulated limbs/expressions, anticipation + smear + 2–4f hitstop + squash-and-stretch + follow-through on ears/tails/wings/clothes, animated falls & landings (never hidden in dissolves), **unmistakable dead corpse pose** (X-eyes or closed lids, limp, grounded/dead weight), plus kill-specific Sonny reaction and set-specific button gag.
4. **Camera Direction & Shot Composition (12 pts)** — varied per-boss shot blocking (breaking the shared 13-shot template & Sonny close-up), razor-clean hard cuts/iris (zero ghosted dissolves), 2.39:1 & `FATALITY` stamp safe zones, eyeline continuity, impact punch-ins.
5. **Lighting & Color Grading (10 pts)** — motivated per-venue theatrical noir lighting, dark/pink-boss rim separation (especially Tippi, Bessie, Harry, Kewpie), crisp graphic cel bands, atmospheric depth, zero plastic sheen or specular pool orb.
6. **Gore / VFX Readability (12 pts)** — wound-anchored stylized 1930s cel-noir blood & boss-specific trauma/VFX, **drawn ink-outlined starburst impact cards** (zero flat colored placeholder flashes), irregular blood/broth/scorch pool growing from body/drip ONLY after contact/fall (never a stamped concentric oval rug).
7. **Stage & Set Dressing (8 pts)** — grounded 3D foreground/midground venue props matching the novel's encounter setting, interactive kill props, zero double-floor horizon clash.
8. **Timing, Pacing & Payoff Beat (8 pts)** — crisp escalating MK rhythm locked to audio cues (`106 / 203 / 235 / 265 / 296 / 312`), visible contact & hitstop, animated collapses, lively <1s end hold with ongoing secondary motion (rolling pins, drifting feathers, bubbling broth, smoke, sway — never dead still by ~frame 190).
9. **Technical & 1930s Celluloid Finish (8 pts)** — 1920×1080 resolution, 48-sample EEVEE, crisp ink outline + subtle film grain + gentle gate weave + halation + on-2s cartoon beats, clean motion blur with zero cut ghosting, crisp H.264 encode (≤4 MB/boss), WCAG flash PASS.

---

## Round 1 — Baseline Audit (Commit `801cffb`: 960×540, 16-sample EEVEE, motion blur OFF)

Calibration baseline from Michael: **28/100**.
**Council Round 1 Grand Mean: 28.5 / 100** (Pass count ≥90: **0 / 80** judge-boss cells).

| Judge | Model | Bertie | Charlie | Desi | Tippi | Bessie | Harry | Ivy | Kewpie | Judge Mean |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Opus-1** | Claude Opus 5.5 | 31 | 30 | 29 | 23 | 32 | 34 | 28 | 31 | **29.8** |
| **Opus-2** | Claude Opus 5.5 | 31 | 32 | 28 | 23 | 28 | 29 | 28 | 34 | **29.1** |
| **Opus-3** | Claude Opus 5.5 | 31 | 31 | 28 | 24 | 30 | 31 | 29 | 31 | **29.4** |
| **Opus-4** | Claude Opus 5.5 | 30 | 32 | 31 | 25 | 29 | 31 | 26 | 30 | **29.3** |
| **Opus-5** | Claude Opus 5.5 | 32 | 33 | 33 | 26 | 31 | 34 | 28 | 33 | **31.3** |
| **Neon-1** | Gemini 4 Neon | 31 | 29 | 25 | 22 | 22 | 28 | 22 | 31 | **26.3** |
| **Neon-2** | Gemini 4 Neon | 31 | 31 | 28 | 27 | 26 | 28 | 24 | 33 | **28.5** |
| **Neon-3** | Gemini 4 Neon | 26 | 31 | 28 | 21 | 23 | 27 | 23 | 30 | **26.1** |
| **Neon-4** | Gemini 4 Neon | 30 | 34 | 30 | 24 | 24 | 31 | 22 | 32 | **28.4** |
| **Neon-5** | Gemini 4 Neon | 28 | 31 | 30 | 23 | 26 | 28 | 22 | 30 | **27.3** |
| **Boss Mean** | — | **30.1** | **31.4** | **28.7** | **23.8** | **27.1** | **30.1** | **25.2** | **31.5** | **28.5** |

### Round 1 Unanimous Root Causes (10/10 Consensus)
1. **Single copy-pasted animation for all 8 bosses:** Every boss plays the identical limp waist-high poke, freezes Sonny for 3.1s (`sf=106..292`), pops the same red sphere + mammalian ribs above the weapon, and tips stiffly like a chess piece. None of the 8 `killKind` stories actually happen.
2. **No real armature/articulation:** Rigid Empty stacks; Sonny skates on frozen straight legs; no elbows/knees/wrists/squash-and-stretch; Shot 6 towel wipe bends Sonny's arm backwards behind his hip instead of up to his cheek.
3. **Broken character anatomy & UVs:** Bessie's head floats detached; Ivy's head and wings float detached; Bertie/Harry/Desi/Kewpie read as stacked balloon primitives; Charlie's mouse chef is an unreadable speck and crab teeth detach; Sonny's `"Sonny"` chest script and Harry's `"HARRY"` badge are mirrored backwards; Sonny reads as plastic Snoopy rather than the turnaround hound.
4. **Vinyl-toy CG look instead of 1930s Cuphead ink-and-paint:** 45% glossy PBR mix + soft EASE ramp + uniform solidify outlines create shiny plastic mannequin seams; zero compositor bloom/halation/grade; zero volumetric atmosphere.
5. **Glaring visual bugs:** Blinding white-red specular light-orb burning in the center of every blood pool (`f9`/`f11`); stiff blood-noodle wires impaling Sonny's nose; flat unlit white macaroni tubes for Ivy's lightning; hard double-floor seam between 3D floor and 2D cyclorama; Tippi/Bessie/Harry crushing to `#000000` black voids.
6. **Camera & runtime safe-zone collisions:** Shot 2A Sonny looks the wrong direction (screen-left) and has brows decapitated by the 2.39:1 top letterbox (`y=0..10%`); Shot 2B crops weapons under the bottom bar (`y=90..100%`); Shot 3 is a crash zoom instead of a Vertigo dolly-zoom; Shot 4 misses the contact frame and pulls away; Shot 5B exposes the black void edge of the set; Shot 6 fades lights down and hides the corpse behind the `FATALITY` stamp (`y=59..78%`).
7. **Under-spec technical delivery:** 960×540, 16 EEVEE samples, `use_motion_blur=False`, and VBV-starved 1150k CRF 24 H.264 causing dark-shadow banding and red chroma macroblocking.

### Planned Round 2 AAA Overhaul
- **True 1930s Cuphead-Noir Cel Shader + Grease Pencil Line Art + Compositor** (staying on EEVEE for `ShaderToRGB`, raising samples to 48–64, enabling shutter motion blur with constant cut keys, volumetric spotlight cones/haze, Glare/Bloom, warm-noir filmic grading, and killing the pool specular orb).
- **Sculpted, Turnaround-Faithful Armature-Rigged Characters** (seamless articulated limbs, knees/elbows/spines/hands/expressions, fixed UVs, re-attached necks/wings, rich silhouettes matching `art/reference/*-turnaround.jpeg` for Sonny + all 8 bosses).
- **8 Bespoke Multi-Beat Mortal Kombat Kill Choreographies** locked to the 4 audio impact beats (`106`, `203`, `235`, `265`, collapse `296`, stamp `312`) using each boss's signature weapon AND interactive 3D venue props, with real anticipation, smear/follow-through, squash-and-stretch, hitstop impact frames, and a working Shot 6 blood-on-cheek towel-wipe hero tableau.
- **Boss-Specific Stylized 1930s Gore & VFX** (wound-anchored ink-outlined splash bursts, animated shader-threshold wet blood pool with meniscus + decals on Sonny/weapons, boss-specific trauma: crab shell + steaming copper pot, cable clothesline hoist, chrome pole impale lift, spinning vinyl slice through DJ booth, winch-hook hoist, branching crackling lightning + Cuphead X-ray skeleton flash on Ivy, fired spiked bowling ball + pressurized belly explosion scattering striped pins on Kewpie).
- **Per-Venue Motivated Lighting & Seamless 3D Set Architecture** (rich midground props, dark-boss rim separation, horizon fog/baseboards eliminating double-floor seams).
- **Per-Boss 2.39:1 Safe-Zone Cinematography** (correct eyelines, true Vertigo dolly-zoom, visible impact contact + push-in orbit, high-impact framing, illuminated Shot 6 tableau clear of the `FATALITY` stamp).
- **1920×1080 Crisp Delivery** (EEVEE 48–64 samples, motion blur ON, H.264 High@L4.1 `-tune animation` ~3.0–3.8 MB per boss, WCAG flash PASS, all tests green).

---

## Round 2 — 1080p Cel-Shaded Overhaul (1920×1080, 32-sample EEVEE, motion blur ON, WCAG PASS 8/8)

**Council Round 2 Grand Mean: 55.7 / 100** (**+27.2 pts** vs Round 1 `28.5`; Opus Mean: `52.2`, Neon Mean: `59.2`; Pass count ≥90: **0 / 80** judge-boss cells).

| Judge | Model | Bertie | Charlie | Desi | Tippi | Bessie | Harry | Ivy | Kewpie | Judge Mean |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Opus-1** | Claude Opus 5.5 | 52 | 50 | 52 | 47 | 51 | 53 | 52 | 53 | **51.2** |
| **Opus-2** | Claude Opus 5.5 | 55 | 56 | 49 | 48 | 51 | 47 | 53 | 52 | **51.4** |
| **Opus-3** | Claude Opus 5.5 | 59 | 60 | 55 | 56 | 55 | 55 | 57 | 60 | **57.1** |
| **Opus-4** | Claude Opus 5.5 | 56 | 55 | 52 | 54 | 54 | 50 | 54 | 52 | **53.4** |
| **Opus-5** | Claude Opus 5.5 | 49 | 50 | 44 | 49 | 51 | 44 | 49 | 47 | **47.9** |
| **Neon-1** | Gemini 4 Neon | 63 | 64 | 54 | 60 | 62 | 54 | 59 | 57 | **59.1** |
| **Neon-2** | Gemini 4 Neon | 62 | 61 | 53 | 56 | 52 | 53 | 58 | 60 | **56.9** |
| **Neon-3** | Gemini 4 Neon | 62 | 64 | 57 | 59 | 57 | 57 | 59 | 60 | **59.4** |
| **Neon-4** | Gemini 4 Neon | 60 | 59 | 53 | 55 | 63 | 54 | 56 | 58 | **57.2** |
| **Neon-5** | Gemini 4 Neon | 70 | 64 | 57 | 65 | 71 | 59 | 60 | 62 | **63.5** |
| **Boss Mean** | — | **58.8** | **58.3** | **52.6** | **54.9** | **56.7** | **52.6** | **55.7** | **56.1** | **55.7** |

### Round 2 Unanimous Wins
- True 1930s matte cel lookdev + ink outlines replaced Round 1's glossy plastic mannequin look; dark bosses (`tippi`, `bessie`, `harry`, `desi`) no longer crush to `#000000`.
- Blinding white specular orb in the blood pool completely eliminated; Shot 2A eyeline fixed; Shot 3 Vertigo dolly-zoom math added; Shot 6 cheek towel-wipe reaches Sonny's face with bright illumination.
- All 8 bosses now execute distinct kill setups (barrel dunk, copper pot + mouse chef, clothesline hoist, chrome pole impale, DJ booth vinyl slice, winch hoist, Tiffany lamp + jagged cyan lightning, cannon inflation + bowling pins).
- Native 1920×1080 H.264 High@L4.1 delivery (3.23–3.29 MB each, 25.48 MB total), BT.709 VUI tags, WebP posters (60–88 KB), and 8/8 WCAG flash PASS `(0,0)`.

### Round 2 Unanimous Root Causes Blocking ≥90/100 (10/10 Consensus)
1. **Lighting strips venue color & AgX crushes whites to grey veil:** `ShaderToRGB` fed into a luminance-only `ColorRamp` throws away RGB venue light hue (Sonny's muzzle measures identical RGB `182,172,156` across all 8 venues); `AgX Punchy` on emission shaders caps whites at 171–176/255; neutral frontal `Light_FaceFill` kills noir chiaroscuro; zero volumetric spotlight cones/haze; mid-floor radial vignette plunges to a `#000000` black trench before the cyclorama.
2. **Copy-pasted camera tracks, 2.39:1 head crops, & `FATALITY` stamp collisions:** `f2`, `f3`, `f4`, and `f11` are near-identical templates across all 8 bosses; `f3` puts Sonny's brows near the top 10% letterbox; Shot 4 (`f6–f7`) crops boss heads off-frame and stalls for ~1.5s; Shot 5C (`f10`) crops `harry`/`tippi`/`desi` heads and photobombs Sonny's nose on the left edge; Shot 6 floor corpses (`bertie`, `charlie`, `bessie`, `ivy`, `kewpie`) overlap the runtime `FATALITY` stamp zone (`y=59..78%`).
3. **Weapon-contact breaks, belly-hug shoves, & "still standing" dead bosses:** At `f5–f7` Sonny presses two open palms into the boss's belly while the weapon disappears/clips (`bertie`, `charlie`, `harry`, `ivy`, `desi`, `kewpie`); `bessie f6–f7` breaks 180° eyeline; `harry f11` and `desi f11` hover upright with eyes open and no visible hook/chain or clothesline noose; `tippi f11` stands next to the pole; `kewpie f11` cannon barrel slices vertically through Sonny's head; `harry`/`tippi` hats teleport back in `f11`.
4. **Rigid tube-primitive characters, UV decal bleeding, & turnaround misses:** Bodies still use segmented tube limbs & split waist seams (`bessie`, `tippi`, `desi`, `ivy`) instead of smooth organic/skinned forms; `HARRY` repeats mirrored (`YRRAH`) on Harry's sleeve/legs; `DDD.` repeats on Desi's skirt/sleeves; Ivy's `"IMPORTS"` crate mirrors as `"STROPMI"` on `-X` faces; Tippi lacks hourglass corset/mini tilted hat/layered feather wings/stiletto boots; Kewpie's white jacket reads as floating cotton puffs; Sonny has bandana/long neck/floating shiny brows/maroon mitten towel with no visible cheek blood smear.
5. **Noodle-V blood tubes, hazy spray-paint blood pool, ping-pong smoke, & blurred climaxes:** Identical 5-prong V-fan blood tubes repeat on every boss; floating droplets never settle on the floor by `f11`; blood pool has fuzzy airbrushed edge instead of crisp cel-inked meniscus + satellite splatters; smoke puffs are un-inked translucent spheres; Ivy needs a bold Cuphead black-silhouette + glowing white X-ray owl skeleton beat; `motion_blur_shutter=0.36` smears climax faces (`desi`/`ivy`/`kewpie f10`) into mush; EEVEE samples were 32 instead of 48–64.
6. **Stage-to-backdrop seams & placeholder props:** Desi's smooth untextured grey `Prop_RoofParapet` clashes with the painted brick parapet; Charlie has wood planks instead of alley cobblestones + faceted pot + untextured chop block; Ivy's wharf lanterns are bare glowing cyan eggs; Tippi's curtains float like sausage cylinders and footlights sit at the back abyss; double-outline z-fighting between Solidify and GPv3 LineArt.

### Planned Round 3 AAA Overhaul
- **True 1930s Cuphead-Noir Lookdev & Lighting (`materials.py`, `stages.py`, `build_fatality.py`):** Switch to `Standard` view transform (true paper whites p99 ≈ 235–245, crisp ink blacks), preserve motivated RGB venue light hue in `make_toon_material` with crisp 3-band `CONSTANT` cel shading + directional light-gated rim, drop flat frontal `Light_FaceFill` for dramatic 50/50 film-noir chiaroscuro, add visible 3D volumetric spotlight cones + atmospheric floor-to-horizon fog skirts, kill double-outline z-fighting, add compositor Bloom + halation + subtle 1930s film grain + vignette, raise `SAMPLES=48`, set `motion_blur_steps=4` and `motion_blur_shutter=0.20` (and `0.05` on crisp hitstop holds).
- **Bespoke Per-Boss Camera Plans & Automated Safe-Zone Guard (`choreography.py`, `build_fatality.py`):** Distinct per-boss shot framing across Shots 1, 2A, 2B, 3, 4, 5A/B/C, and 6; pull Shot 4/5C back & raise aim so boss faces + weapon contacts stay fully inside 2.39:1 (`y ∈ [0.12, 0.88]`); cut Shot 5A across to a contrasting hero reverse; clear Sonny out of Shot 5C photobombs; elevate/recompose Shot 6 corpses cleanly out of the `FATALITY` stamp band (`y=59..78%`); lengthen hitstop holds (`6–8 sf` sharp frames) with camera punch & decaying shake.
- **Visceral Weapon-Contact Choreography, True Death Poses & Real Towel Wipe (`choreography.py`, `characters.py`):** Lock weapons to gripping closed fists with visible blade/handle contact on every beat (zero two-palm belly shoves); break up Beat 1 slow-mo with multi-pose wrench/recoil/squash-stretch; give `harry` a visible steel winch hook + chain & slumped hanging X-eyed corpse, `desi` a taut visible clothesline noose + swinging dangled X-eyed body, `tippi` a dead-center sternum impale + slumped wings/head on the pole, `bessie` upper torso cleanly perched atop the DJ booth facing camera with X-eyes, `kewpie` cannon rested cleanly over Sonny's shoulder + bowling ball bursting through a clean pin rack; keep knocked hats on the floor; give Sonny a crisp cheek blood smear + light folded cloth rag that visibly sweeps his cheek clean.
- **Character Silhouette, Turnaround & UV Fixes (`characters.py`, `mesh_utils.py`, `generate-fatality-textures.ts`):** Separate plain fabric limb materials from torso-only decal panels (`HARRY`, `DDD.`, `KEWPIE`, `Sonny`) to kill all sleeve/leg text bleed; upgrade Sonny (shorter neck, maroon camp collar, matte ink brows, pocket `Sonny` script, gripping hands, bent knees), Tippi (hourglass corset, tilted mini top hat, layered wing primaries, stiletto boots), Kewpie (tailored open jacket lapels + curly tail), Charlie (matte carapace, articulated 2-part pincers, detailed mouse chef), Harry (unified jowled bulldog muzzle + ears + tool belt), Bertie (draped apron + claws).
- **Stylized 1930s Cel-Inked Gore, Blood Pool & Venue Architecture (`gore.py`, `stages.py`):** Replace identical V-fork blood tubes with asymmetric wound-anchored sculpted cel-inked splash crowns + burst rings; settle all blood/debris particles onto the floor by `sf=305`; convert `Mat_WetBloodPool` to a hard-edged organic multi-lobe cel puddle with crisp black ink meniscus ring + graphic highlight crescent + satellite splatters; sculpt ink-outlined billowing cartoon smoke/steam clouds; add WCAG-safe 2-frame high-contrast Cuphead X-ray owl skeleton silhouette flash on Ivy; fix Ivy's `-X` `"IMPORTS"` crate UV + iron-cage lanterns, Charlie's cobblestone alley + high-poly riveted copper pot + butcher block, Desi's brick/tar rooftop curb, Tippi's grounded pleated velvet curtains + foreground brass footlights, and soft horizon fog skirts across all 8 venues.


---

## Round 3 Audit — Standard Cel-Noir, Volumetric Beams, Cel Blood Pools & X-Ray Payoff

**Build audited:** Round 3 overhaul (1920×1080, 30 fps, 196f, 48-sample EEVEE, 4 motion-blur steps @ `shutter=0.18`, `Standard` view transform, motivated RGB cel shading, volumetric beams, cel-inked blood pools, Ivy X-ray skeleton flash, 8/8 WCAG 2.3.1 PASS `flashes/s=(0,0)`, `3248–3305 KB` per MP4, `25.60 MB` total, WebP posters `57–92 KB`).  
**Audit inputs:** 8 4×3 contact sheets (`f0..f11`) + 32 full-res 1080p stills (`snarl`, `impact`, `climax`, `finale`) in `_build/audit_r3/` + canonical turnarounds in `art/reference/` + pipeline source code.

### Round 3 Scorecard (10 Judges × 8 Bosses, /100)

| Judge | Model | Specialty | Bertie | Charlie | Desi | Tippi | Bessie | Harry | Ivy | Kewpie | Judge Mean | Δ vs R2 |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Opus-1 | Claude Opus 5.5 (`high`) | Modeling / Turnaround | 64 | 61 | 58 | 57 | 57 | 61 | 60 | 60 | **59.8** | +8.6 |
| Opus-2 | Claude Opus 5.5 (`high`) | Rigging / Choreography | 69 | 68 | 62 | 68 | 65 | 64 | 68 | 66 | **66.3** | +14.9 |
| Opus-3 | Claude Opus 5.5 (`high`) | Cinematography / Pacing | 68.0 | 65.5 | 63.5 | 66.5 | 64.5 | 66.5 | 68.5 | 67.0 | **66.3** | +9.2 |
| Opus-4 | Claude Opus 5.5 (`high`) | Lighting / Lookdev | 65 | 64 | 60 | 63 | 61 | 63 | 64 | 63 | **62.9** | +9.5 |
| Opus-5 | Claude Opus 5.5 (`high`) | Gore/VFX / Tech QA | 68 | 67 | 61 | 66 | 61 | 62 | 63 | 62 | **63.8** | +15.9 |
| Neon-1 | Gemini 4 Neon (`high`) | Art Direction / Style | 73 | 73 | 68 | 68 | 66 | 69 | 76 | 71 | **70.5** | +11.4 |
| Neon-2 | Gemini 4 Neon (`high`) | Animation / MK Payoff | 76 | 76 | 68 | 69 | 74 | 72 | 79 | 69 | **72.9** | +16.0 |
| Neon-3 | Gemini 4 Neon (`high`) | Cinematography / Mobile | 68 | 77 | 65 | 69 | 75 | 66 | 74 | 62 | **69.5** | +10.1 |
| Neon-4 | Gemini 4 Neon (`high`) | Lighting / Stage | 71 | 72 | 62 | 70 | 70 | 66 | 73 | 65 | **68.6** | +11.4 |
| Neon-5 | Gemini 4 Neon (`high`) | Gore/VFX / Compositing | 76 | 79 | 71 | 80 | 80 | 75 | 80 | 75 | **77.0** | +13.5 |
| **Boss Mean** | | | **69.8** | **70.3** | **63.9** | **67.7** | **67.4** | **66.5** | **70.6** | **66.0** | **67.7** | **+12.0** |

**Round 3 Summary:** **Grand Mean = `67.7 / 100`** (**+12.0 pts** vs Round 2 `55.7`, **+39.2 pts** vs Round 1 `28.5`; Opus Mean `63.8` [+11.6], Neon Mean `71.7` [+12.5]; **0/80 cells ≥ 90**). Every single judge increased by +8.6 to +16.0 pts and every single boss increased by +9.9 to +14.9 pts.

### Major Round 3 Wins (Confirmed Across All 10 Judges)
1. **Standard View Transform + Venue-Tinted Cel Lookdev:** Eliminated Round 2's AgX grey veil; whites hit true 1930s paper brightness (`p99 = 246–255`), dark bosses separate cleanly, and Sonny/bosses absorb motivated venue color.
2. **Cel-Inked Blood Pools & Settled Particles:** Hard-edged multi-lobe blood puddles with black ink meniscus rings and satellite splatters replaced Round 2's airbrushed haze; zero airborne blood confetti in `f11`.
3. **Ivy's Cuphead X-Ray Skeleton Beat (`f8–f9`):** Unanimously praised as the strongest AAA Cuphead × MK1 moment in the set, while staying WCAG PASS `(0,0)`.
4. **UV & Cleanliness Wins:** Eliminated mirrored `STROPMI` on Ivy's crates, `YRRAH` sleeve/leg bleed on Harry, and `DDD.` skirt bleed on Desi; razor-sharp `f10` climax faces with zero Sonny left-edge photobombs; clean single-contour ink outlines without double-outline z-fighting; grounded Charlie cobblestones + riveted copper pot + Bessie fixed 180° eyeline + DJ booth bisection + knocked-off hats/slippers.

### Unanimous Round 3 Blockers Keeping Scores Below ≥ 90 / 100 (Ordered by Consensus Severity)
1. **Shot 6 (`f11`) Sonny Towel Wipe Facepalm & Stamp Collisions (10/10 judges):** At `fr=178` (`sf=356`), Sonny's motion-blurred cream rag + white glove smears straight across his nose and eyes on all 8 bosses, reading as a facepalm instead of a smug cheek wipe; meanwhile the `FATALITY` stamp band (`y=59..78%`) still overlaps floor-bound corpses/props (`bertie` barrel, `charlie` pot, `ivy` crate, `kewpie` body/pins, `bessie` ballroom sign).
2. **Floating / Open-Palm Weapons, Missed `f5` Contacts & Fixed `wound_origin` Mismatch (10/10 judges):** Sonny holds weapons with flat open palms instead of curled fists; several weapons detach or vanish in `f5–f7` (`kewpie` cannon, `bessie` vinyl, `charlie` cleaver, `ivy` lamp), hit below the wound (`tippi` spear at knees, `desi` garrote at waist, `harry` hook at knee, `bertie` bottle at lower apron), and blood bursts erupt from a hardcoded chest/neck `wound_origin` rather than the actual weapon tip.
3. **Shot 4 (`f6` vs `f7`) Stall & Shared Camera Template Across Bosses (9/10 judges):** `f6` and `f7` remain near-duplicate holds across ~0.6s; Shots 1, 2A (`f2`), 2B (`f3`), 3 (`f4`), and 6 (`f11`) share almost the same camera layout across all 8 bosses; 2.39:1 top/bottom bars still clip `f3` brows and several `f6–f7`/`f10` crowns/hats (`desi` comb, `tippi` hat, `ivy` crown, `harry` cap, `bertie` paws); Shot 3 (`f4`) shows a disembodied weapon stub intruding on the left edge; hitstops are only 1.5–3 output frames and keep `shutter=0.18`.
4. **Missing Physical Death Rigging & Awkward Corpse Reads (10/10 judges):**
   - `desi f9–f11`: No thick inked rope noose around his neck; bulging red eyelids hide/fight his X-eyes; stiff straight hanging body.
   - `harry f9–f11`: Thin rigid vertical rod instead of chunky forged-iron J-hook + linked chain biting into his collar; red clown-button `Harry_HookWound` sphere.
   - `tippi f5–f11`: Protruding red hamburger-patty `Tippi_ImpaleWound` oval; vertical pole runs slightly beside/behind her centerline instead of cleanly impaling sternum; stiff horizontal wing paddles in death.
   - `bessie f0–f11`: Double-heart dress UV bug (second white heart on belly/skirt); stray floating dark discs/X under upper torso in `f10`; flat red cut cap with no spine/ribs/drips.
   - `ivy f10–f11`: Crate renders semi-transparent/clipped (`Prop_CrateHero` intersection), dark smoke blob sticks to her beak, and `f11` points the grey underside of her dress tube at the camera while her head hides behind crates.
   - `kewpie f5–f11`: Belly rupture happens *after* `f10` so `f10` is still intact (and swallows his mouth/chin), pins still stand in `f10`, foreground blue boiler pipe slices behind Sonny (`f2`) and Kewpie (`f5/f10`), and jacket reads as marshmallow side-packs.
   - `charlie f10–f11`: Crab legs clip straight through the solid copper wall of the pot; pot top is a glossy flat orange disc instead of recessed bubbling broth.
5. **Character Modeling & Turnaround Fidelity (8/10 judges):** Primitive stacked tubes/capsules on `desi`, `tippi`, `bessie`, `ivy`, `harry`, `kewpie`, `charlie`; Sonny's `"Sonny"` pocket script crops to `"So"`/`"Sor"`, collar reads as V-bandana instead of open bowling camp collar, lower jaw floats below fangs, and tail/hip-rag fuse into one orange flame.
6. **Lighting Chiaroscuro, Per-Venue Practical Sources & Floor/Backdrop Integration (8/10 judges):** Soft `LINEAR` cel ramp + 4 fill lights leave faces 80% front-lit instead of dramatic 50/50 1930s noir `CONSTANT` bands; fixed world-space rim vector vanishes when camera swings; all 8 venues use identical light positions instead of real practical sources (furnace uplight on Kewpie, DJ neon uplight on Bessie, fire-ring under Charlie's pot, lamp cyan bounce on Ivy, apron footlights on Tippi); `f2` blacks lift to 40–54; missing subtle 1930s celluloid film grain; 3D checker floors clash with painted backdrop floors (`bertie`, `bessie`), `desi` has an untextured corrugated curb strip, and `tippi` right curtain floats slightly above floor.
7. **Gore/VFX Polish (9/10 judges):** Settled shards stand upright like traffic cones (`gore.py` only applies yaw on landing); splash crowns lack bold ink outlines and pulse on a sine wave instead of one-shot burst envelopes; identical bullseye C-ring blood pool repeats on all 8 bosses without wound-to-pool drip streams and appears too early before impact on `tippi`/`desi`; `f11` smoke puffs lack bold cel outlines.

### Round 4 AAA Overhaul Plan (Targeting ≥ 90/100 Unanimous)
1. **True Noir `CONSTANT` Cel Shading, Practical Per-Venue Light Rigs, Film Grain & Seamless Sets (`materials.py`, `stages.py`, `build_fatality.py`):**
   - Switch `make_toon_material` to crisp `CONSTANT` (or ≤0.015 step) 3-band noir chiaroscuro with complementary shadow tint, cut `Light_FaceFill` & rear/fill intensity for real 40–50% shadow side, compute camera-relative / venue-light-driven bold 6 px colored rim crescents (`CONSTANT` step, boosted on dark bosses), lower `f2` shadow lift so darkest 1% hits ≤12, and wire 2.5% animated 1930s celluloid film grain into `setup_compositor`.
   - Build bespoke per-venue practical light positions (Kewpie rear furnace orange uplights, Bessie magenta DJ strip area light, Ivy lamp-parented cyan voltage light, Charlie glowing fire-grate ember light under pot, Tippi foreground apron footlight uplight, Desi cool back-right moonlight, Harry twin overhead cage lamps, Bertie warm chandelier + teal neon rim).
   - Remove Desi's corrugated curb & move left clothesline post out of `f2`; remove Kewpie's obstructing foreground pipes (`x=±4.45`); ground Tippi's curtains with a solid gold fringe hem at `z=0.0`; color/scale-match Bertie & Bessie floors + deepen mist-pass horizon dissolve; make Ivy's `Prop_CrateHero` 100% opaque solid oak; carve recessed bubbling broth + cast-iron fire grate into Charlie's copper pot.
2. **Turnaround-Accurate Character Sculpting, Closed-Fist Grips & Clean Death Hardware (`characters.py`, `web/scripts/generate-fatality-textures.ts`):**
   - **Sonny:** Center/scale `"Sonny"` on chest pocket so all 5 letters read cleanly; sculpt open V-notch camp collar + welded jaw/smile + separate tail & frayed burgundy hip rag (`#7c2030`) + two-tone saddle shoes + real **closed-fist gripped hand** state (`grip_r`) whenever holding a weapon.
   - **Fix every boss regression:** Split Bessie dress into single chest-heart torso + plain purple sequin skirt (`bessie_dress_plain.png`), delete stray `f10` floating ovals/X, sculpt red+bone bisection cross-section + drips, add heavy-lidded glam lashes + platform boots; replace `Tippi_ImpaleWound` and `Harry_HookWound` spheres with flush dark-ink ragged wound collars; sculpt continuous hourglass corset + sultry lidded eyes + thigh-high stiletto boots + droopable wings on Tippi; sculpt bulldog snout/jowls/underbite/brimmed trucker cap/wrenches + **chunky forged-iron winch J-hook + linked chain** on Harry; sculpt draped teal wrap robe with shawl collar + mustache + flat X-eyes (fix bulging red eyelids) + **thick knotted clothesline rope noose** on Desi; sculpt mermaid flare gown + white gloves + turn `f11` corpse 3/4 toward camera with X-eyed owl face + smashed Tiffany shade clearly visible on Ivy; sculpt tailored open-lapel tuxedo coat + bow tie + clean `"KEWPIE"` chest UV on Kewpie; sculpt flowing wavy blonde locks, serrated 2-piece pincers, jointed red crab legs (tucked inside pot rim in `f10–f11`), and wooden cleaver handle on Charlie; sculpt draped tied cloth apron + paw pads + larger bear head on Bertie.
3. **Bespoke Per-Boss Camera Language, Crisp Hitstops, Clean Shot 6 Wipe & Automated Safe-Zone/Stamp Solver (`choreography.py`, `build_fatality.py`):**
   - Differentiate camera angle/lens/side across Shots 1, 2A (`f2` ≥14° roll or high/low Dutch + distinct lens), 2B (`f3` pulled back so brows stay below `y=15%` and weapon stays inside `x=15..88%`), 3 (`f4` unique `cam_dir` per boss, weapon completely hidden out of frustum), 4 (`f5–f7` mid-shot cut at `sf=148` + 3-phase kinetic drive→wrench→rip-out breaking the `f6=f7` stall, pulled back so all heads stay inside `y=14..86%`), 5C (`f10` `kewpie` ruptured mid-burst with flying pins + ball, all crowns inside `y=14..86%`), and 6 (`f11` bespoke medium two-shot where Sonny's eyes sit at `y≈30%`, wipe completes by `sf=338` holding a razor-sharp smug pose with blood-dabbed burgundy rag held aside at `f11`, and every corpse/prop clears the `y=59..78%` `FATALITY` stamp band!).
   - Snap beat hitstops to even source frames (`106`, `202`, `236`, `266`), lengthen holds to 6–8 sf, and keyframe `scene.eevee.motion_blur_shutter` to `0.03` on hitstop frames & Shot 6 hold (back to `0.18` on motion).
4. **Dynamic Weapon-Tip Gore, Inked One-Shot Splashes, Flat Settled Shards & Liquid Blood Pools (`gore.py`, `materials.py`):**
   - Anchor every Beat 1/2/3/4 splash crown dynamically to the actual weapon-tip contact position (`matrix_world`) and aim along exit vector; replace sine-wave pulsing with crisp one-shot expand→stretch→fall envelopes + bold ink outlines (`apply_ink_outline`) + 2-frame graphic starburst impact flash.
   - Rotate landed shards/splinters flat (`pitch = π/2`) on landing (`z = 0.015`), eliminate teleport pop by tuning velocities so all particles settle naturally by `sf=292`, add bold cel ink outlines to cartoon smoke/steam clouds (and clear smoke off Ivy's beak), vary blood pool silhouette/crescent per boss (modulated by lighting, starting at radius `0` until first contact, with a tapered drip stream from hanging wounds on `harry`/`desi`).

---

## Outside Panel Round 3 Calibration Benchmark (11 Judges: Chief of Staff + 10 Teammate Bots)

**Audited build:** Commit `9666f15` (Round 3 1080p renders).  
**Outside Panel Grand Mean:** **`41.4 / 100`** (Round 2 panel mean: `35.0`, Δ `+6.4`; Internal Council Round 3 mean was `67.7`, inflated by `+26.3 pts`!).

| Boss | Outside Panel R2 Mean | Outside Panel R3 Mean | Δ R3 vs R2 | Primary Panel Verdict |
| :--- | :---: | :---: | :---: | :--- |
| **Kewpie** | 40.8 | **49.3** | +8.5 | Best dead read (heap among pins), but flat yellow square flash looks placeholder, heap mushy, pink blends into brown, Sonny cropped behind balloon. |
| **Ivy** | 41.7 | **49.0** | +7.3 | Clear collapsed dead state in crate, but beach-ball lampshade, blood lake instead of charred soot, fall hidden in dissolve, face not clear. |
| **Charlie** | 39.1 | **47.1** | +8.0 | Clear boiled death in pot, but crab blocks cleaver (reads as brown stick + white blob), oval blood rug instead of broth boil-over, static ~1.5–2s tail, eyestalks/hat cropped. |
| **Bertie** | 37.1 | **46.1** | +9.0 | Good impact energy, but bottle reads as green club (not glass), streamers need gloopy splats, two-shot crops head; **novel audit**: must be industrial metal TRASH CAN (not oak barrel) with ears/X-eyed face visible! |
| **Bessie** | 34.2 | **39.5** | +5.3 | Split verdict — payoff small/behind DJ sign, some judges see her upright/alive; purple-on-purple lacks rim; **novel audit**: must be Chelsea Smile (vinyl in mouth) + bowled like bowling ball through glass doors! |
| **Tippi** | 33.2 | **37.6** | +4.4 | Looks alive upright on spear with wings spread & eyes open; navy lost against dark red curtains; **novel audit**: must be chrome dance pole "Tooth to Tailbone" (through beak out tailbone), sliding limp down shaft! |
| **Harry** | 27.1 | **31.5** | +4.4 | Hovering intact & upright (doesn't look dead); weapon reads as white pipe/bat; arm blocks contact; **novel audit**: must be tow hook through chest + winch cable spin-wrap + delayed split into stacked deli-meat discs! |
| **Desi** | 26.8 | **30.8** | +4.0 | Lowest score — floating upright with eyes open (reads as IK bug); thin grey rope; **novel audit**: must be sharpened wire coat hanger shoved into mouth, hooked on clothesline, zip & snap plummeting flat face-down! |
| **Roster Mean** | **35.0** | **41.4** | **+6.4** | **#1 Lever:** Unmistakable dead corpse pose (X-eyes/closed lids, limp, grounded/dead weight) + strict Novel Accuracy + clean hard cuts (fix centered motion-blur cut ghosting at `fr=146`!). |

### Outside Panel Audit of Superseded Round 4a Renders (`bertie` & `bessie`, Dec 25 ~7:15 AM ET)
*(11 outside judges scored the old thread's pre-audit 6:27 AM ET Round 4a renders of `bertie.mp4` and `bessie.mp4`. Unanimous verdict: **superseded regression** — both kills contradicted `NOVEL.md` and added new ghosted crossfades. Round 4B re-stages both kills from scratch per `NOVEL-AUDIT.md`.)*

| Judge | R4a Bertie | R4a Bessie |
| :--- | :---: | :---: |
| Chief of Staff | 46 | 38 |
| Writer | 36 | 29 |
| Director | 38 | 31 |
| Marketing | 30 | 28 |
| Design | 40 | 33 |
| Editor | 30 | 24 |
| PM | 36 | 30 |
| Ops | 34 | 33 |
| Engineering | 36 | 30 |
| T3 Tots | 38 | 30 |
| Revenue | 41 | 36 |
| **Mean (11)** | **36.8** (R3: 46.1) | **31.1** (R3: 39.5) |

### Outside Panel Audit of Superseded Round 4a Renders (`charlie` & `harry`, Dec 25 ~8:10 AM ET)
*(11 outside judges scored the old thread's pre-audit 7:30–7:33 AM ET Round 4a renders of `charlie.mp4` and `harry.mp4`. Verdict: **superseded regression** — both kills missed the novel beats. `harry` is lowest on the roster and prioritized FIRST in the Round 4B rebuild queue.)*

| Judge | R4a Charlie | R4a Harry |
| :--- | :---: | :---: |
| Chief of Staff | 42 | 30 |
| Writer | 48 | 27 |
| Design | 44 | 27 |
| Marketing | 43 | 22 |
| Director | 42 | 24 |
| PM | 40 | 24 |
| Editor | 42 | 18 |
| Ops | 44 | 27 |
| T3 Tots | 42 | 22 |
| Engineering | 44 | 27 |
| Revenue | 46 | 30 |
| **Mean (11)** | **43.4** (R3: 47.1) | **25.3** (R3: 31.5) |

### Outside Panel Audit of Superseded Round 4a Renders (`desi` & `ivy`, Dec 25 ~9:05 AM ET)
*(11 outside judges scored the old thread's pre-audit 8:29 AM ET Round 4a renders of `desi.mp4` and `ivy.mp4`. `ivy` is strongest on the roster at 50.2, while `desi` (28.7) joins `harry` (25.3) as the two lowest — **`harry` and `desi` go FIRST in the Round 4B rebuild queue**.)*

| Judge | R4a Desi | R4a Ivy |
| :--- | :---: | :---: |
| Chief of Staff | 32 | 48 |
| Writer | 33 | 55 |
| Marketing | 24 | 46 |
| Editor | 26 | 49 |
| Director | 27 | 46 |
| PM | 28 | 51 |
| Design | 29 | 50 |
| Ops | 31 | 50 |
| T3 Tots | 24 | 51 |
| Revenue | 32 | 52 |
| Engineering | 30 | 54 |
| **Mean (11)** | **28.7** (R3: 30.8) | **50.2** (R3: 49.0) |

### Outside Panel Audit of Superseded Round 4a Renders (`tippi` & `kewpie`, Dec 25 ~10:05 AM ET)
*(11 outside judges scored the old thread's pre-audit 9:23–9:26 AM ET Round 4a renders of `tippi.mp4` and `kewpie.mp4`. Full Round 4a outside roster mean = **`36.5 / 100`** vs Round 3 `41.4` — confirming unanimous verdict that Round 4a is superseded. Panel-requested Round 4B rebuild order: **`harry`, `desi`, `bessie`, `tippi`, `bertie`, `kewpie`, `charlie`, `ivy`**.)*

| Judge | R4a Tippi | R4a Kewpie |
| :--- | :---: | :---: |
| Chief of Staff | 35 | 30 |
| Design | 34 | 41 |
| Writer | 35 | 44 |
| Marketing | 29 | 35 |
| Editor | 33 | 44 |
| Director | 30 | 47 |
| PM | 30 | 42 |
| Revenue | 37 | 47 |
| Engineering | 36 | 47 |
| T3 Tots | 35 | 45 |
| Ops | 35 | 50 |
| **Mean (11)** | **33.5** (R3: 37.6) | **42.9** (R3: 49.3) |

### Outside Panel Audit — Round 4B Live Progress (`harry`, Dec 25 10:47 AM ET)
*(First Round 4B rebuild judged by 11 outside bots: **Harry jumped +31.2 pts (`25.3 -> 56.5`)**, unanimous verdict that Harry now follows the novel and unmistakably reads as DEAD. Scores: CoS 55, Writer 61, T3 Tots 61, Revenue 58, PM 58, Marketing 57, Editor 57, Design 56, Ops 56, Director 52, Engineering 51. Grok 4.7 outside judge (`667d067d`) independently agreed: hook through chest and out back, readable winch spin and cable wrap, bloody poker-chip discs, muzzle scar and gold teeth. Next-pass Round 4C blockers logged for Harry: (1) visible hook-through-chest + reverse-angle bloody hook tip bursting out his spine with 2-4f hitstop & white flash; (2) separate red winch-lever pull insert; (3) sustained 1–1.5s lift-and-spin like a top with trailing ears/mustache & loop-by-loop tightening cable coils; (4) **8–12 thin poker-chip discs** instead of 3–4 thick slabs, with chips sliding/rolling across floor; (5) prominent muzzle scar & glinting pointed gold teeth; (6) replace grey hex-nut debris with red chip gore & sparks; (7) kill-specific Sonny button — flick a chip or flip a gold tooth — + fix iris side-matte & cut static tail.)*

### Outside Panel Audit — Round 4B Live Progress (`desi` & `bessie`, Dec 25 11:16 & 11:45 AM ET)
*(11 outside bots judged Round 4B `desi` and `bessie`: **Desi jumped +19.4 pts (`28.7 -> 48.1`)**, **Bessie jumped +14.3 pts (`31.1 -> 45.4`)**. Grok 4.7 outside judge (`ccb72622`, finished 12:03 PM ET) independently scored **desi 49** and **bessie 46**, confirming 100% of the panel's R4C fixes: performed on-screen beak shove/zip/snap/flat face-down splat for Desi, side CU edge-first LP slice/key pop/bowling roll through DJ booth & real glass doors + warm-white rim & bold X-eyes for Bessie, and breaking the shared red-club/oval-rug template.)*

| Judge | R4B Desi | R4B Bessie |
| :--- | :---: | :---: |
| Chief of Staff | 62 | 47 |
| Writer | 49 | 50 |
| T3 Tots | 54 | 48 |
| Editor | 54 | 47 |
| Marketing | 49 | 46 |
| Design | 47 | 42 |
| Revenue | 44 | 46 |
| Ops | 44 | 46 |
| Director | 44 | 43 |
| Engineering | 41 | 44 |
| PM | 41 | 40 |
| **Mean (11)** | **48.1** (R4a: 28.7, +19.4) | **45.4** (R4a: 31.1, +14.3) |

**Round 4C blockers logged from Desi + Bessie + Shared-Template Panel Note:**
- **Desi (11/11):** (1) Punch-in insert of sharpened wire hanger going INTO screaming open beak (2-4f hitstop), then cut to hook catching taut overhead clothesline spanning frame; (2) real side-tracking zip along line with smear frames, speed lines & dangling legs -> wire rips free with white snap frame + hitstop (+ optional look-down beat) -> hard plummet; (3) end **FLAT face-down** with squash splat, clean inked X-eyes (head turned to camera), hanger jutting from beak, and **ONE lone feather see-sawing down** (kill confetti storm); (4) add beak mustache & readable leg spurs, fix stegosaurus-like orange spike wedges.
- **Bessie (11/11):** (1) Side-angle close-up of classic black 12" LP sliding edge-first into open mouth -> cheeks split ear-to-ear in one smear pass with ink cuts + hitstop -> **brass front-door key pops out of mouth** (glint/spin/ping) and Sonny catches it (kill grey headphone ring on head); (2) fold Bessie into a ball (squash) -> Sonny bowling wind-up -> roll with spin blur across checkerboard **THROUGH the splintering DJ booth AND out through the actual turquoise Art Deco glass doors** (hard shatter + follow camera + STRIKE card/pins sting; remove freestanding mirror panels); (3) end past broken doors among cool glass shards (no clashing tangerine sparks), folded & limp, bold inked X-eyes (replace yellow crescents), well-lit ear-to-ear smile, warm-white rim light separating black/dark fur from purple floor.
- **Shared Template (11/11 across all 8 bosses):** (1) Replace identical static Sonny red-club loiter with **kill-specific Sonny buttons** and cut static hold before iris to ~0.5 s (Desi: pluck clothesline/flick hanger rust; Bessie: twirl/pocket key or bowling follow-through; Harry: flick chip/flip gold tooth); (2) replace stamped oval "rug" blood pool with **organic ink splats growing from wound/body** (Bessie: smear trail along roll path); (3) crisp hard cuts with anticipation + squash on every hit, white impact frame + 2-4f hitstop on each key beat, break locked wide shot at key beat, and replace shared Shot 2 Sonny close-up template; (4) push 1930s ink outline & film-grain pass.

**Extra Round 4B requirements locked from this panel:**
- **Tippi ("Tooth to Tailbone"):** Thick reflective blunt-end **chrome dance pole** with ripped floor flange (ZERO blade/spear tip!), entry straight into open screaming beak + exit below tailbone, jam into stage floor, stepped **gravity slide ALL THE WAY DOWN into a crumpled limp heap at the base** (wings collapsed straight down, head lolled, X-eyes, drifting feathers, blood running down pole into irregular base pool, warm-white follow-spot + rim light, ELEVATOR glow + Sonny eyeing elevator).
- **Kewpie ("The Explosion"):** Launcher barrel jammed directly into Kewpie's open mouth, **start belly at normal size** in Shots 1–3 so staged rapid-fire inflation builds unmistakably (`0.82 -> 1.25 -> 1.75 -> 2.25x` balloon stretch hold), then **drawn ink-outlined comic starburst POP** -> **flat deflated ruptured sprawl on engine grating** (X-eyes, tongue out, splayed limbs, shredded mustard shirt, rolling balls/pins, 7th pin wobbles & topples `"STRIKE!"`, Sonny keeps smoking launcher only slung cleanly over shoulder, cool steel-white rim light).

**Extra Round 4B requirements locked from this panel:**
- **Desi (FIRST with Harry in rebuild queue):** Clear sharpened wire coat-hanger silhouette -> rammed into screaming open beak -> hooked over overhead clothesline -> lateral zip stripping golden feathers -> wire snaps/rips free with brief Coyote-style hang beat -> plummet & **flat grounded splat** (splayed limbs, X-eyes, irregular splat stain, lone feather drifting down, swaying snapped wire overhead — NEVER upright!). Thin curled beak mustache + leg spurs.
- **Ivy ("GET LIT"):** Front half adds Tiffany base shoved in beak + cord plugged into wharf socket with spark/hitstop + **purple wisteria stained-glass shade** (zero rainbow dome) glowing during shock -> keep 2–3f Cuphead X-ray skeleton strobe -> **ZERO red blood** (pure charred soot/smoke/embers + scorch halo) -> animated teeter/fold/squash crash onto crate -> bulb flickers twice & pops out while Sonny blows on scorched fingers.

**Extra Round 4B requirements locked from this panel:**
- **Charlie:** Feature the **butcher's twine leg-binding beat** (trussing all 8 jointed crab legs together rather than cleaver hacking), shove Claude **eyestalks/headfirst into a visibly snug/too-small boiling copper pot** jammed down with Sonny's weight/boot until broth boils over onto the cobbles, give the mouse his Chaplin toothbrush mustache + eyestalk reins (flung off into flour without stealing the final focus), end on tied legs jutting out & twitching still + rattling lid/white flag + kill-specific Sonny salt/taste beat.
- **Harry (FIRST in rebuild queue):** Front-3/4 forged **tow hook through chest** (3–4f hitstop, white flash, exit burst), **winch spin** wrapping Harry in tightening steel cable coils, **delayed split into neat cartoon cold-cut/poker-chip stacked discs** (red ring + white center, `"HARRY"` chest patch readable, head disc wobbles/slides off top, red cap lands, empty hook swings overhead, blood seeps from stack, NEVER upright!).

**Extra Round 4B requirements locked from this panel:**
- **Zero ghosted crossfades on ANY shot cut** (`fr=21, 28, 36, 53, 76, 98, 115, 130, 146`): enforce `motion_blur_position = "START"` + `motion_blur_shutter = 0.0` on every cut edge and hitstop frame.
- **Bertie:** Grounded ribbed galvanized metal trash can (ZERO wooden barrel/pallet), on-screen forehead bottle smash leaving Sonny holding only the broken bottle neck, on-screen accordion fold + denting can, crooked lid clang over X-eyed face/ears/paw, blood seeping from base seams, and **Sonny tossing the broken bottle neck into the can** as his kill-specific button reaction.
- **Bessie:** Zero waist bisection; **classic grooved black vinyl LP stays visibly lodged edge-first in her crimson ear-to-ear Chelsea smile**; **establish turquoise Art Deco glass double-doors in the opening wide**, then bowl curled Bessie across the checkerboard straight through the shattering/swinging doors; end on crumpled foreground X-eyed Bessie beyond the shattered doors with lodged vinyl, blood trail, warm-white rim light, DJ turntable needle-scratch wobble, and Sonny flipping the brass front-door key. *(Canon note: Bessie is a lavender-purple flapper figure per `GDD.md`/`bessie-turnaround.jpeg` — warm-white rim light separates her cleanly from the purple ballroom.)*

### Round 4B (Novel-Accurate + Outside-Panel Calibrated) Execution Plan
*(Note: The prior council thread started an uncommitted Round 4a render pass before the outside-panel feedback and novel audit arrived. Those queues are left undisturbed until completion; their diffs and contact sheets are audited as a candidate, preserving helpful lookdev/rig upgrades while replacing every novel deviation and outside-panel blocker documented in [`NOVEL-AUDIT.md`](NOVEL-AUDIT.md).)*

1. **Fix Root-Cause Cut Ghosting (`build_fatality.py`):** Switch `motion_blur_position = "START"` and set `motion_blur_shutter = 0.0` on every cut frame (`cut_frames`) and hitstop frame — 100% eliminating the ghosted crossfade at `fr=146` and all shot cuts. Add gentle 1930s **projector gate weave** (`±0.0012`, WCAG 0 Hz-safe) and a crisp **1930s cartoon iris-out** on the final ~10 frames (`fr=186..195`).
2. **Fix All 8 Novel Deviations + Sonny (`NOVEL-AUDIT.md`):**
   - **Sonny:** Chipped canine tooth, stippled jowl stubble, slipping suspender loop, draped frayed burgundy ball-shining towel (not a round red-spotted ball), and **8 kill-specific finale reactions**.
   - **Bertie:** Galvanized ribbed industrial metal **TRASH CAN** + popping metal lid; forehead glass bottle smash (shards + whiskey + flying gold tooth); accordion-fold slams into can; battered X-eyed bear face + little round ears + limp paws poking out; lid clang + red drip button gag.
   - **Charlie:** **8 jointed crab legs**, **Chaplin toothbrush mustache**, **eyestalk reins**; readable steel cleaver crack + white flash/smear -> **butcher's twine binding all 8 legs** -> **headfirst slam into boiling stockpot** with **broth boil-over** (no blood rug!), X-eyed eyestalks drooping over rim, flour-dusted mouse surviving in panic + claw white flag / rattling lid button gag.
   - **Desi:** **Sharpened wire coat hanger** (kill invented garrote & rope noose!), beak mustache + leg spurs; hanger jammed into wide-open beak -> hooked onto overhead clothesline -> zip & plucked-rooster feather burst -> **wire snaps & Desi plummets flat face-down with squash & bounce** (grounded limp X-eyed corpse, coat hanger protruding from beak, lone golden feather drifting down + swaying snapped wire).
   - **Tippi:** **Heavy chrome dance pole** (with flange), silver glove claws, beauty mark, raven tail; **"Tooth to Tailbone"** impale through open yellow beak out lower spine -> pole planted into stage floor (wood crack + curtain swing) -> **gravity slide down shaft with squash**, collapsed limp wings, lolled X-eyed head, bright warm-white Broadway follow-spot + rim light, blood dripping down shaft, drifting feathers + pole quiver + ELEVATOR glow.
   - **Bessie:** **"The Chelsea Smile" + "Strike"** — 12" vinyl LP jammed edge-first into screaming mouth (white flash + jagged crimson ear-to-ear slash + **brass front-door key** pops out) -> fold Bessie & **bowl her like a bowling ball** -> smash through DJ booth & **exploding Art Deco glass doors**! Close camera on foreground grounded X-eyed Chelsea-smile corpse + dangling broken headphone + warm-white spotlight rim + wobbling scratched vinyl & Sonny flipping the brass key!
   - **Harry:** **Facial scar + pointed gold teeth**; front-facing **tow hook through chest & out back** -> **motorized winch spins Harry like a top wrapping 5 steel cable coils tighter & tighter** -> whip-yank **delayed split** -> **tumbles into 4–5 stacked cross-section deli-meat discs** (red meat + central white spine vertebra + `"HARRY"` chest disc) + oil/crimson spreading ONLY after impact! Warm sodium rim light; button gag: X-eyed bulldog head disc slowly slides off the top of the stack & plops onto the floor!
   - **Ivy:** Repainted **Art Nouveau purple wisteria & amber/bronze leaded Tiffany glass** (`tiffany_lamp.png` — zero beach ball!), pillbox netted veil, power cord + sparking wharf outlet; lamp base shoved in beak + purple shade jammed on head -> plug in -> **2–3f Cuphead X-ray owl skeleton strobe** (WCAG PASS) -> **animated teeter/fold/squash fall onto solid `"IMPORTS"` crate, shade landing last** -> **blackened charred soot scorch** (zero blood lake!) + spilled pearls + clear X-eyed owl face; button gag: purple lamp flickers twice & pops out!
   - **Kewpie:** Drawn **ink-outlined jagged 1930s starburst** (kill flat yellow square placeholder!), fix `Kewpie_TuxBack` clipping; launcher jammed to mouth -> **1f squash impact** + rapid-fire bowling balls -> **extreme splayed-limb balloon over-inflation** (purple-flushed cheeks) -> **KABOOM starburst pop** blasting bowling balls & shredded mustard shirt through the 10-pin rack -> readable deflated X-eyed sprawl + cool steel-white rim separating pink from brown boiler room! Button gag: **one last striped pin wobbles & topples ("STRIKE!") while fallen pins keep rolling & boiler vents steam**!
3. **11-Judge Council Loop (5 Opus 5.5 + 5 Neon + 1 Grok 4.7 Outside Calibrator):** Render full chunked 1920×1080 48-sample MP4s, generate 2 fps + 4 fps contact sheets & full-res stills of contact, collapse, and final pose, and iterate until **all judges score ≥90/100 on all 8 bosses (including Novel Accuracy)**.

---

## Round 4B Council Audit — Novel-Accurate Rebuilds & Hard Cuts (`commit 2283539`, 1920×1080, 48-sample EEVEE, WCAG PASS 8/8)

**Quota note (reported plainly):**
- **5 × Claude Opus 5.5 (`antigravity`)**: All 5 slots failed immediately with Antigravity third-party quota reached (`Resets in ~141h39m`).
- **1 × Grok 4.7 (`cursor`, Outside Calibrator)**: Failed immediately with Cursor weekly usage limit reached (`Resets in 1 day`).
- **5 × Gemini 4 Neon (`antigravity`, `thought_level: "high"`)**: All 5 completed full read-only audits directly from the 1080p Round 4B `2fps`/`4fps` contact sheets and 7 full-res stills (`contact_f054`, `beat2_f103`, `beat3_f120`, `climax_f135`, `cut146_f146`, `finale_f176`, `tail190_f190`), calibrated strictly against the Outside Panel bar (`Harry 56.5`, `Desi 48.1`, `Bessie 45.4`).

| Judge | Model | Specialty | Bertie | Charlie | Desi | Tippi | Bessie | Harry | Ivy | Kewpie | Judge Mean |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Neon-1** | Gemini 4 Neon (`high`) | Art Direction & Novel | 48 | 55 | 48 | 43 | 45 | 58 | 62 | 52 | **51.4** |
| **Neon-2** | Gemini 4 Neon (`high`) | Anim, Weight & Payoff | 53 | 56 | 48 | 44 | 48 | 59 | 62 | 58 | **53.5** |
| **Neon-3** | Gemini 4 Neon (`high`) | Camera, Cuts & Mobile | 52 | 56 | 48 | 43 | 46 | 57 | 61 | 55 | **52.3** |
| **Neon-4** | Gemini 4 Neon (`high`) | Lighting & Stage | 55 | 58 | 49 | 45 | 47 | 56 | 58 | 53 | **52.6** |
| **Neon-5** | Gemini 4 Neon (`high`) | Gore/VFX & Tech QA | 57 | 62 | 47 | 43 | 46 | 57 | 61 | 54 | **53.4** |
| **Opus-1..5** | Claude Opus 5.5 | *(Quota reached: 141h)* | — | — | — | — | — | — | — | — | — |
| **Grok-Outside** | Grok 4.7 (`cursor`) | *(Weekly limit: 1 day)* | — | — | — | — | — | — | — | — | — |
| **Boss Mean (5)** | — | — | **53.0** | **57.4** | **48.0** | **43.6** | **46.4** | **57.4** | **60.8** | **54.4** | **52.6** |

**Round 4B Summary:** **Council Mean = `52.6 / 100`** (**+16.1 pts** vs Round 4a outside mean `36.5`, **+11.2 pts** vs Round 3 outside mean `41.4`; **0/40 cells ≥ 90**). Calibration accuracy vs live outside panel anchors is within `≤1.0 pt` (`Harry 57.4 vs 56.5`, `Desi 48.0 vs 48.1`, `Bessie 46.4 vs 45.4`).

### Round 4B Verified Wins (5/5 Consensus)
1. **100% Ghost-Free Hard Cuts (`cut146_f146`):** All 8/8 bosses cut razor-clean with zero double-exposure crossfades.
2. **Drawn Ink Starbursts & WCAG Delivery:** Flat yellow square placeholder flashes eliminated; 8/8 native 1920×1080 BT.709 H.264 MP4s (`25.50 MB` total) PASS WCAG 2.3.1.
3. **Novel Kill Architecture Leaps:** Harry (`+32.1` vs R4a), Ivy (`60.8`), Charlie (`57.4`), Kewpie (`54.4`), Bertie (`53.0`) now stage recognizable novel kills with clear dead reads.

### Round 4B Unanimous Consensus Blockers (Driving Round 4C / 4D Overhaul)
1. **Aspect-Squeezed Vertical-Pill Iris (6/8 bosses):** `bertie`, `desi`, `tippi`, `bessie`, `harry`, `kewpie` were rendered before the circular iris fix (already patched in working tree for Round 4C!).
2. **Oversized Opaque Starbursts Blocking Contact Anatomy (8/8):** Shrink/offset starbursts so weapon-to-target hits (bottle-on-brow, pole-in-beak, LP-in-mouth, hanger-in-beak, hook-in-chest, Ivy X-ray ribcage) stay 100% visible!
3. **Shared Opening Template, Identical Shot 6 Red-Paddle Wipe & Static Tail Hold (8/8):** Replace Sonny's rigid burgundy paddle-wipe & frozen A-pose with 8 live kill-specific buttons continuing into the circular iris; fix `FATALITY` stamp band (`y=59..78%`) overlap on 7/8 finales; eliminate double-floor horizon seams and boost 50/50 noir chiaroscuro + visible film grain.
4. **Top Per-Boss Fixes:**
   - **Tippi (`43.6`):** Stop standing upright on both feet with open yellow eyes — drive blunt chrome dance pole visibly into open beak & out tailbone, animate gravity slide all the way into a crumpled limp heap at the base with bold black X-eyes, remove floating curtain pillar & unclip `ELEVATOR` / `climax_f135` head.
   - **Bessie (`46.4`):** Delete freestanding mid-floor turquoise mirror panels, shatter the real Art Deco double doors, keep grooved LP visibly lodged in crimson Chelsea smile with bold X-eyes, fix oversized Saturn-ring headphones & floating key clip.
   - **Desi (`48.0`):** Uncrop `climax_f135` head, land flat face-down with bold black X-eyes (kill bright white eye washout), stick bent coat hanger out of his **beak** (not back), keep slippers off feet, and cap debris to 10 feathers + 1 drifting hero feather.
   - **Bertie (`53.0`):** Fix apron/legs clipping through trash-can wall in `beat2_f103`, tilt crooked lid higher so both bear ears & X-eyes read cleanly, delay blood pool until slam, separate towel from tossed bottle neck.
   - **Kewpie (`54.4`):** Kill blinding white floor specular streak under snout, remove obstructing right-side boiler pipe, sling smoking launcher over shoulder (not hip/groin), keep Beats 2–3 mouth-fed, replace spiked red belly shell with shredded mustard `"KEWPIE"` shirt + visible wobbling 7th pin `"STRIKE!"` topple.
   - **Charlie (`57.4`):** Animate butcher's twine leg-binding beat on-screen, drape X-eyed crab eyestalks visibly over pot rim, attach white flag to an actual cooked claw (not floating toothpick), replace 3 flat brown pot ovals with frothy boil-over drips, bring Chaplin-mustached mouse cleanly into frame.
   - **Harry (`57.4`):** Show actual crane tow-hook entry + reverse back-exit burst + red winch-lever pull + sustained top-spin with tightening steel cable coils + **8–12 thin poker-chip slices** (un-cropped `f135` head, legible `"HARRY"` patch, bold muzzle scar & pointed gold teeth, red chip gore instead of grey hex-nuts, kill-specific Sonny gold-tooth/chip button).
   - **Ivy (`60.8`):** Delete giant solid-white emissive orb over wharf outlet, clear starburst off X-ray ribcage, animate articulated knee-fold crate crash (no stiff plank or dress/shade clipping through crate), visibly char/soot-darken gown & crate with curling smoke wisps, relax vertical upper wing, and animate Sonny blowing inked smoke off fingers as purple Tiffany shade flickers twice & pops out.

---

## Round 4C Council Audit — Performed Signature Beats, Organic Splatter & Circular Iris (10-Judge Neon Council, 1920×1080, 48-sample EEVEE, WCAG PASS 8/8)

**Build audited:** Round 4C rebuild across all 8 bosses (`build_fatality.py`, `materials.py`, `mesh_utils.py`, `gore.py`, `stages.py`, `characters.py`, `choreography.py`), 1920×1080 30 fps H.264 High@L4.1 (`25.54 MB` total, 8/8 WCAG 2.3.1 PASS), audited from `_build/audit_r4c/` (`{boss}_sheet.png`, `{boss}_hero2x2.png`, `{boss}_finale_1080p.png`).  
**Quota note:** Claude Opus 5.5 remains quota-limited until Dec 31 11:59 AM ET, so all 10 council seats (5 Opus-1..5 specialty stand-ins + 5 Neon-1..5 specialty seats) ran on **plain Gemini 4 Neon (`high`)** ruthlessly calibrated against the outside-panel bar (`Harry 56.5`, `Desi 48.1` / Grok `49`, `Bessie 45.4` / Grok `46`).

| Judge | Model | Specialty | Bertie | Charlie | Desi | Tippi | Bessie | Harry | Ivy | Kewpie | Judge Mean |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Judge 1 (Opus-1)** | Gemini 4 Neon (`high`) | Modeling & Novel Fidelity | 73 | 56 | 64 | 58 | 47 | 71 | 66 | 61 | **62.0** |
| **Judge 2 (Opus-2)** | Gemini 4 Neon (`high`) | Animation & Choreography | 71 | 63 | 66 | 56 | 54 | 76 | 70 | 61 | **64.6** |
| **Judge 3 (Opus-3)** | Gemini 4 Neon (`high`) | Cinematography & Pacing | 75 | 65 | 66 | 59 | 42 | 72 | 64 | 63 | **63.3** |
| **Judge 4 (Opus-4)** | Gemini 4 Neon (`high`) | Lighting & Lookdev | 65 | 61 | 57 | 63 | 44 | 66 | 68 | 59 | **60.4** |
| **Judge 5 (Opus-5)** | Gemini 4 Neon (`high`) | Gore/VFX, Set & Tech QA | 69 | 62 | 66 | 57 | 49 | 71 | 55 | 60 | **61.1** |
| **Judge 6 (Neon-1)** | Gemini 4 Neon (`high`) | Art Direction & 1930s Style | 76 | 75 | 68 | 62 | 54 | 74 | 77 | 63 | **68.6** |
| **Judge 7 (Neon-2)** | Gemini 4 Neon (`high`) | Weight & MK Payoff | 57 | 47 | 61 | 49 | 46 | 66 | 56 | 58 | **55.0** |
| **Judge 8 (Neon-3)** | Gemini 4 Neon (`high`) | Framing & Mobile Readability | 68 | 46 | 58 | 54 | 34 | 66 | 69 | 64 | **57.4** |
| **Judge 9 (Neon-4)** | Gemini 4 Neon (`high`) | Lighting & Stage Design | 62 | 61 | 58 | 60 | 46 | 64 | 66 | 65 | **60.3** |
| **Judge 10 (Neon-5)** | Gemini 4 Neon (`high`) | Gore/VFX & Compositing | 61 | 51 | 58 | 52 | 38 | 64 | 62 | 54 | **55.0** |
| **R4C Internal Mean** | **10 Judges** | — | **67.7** | **58.7** | **62.2** | **57.0** | **45.4** | **69.0** | **65.3** | **60.8** | **60.8** |
| **Δ vs R4B Internal** | — | — | **+14.7** | **+1.3** | **+14.2** | **+13.4** | **-1.0** | **+11.6** | **+4.5** | **+6.4** | **+8.2** |
| **Latest Outside Mean** | 11-Bot (+ Grok 4.7) | R4B (`H/D/B`) / R3 (`rest`) | *46.1* | *47.1* | *48.1 (49)* | *37.6* | *45.4 (46)* | *56.5* | *49.0* | *49.3* | — |

**Round 4C Summary:** **Grand Mean = `60.8 / 100`** (**+8.2 pts** vs R4B `52.6`; **0/80 cells ≥ 90**). Huge gains on `bertie` (`+14.7`), `desi` (`+14.2`), `tippi` (`+13.4`), `harry` (`+11.6`), and `kewpie` (`+6.4`); `bessie` (`45.4`) regressed slightly due to the DJ booth blocking her corpse face and the impact flash landing on `hero2x2` frames.

### Round 4C Unanimous 10/10 Consensus Blockers Driving Round 4D
1. **Unobstructed, Anatomically Dead X-Eyed Finales (`bessie`, `tippi`, `charlie`, `desi`, `ivy`, `kewpie`):**
   - **`bessie` (`45.4`):** Foreground tilted `dj_left` completely hides Bessie's face/X-eyes/Chelsea smile, duplicate right booth sits intact, Sonny's head crops off the top edge (`bessie_finale_1080p`), Sonny photobombs Beat 3 (`f120`), vinyl hides Sonny's face in Shot 2A, and white flash/haze washes out `f55`/`f122`.
   - **`tippi` (`57.0`):** Yellow half-closed eyelids render *over* her X-eyes (so she looks sleepy/alive, NOT X-eyed!), pole stands behind her neck instead of piercing beak-to-tailbone, wings shrink to stubs, and climax `f120` chops her head off.
   - **`charlie` (`58.7`):** Copper pot lid hides Claude's cracked carapace and X-eyed eyestalks completely, white surrender flag floats detached in mid-air, mouse looks wide-eyed/alive clipping into rim, and Claude starts overlapping the pot before hoist/cram.
   - **`desi` (`62.2`):** Tail plume sticks 90° straight up vertically on prone corpse, coat hanger sits on collar instead of jutting from open beak, snapped wire stubs poke frame edges, and Shot 2A faces Sonny's back.
   - **`ivy` (`65.3`):** Giant unshaded white sphere placeholder on outlet (`f84..122`) + lingering white halo behind her dead head, stiff horizontal plank corpse with rigid 90° upward top wing, purple Tiffany shade clipping straight through the solid crate wall, and uncharred gown.
   - **`kewpie` (`60.8`):** Missing 2–3f inked **KABOOM** detonation starburst between `f144` and `f156`, giant blinding white floor specular hotspot orb directly beneath blood pool, unexplained spiked red mace-ball replacing shredded mustard `"KEWPIE"` shirt tatters, cropped vertical stovepipe launcher, and clipping white tuxedo spikes during inflation.
   - **`bertie` (`67.7`):** Hovering trash-can lid floating inches above Bertie's head, bottle neck hovering detached from Sonny's hand (`f60..72`), vertical elevator sink into can instead of accordion fold, two white holes in blood pool, missing flying gold tooth.
   - **`harry` (`69.0`):** Stray floating yellow tooth/cone by Sonny's left shoulder (`f176`), Shot 2A gloves blocking Sonny's face, Harry's head cropped at top during spin (`f120..132`), and featureless pink meat discs missing white spine vertebra + `"HARRY"` chest patch.
2. **Global Lookdev, Floor Specular & Horizon Seam Fixes (All 8 Bosses):**
   - Clamp floor roughness (`>= 0.90`) & `Specular IOR Level <= 0.04` on all 8 stage floors to eradicate every floor specular hotspot orb (`kewpie`, `charlie`, `bertie`, `bessie`, `tippi`).
   - Eliminate the thin horizontal 3D-backdrop floor seam cutting mid-frame (`harry`, `kewpie`, `ivy`, `bertie`, `bessie`, `tippi`) with a ground-plane-to-backdrop blend skirt + horizon fog fade.
   - Fix Sonny's floating rigid right-hip suspender hoop and break his repetitive stiff Shot 6 front-facing A-stance into 8 dynamic contrapposto kill-specific poses with bespoke Shot 6 camera angles.
   - Ensure crisp 2.39:1 safe-zone headroom on every shot (`Shot 2A`, `climax`, `Shot 6`) and make film grain + circular iris clearly visible in audit contact sheets (include `fr=192` iris tile in sheets!).

---

## Round 4D Council Audit — Unobstructed Finales, Matte Floors, Circular Iris & Charred Ivy (10-Judge Neon Council, 1920×1080, 48-sample EEVEE, WCAG PASS 8/8)

**Build audited:** Round 4D overhaul (`materials.py`, `stages.py`, `gore.py`, `build_fatality.py`, `characters.py`, `choreography.py`), 1920×1080 30 fps H.264 High@L4.1 (`25.55 MB` total, 8/8 WCAG 2.3.1 PASS), audited from `_build/audit_r4d/` (`{boss}_sheet.png` including `fr=190` circular iris tile 16, `{boss}_hero2x2.png`, `{boss}_finale_1080p.png`).

| Judge | Model | Specialty | Bertie | Charlie | Desi | Tippi | Bessie | Harry | Ivy | Kewpie | Judge Mean |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Judge 1 (Opus-1)** | Gemini 4 Neon (`high`) | Modeling & Novel Fidelity | 66 | 68 | 59 | 55 | 54 | 62 | 65 | 57 | **60.8** |
| **Judge 2 (Opus-2)** | Gemini 4 Neon (`high`) | Animation & Choreography | 68 | 69 | 64 | 56 | 58 | 74 | 65 | 62 | **64.5** |
| **Judge 3 (Opus-3)** | Gemini 4 Neon (`high`) | Cinematography & Pacing | 73 | 71 | 61 | 65 | 63 | 76 | 74 | 66 | **68.6** |
| **Judge 4 (Opus-4)** | Gemini 4 Neon (`high`) | Lighting & Lookdev | 55 | 63 | 53 | 62 | 58 | 64 | 67 | 68 | **61.3** |
| **Judge 5 (Opus-5)** | Gemini 4 Neon (`high`) | Gore/VFX, Set & Tech QA | 75 | 74 | 70 | 72 | 64 | 74 | 71 | 73 | **71.6** |
| **Judge 6 (Neon-1)** | Gemini 4 Neon (`high`) | Art Direction & 1930s Style | 67 | 70 | 60 | 64 | 59 | 69 | 71 | 56 | **64.5** |
| **Judge 7 (Neon-2)** | Gemini 4 Neon (`high`) | Weight & MK Payoff | 72 | 82 | 70 | 62 | 64 | 80 | 76 | 68 | **71.8** |
| **Judge 8 (Neon-3)** | Gemini 4 Neon (`high`) | Framing & Mobile Readability | 61 | 72 | 53 | 67 | 54 | 64 | 74 | 62 | **63.4** |
| **Judge 9 (Neon-4)** | Gemini 4 Neon (`high`) | Lighting & Stage Design | 54 | 61 | 50 | 58 | 55 | 66 | 72 | 63 | **59.9** |
| **Judge 10 (Neon-5)** | Gemini 4 Neon (`high`) | Gore/VFX & Compositing | 63 | 68 | 62 | 67 | 58 | 69 | 74 | 73 | **66.8** |
| **R4D Internal Mean** | **10 Judges** | — | **65.4** | **69.8** | **60.2** | **62.8** | **58.7** | **69.8** | **70.9** | **64.8** | **65.3** |
| **Δ vs R4C Internal** | — | — | **-2.3** | **+11.1** | **-2.0** | **+5.8** | **+13.3** | **+0.8** | **+5.6** | **+4.0** | **+4.5** |
| **Latest Outside Mean** | 11-Bot (+ Grok 4.7) | R4B (`H/D/B`) / R3 (`rest`) | *46.1* | *47.1* | *48.1 (49)* | *37.6* | *45.4 (46)* | *56.5* | *49.0* | *49.3* | — |

**Round 4D Summary:** **Grand Mean = `65.3 / 100`** (**+4.5 pts** vs R4C `60.8`, **+12.7 pts** vs R4B `52.6`; **0/80 cells ≥ 90**, peak cells `charlie 82`, `harry 80`, `ivy 76`, `bertie 75`). Massive jumps on `bessie` (`+13.3`), `charlie` (`+11.1`), `tippi` (`+5.8`), `ivy` (`+5.6`), and `kewpie` (`+4.0`).

### Round 4D Unanimous Consensus Blockers Driving Round 4E
1. **Tile 16 Circular Iris Centered on `(0.5, 0.5)` (10/10):** Slices Sonny in half on the left rim and clips corpses on the right across all 8 bosses — project each boss's dead X-eyed head to camera UV and track `IrisOutMask` center onto the boss punchline!
2. **Stage Floor-to-Backdrop Horizon Seams & `desi` Sky-Dome Rim (9/10):** Raise `_create_curved_cyclorama` height `8.4 -> 14.5` (kills `desi` moon rim cut), remove dark circular radial floor trench (`vig` outer lifted), soften `bertie`/`bessie` checker contrast, and add subtle architectural transition bases.
3. **Hard CONSTANT Cel Shading + Visible 1930s Celluloid Grain (8/10):** Convert soft grey CG gradients on Sonny's muzzle/gloves/trousers and props to crisp `CONSTANT` 2–3 step gouache cel bands and raise `FilmGrainNoise` visibility (`0.22`).
4. **Per-Boss Zero-Clipping Finale & Contact Fixes (10/10):**
   - **`kewpie`:** Move fallen `last_pin` further left completely off Kewpie's X-eyed face; sling brass cannon over Sonny's shoulder; drop elevated legs flat; flatten ruptured mustard shirt sprawl.
   - **`bessie`:** Clear `dj_left` out from behind Sonny's legs; lay `v_proj` vinyl FLAT horizontally (`rot.x = pi/2`); contour Chelsea smile flush to face; kill upper-right door corner specular firefly; fix T11 upright pop & T6-7 black-on-black contrast; keep vinyl visible in Shot 2A.
   - **`bertie`:** Raise `trash_lid` (`z=1.76`) cleanly ABOVE right bear ear (zero metal-through-ear clipping!); delay bottle break 2f so `f56` shows intact forehead smash; prevent leg/apron can-wall clipping on T9–10.
   - **`harry`:** Move 3D red facial scar off Harry's left X-eye onto cheek/jaw; flip gold tusks upward into true bulldog underbite; widen T12 headroom; separate `cap_floor` from meat disc; shift lever box left away from Sonny's ear.
   - **`charlie`:** Offset cleaver blade cleanly behind Claude's eyestalks on T6 (zero eyeball-through-blade!); arch rim eyestalks UP over copper rim; lower `pot_lid` onto rim; fix mouse 50/50 light split.
   - **`tippi`:** Pull T12 climax camera back so Tippi's head NEVER crops off top; align pole visibly through open beak with blood streaks; unhide opera-gloved arms + silver claws draped on floor; slump torso & wings limp; turn Sonny 3/4 toward `ELEVATOR`.
   - **`desi`:** Pull T12 climax camera back & move starburst to ground impact; drop rigid 45° yellow legs flat; sculpt barbed quill feather; orient coat hanger broadside into open beak & bring hanger into Shot 2A.
   - **`ivy`:** Lift charred Ivy cleanly onto crate top (zero dress-through-solid-wood clip!), uncross dog-bone gloves, restore drooping mottled wings, angle purple Tiffany shade in 3/4 bell profile, swap cyan shards to purple-amber stained glass, clear starburst off T9 X-ray skeleton, add curling inked smoke wisp off Sonny's fingers.

---

## Round 4E Council Audit — Corpse-Tracked Iris, Constant Gouache Cel & Clipping Fixes (10-Judge Neon Council, 1920×1080, 48-sample EEVEE, WCAG PASS 8/8)

**Build audited:** Round 4E overhaul (`build_fatality.py`, `materials.py`, `stages.py`, `gore.py`, `characters.py`, `choreography.py`), 1920×1080 30 fps H.264 High@L4.1 (`25.29 MB` total, 8/8 WCAG 2.3.1 PASS, `lumΔ=0.388–0.460`), audited from `_build/audit_r4e/` (`{boss}_sheet.png`, `{boss}_hero2x2.png`, `{boss}_finale_1080p.png`).

| Judge | Model | Specialty | Bertie | Charlie | Desi | Tippi | Bessie | Harry | Ivy | Kewpie | Judge Mean |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Judge 1 (Opus-1)** | Gemini 4 Neon (`high`) | Modeling & Novel Fidelity | 69 | 67 | 62 | 57 | 59 | 70 | 66 | 62 | **64.0** |
| **Judge 2 (Opus-2)** | Gemini 4 Neon (`high`) | Animation & Choreography | 66 | 65 | 61 | 54 | 62 | 75 | 68 | 70 | **65.1** |
| **Judge 3 (Opus-3)** | Gemini 4 Neon (`high`) | Cinematography & Pacing | 72 | 71 | 64 | 67 | 66 | 79 | 75 | 71 | **70.6** |
| **Judge 4 (Opus-4)** | Gemini 4 Neon (`high`) | Lighting & Lookdev | 63 | 69 | 64 | 68 | 63 | 73 | 71 | 72 | **67.9** |
| **Judge 5 (Opus-5)** | Gemini 4 Neon (`high`) | Gore/VFX, Set & Tech QA | 72 | 75 | 66 | 68 | 67 | 77 | 70 | 71 | **70.8** |
| **Judge 6 (Neon-1)** | Gemini 4 Neon (`high`) | Art Direction & 1930s Style | 73 | 75 | 64 | 68 | 64 | 76 | 74 | 67 | **70.1** |
| **Judge 7 (Neon-2)** | Gemini 4 Neon (`high`) | Weight & MK Payoff | 74 | 78 | 66 | 64 | 71 | 81 | 72 | 73 | **72.4** |
| **Judge 8 (Neon-3)** | Gemini 4 Neon (`high`) | Framing & Mobile Readability | 68 | 75 | 58 | 69 | 62 | 73 | 71 | 69 | **68.1** |
| **Judge 9 (Neon-4)** | Gemini 4 Neon (`high`) | Lighting & Stage Design | 56 | 64 | 52 | 57 | 58 | 70 | 69 | 68 | **61.8** |
| **Judge 10 (Neon-5)** | Gemini 4 Neon (`high`) | Gore/VFX & Compositing | 69 | 73 | 67 | 70 | 65 | 75 | 78 | 77 | **71.8** |
| **R4E Internal Mean** | **10 Judges** | — | **68.2** | **71.2** | **62.4** | **64.2** | **63.7** | **74.9** | **71.4** | **70.0** | **68.3** |
| **Δ vs R4D Internal** | — | — | **+2.8** | **+1.4** | **+2.2** | **+1.4** | **+5.0** | **+5.1** | **+0.5** | **+5.2** | **+3.0** |
| **Latest Outside Mean** | 11-Bot (+ Grok 4.7) | R4B (`H/D/B`) / R3 (`rest`) | *46.1* | *47.1* | *48.1 (49)* | *37.6* | *45.4 (46)* | *56.5* | *49.0* | *49.3* | — |

**Round 4E Summary:** **Grand Mean = `68.3 / 100`** (**+3.0 pts** vs R4D `65.3`, **+15.7 pts** vs R4B `52.6`; **8/8 bosses improved**; 4/8 bosses now ≥70: `harry 74.9`, `ivy 71.4`, `charlie 71.2`, `kewpie 70.0`; peak cell `harry 81`; **0/80 cells ≥ 90**).

### Round 4E Unanimous 10/10 Systemic Walls Driving Round 4F Architectural Overhaul
1. **Cyclorama UV Stretch Regression (9/10 — HUGE +8–12 pt unlock!):** Raising `_create_curved_cyclorama` height `8.4 -> 14.5` without pinning backdrop UV V-coords stretched the painted floor region vertically up the curved wall like a half-pipe/Escher bowl — pushing Bertie's bar/neon, Desi's moonlit skyline, Tippi's `ELEVATOR` marquee, Charlie's alley fence/truck, and Ivy's foggy wharf water off-frame, and exposing a dark curved floor-to-cyclorama trench seam across 7/8 venues! Fix: remap cyclorama UVs so backdrop `v=0..1` maps cleanly to `z=0..8.6` (clamped edge above `8.6` — ZERO vertical floor stretch!), add a seamless ground-to-wall horizon fade skirt + 3D architectural base trim per venue, and kill the dark radial floor vignette trench completely (`floor vig -> 0.96`).
2. **Real Visible 35mm Celluloid Film Grain + Pure `CONSTANT` Cel Everywhere (9/10):** The EEVEE compositor `FilmGrainNoise` (`mix=0.21` on `Scale=340` `OVERLAY`) gets blurred/crushed by H.264 — inject crisp animated monochrome **luma grain** (`Scale=180`, `Detail=2.0`, `ADD/SOFT_LIGHT` signed `±0.055` delta + subtle 1930s warm paper vignette) AND enforce `CONSTANT` 3-band cel shading on ALL metallic/prop/smoke/muzzle shaders (no smooth CG gradients on copper pot, trash can, launcher, Sonny's upward-tilted muzzle, or floating rock-like smoke balls!).
3. **Replace Rigid 4-Spike Red Polygon Splash Fans & Primitive Flames/Smoke (8/10):** Replace `gore.py`'s copy-pasted 4-spike dark-red polygon crown with organic inked curved splash droplets + crisp 1-frame white impact flash/starburst on `T06 f56`; upgrade `charlie` flames from 4 identical cones to sculpted flickering flame tongues & broth spray; replace floating grey pebble-spheres on `ivy`/`kewpie`/`charlie` with curved, ink-outlined cartoon curling smoke ribbons!
4. **Animate Skipped Climax Collapses On Camera + Eliminate Static Finale Sonny & Stamp Overlap (10/10):**
   - Bring all 4 skipped collapses onto camera (`T12 f134` -> `T13 f148`): `desi` wire-snap + plummet squash starburst, `tippi` gravity slide down shaft, `harry` delayed-split slice tumble, `ivy` articulated knee-fold crate crash!
   - Fix Sonny's `Shot 6` acting across all 8 bosses (true contrapposto, zero chin-up muzzle shadow, zero empty-fist freezes, real live motion across `f148..f185`) + raise `Shot 6` camera/framing slightly so corpses clear the runtime `y=59..78%` `FATALITY` stamp band cleanly and `ivy`/`bessie`/`harry` `T16` irises frame the dead X-eyed face with clean black margin!
5. **Exact Per-Boss Remaining Tech/Model Fixes (10/10):**
   - **`harry` (`74.9`):** Move `cap_floor` completely clear of right meat disc (`x=2.75, y=0.55`); shift `Prop_WinchLeverBox` further left (`x=-2.28`) so red lever knob NEVER touches Sonny's ear; add visible `"HARRY"` chest patch & white spine vertebra cross-section on meat discs + crisp facial scar on `HDisc_Head` + flip `HDisc_GoldTooth` upward; swing empty overhead hook visibly at top-right; fix `T06 f56` hook entry (kill red clown-button sphere) & `T08 f86` Sonny eye crop.
   - **`ivy` (`71.4`):** Place Ivy's torso/gown solidly ON TOP OF wooden crate planks (replace black oval hole with solid wood lid + ragged inked charred soot decals); pull `Prop_WharfOutlet` clear left (`x=-0.32`) so it NEVER stabs Ivy's chin; separate crossed white dog-bone gloves wide limp on crate; angle purple Tiffany shade in real flared leaded-glass bell profile; connect dark power cord cleanly from lamp to outlet; shift `ivy` `T16` iris center left (`0.60, 0.44`) so head/ear-tufts stay cleanly inside circle; fix right-crate translucent lantern artifact.
   - **`charlie` (`71.2`):** Start Claude cleanly LEFT of the copper pot (`x=0.72` -> zero crab-through-pot clipping in `T01–T08`!); add miniature eyestalk reins in `T01–T06`; perform visible butcher's twine leg-binding & hoist in `T09–T10`; eliminate 50/50 split shading on mouse + draw prominent Chaplin toothbrush mustache + clear mouse off hearth flame; raise `T05–T06` headroom above mouse chef hat; seat copper lid solidly on pot without clipping steam.
   - **`kewpie` (`70.0`):** Flatten Kewpie's ruptured torso cleanly (`scale=(1.18, 0.18, 0.78)`) with torn yellow `"KEWPIE"` shirt tatters (replace solid cylinder & red dome pillows) and drop BOTH pink legs & arms 100% FLAT (`z=0.14`) on the steel deck; sling brass launcher cleanly HORIZONTAL/DIAGONAL OVER SONNY'S SHOULDER (zero vertical torch/top-bar crop!); keep Beats 2–3 mouth-fed (no premature pins popping out of belly before `T12` KABOOM!).
   - **`bertie` (`68.2`):** Fix cyclorama UV so mahogany saloon bar + `"HAPPY 1935"` neon shine behind Bertie (kill half-pipe checkerboard wall!); eliminate can-wall apron/leg clipping in `T09–T10` with real over-rim hoist & accordion drop; settle metal lid flush crooked on skull/rim (zero hovering air gap); toss broken bottle neck cleanly INTO the can + animated Sonny palm-dust follow-through.
   - **`tippi` (`64.2`):** Align chrome dance pole **DIRECTLY THROUGH** Tippi's open beak & tailbone from `T06` through `T16` (kill detached red blood stick + zero off-body pole!); remove freestanding mid-floor curtain pillar (anchor curtains to full stage outer edges) and restore visible glowing `"ELEVATOR"` marquee above brass doors; animate gravity slide visibly across `T11–T12` into a truly limp slumped heap with downward-draped wings & knocked-off mini top hat on floor; remove cropped bottom yellow footlight + `T12` Sonny left-edge photobomb.
   - **`bessie` (`63.7`):** Kill the top-right door-frame specular firefly ONCE AND FOR ALL (remove glossy/metallic spec on doorframe top trim & clamp `Glare`); replace twin intact DJ booths in Shot 6 with ONE visibly splintered/toppled wreckage pile + shattered Art Deco lobby archway; fix `T06` black-on-black LP visibility (Sonny's hand gripping gleaming grooved LP edge-first into mouth, zero glass shards before `T11`!); curl Bessie cleanly into a spinning ball on-camera across `T09–T12` (zero left/bottom edge crop!); keep grooved LP lodged visibly near her crimson Chelsea smile + limp grounded legs/boots + remove grey floor spoon artifact.
   - **`desi` (`62.4`):** Restore moonlit 5th-story rooftop skyline & giant glowing moon via fixed cyclorama UVs + add 3D rooftop brick parapet ledge; replace stacked-orange-balls feather with a true curved tapered inked golden quill plume; remove stray top-right snapped wire stub; drop BOTH yellow legs 100% FLAT (kill vertical table-leg kickstand!) + prominent curved leg spurs; weld wire coat hanger to Sonny's gripping glove driving straight INTO wide-open beak on `T06`; animate wire-snap + plummet + flat squash starburst ON CAMERA in `T12`; give Sonny a real clothesline-pluck / hip-cocked brow-wipe button!

---

## Round 4F Council Audit — Two-Band Grounded Cycloramas, Pure Constant Cel, 35mm Grain & On-Camera Collapses (10-Judge Neon Council, 1920×1080, 48-sample EEVEE, WCAG PASS 8/8)

**Build audited:** Round 4F architectural overhaul (`materials.py`, `stages.py`, `gore.py`, `characters.py`, `build_fatality.py`, `choreography.py`), 1920×1080 30 fps H.264 High@L4.1 (`25.46 MB` total, 8/8 WCAG 2.3.1 PASS, `lumΔ=0.393–0.446`), audited from `_build/audit_r4f/` (`{boss}_sheet.png`, `{boss}_hero2x2.png`, `{boss}_finale_1080p.png`).

| Judge | Model | Specialty | Bertie | Charlie | Desi | Tippi | Bessie | Harry | Ivy | Kewpie | Judge Mean |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Judge 1 (Opus-1)** | Gemini 4 Neon (`high`) | Modeling & Novel Fidelity | 75 | 70 | 73 | 63 | 68 | 79 | 74 | 70 | **71.5** |
| **Judge 2 (Opus-2)** | Gemini 4 Neon (`high`) | Animation & Choreography | 70 | 68 | 72 | 58 | 66 | 79 | 70 | 71 | **69.3** |
| **Judge 3 (Opus-3)** | Gemini 4 Neon (`high`) | Cinematography & Pacing | 78 | 72 | 68 | 66 | 69 | 82 | 79 | 74 | **73.5** |
| **Judge 4 (Opus-4)** | Gemini 4 Neon (`high`) | Lighting & Lookdev | 75 | 78 | 72 | 70 | 69 | 80 | 74 | 71 | **73.6** |
| **Judge 5 (Opus-5)** | Gemini 4 Neon (`high`) | Gore/VFX, Set & Tech QA | 74 | 73 | 71 | 63 | 66 | 80 | 74 | 71 | **71.5** |
| **Judge 6 (Neon-1)** | Gemini 4 Neon (`high`) | Art Direction & 1930s Style | 76 | 77 | 71 | 69 | 68 | 81 | 78 | 75 | **74.4** |
| **Judge 7 (Neon-2)** | Gemini 4 Neon (`high`) | Weight & MK Payoff | 77 | 79 | 75 | 66 | 78 | 84 | 77 | 78 | **76.8** |
| **Judge 8 (Neon-3)** | Gemini 4 Neon (`high`) | Framing & Mobile Readability | 77 | 78 | 69 | 74 | 70 | 79 | 76 | 73 | **74.5** |
| **Judge 9 (Neon-4)** | Gemini 4 Neon (`high`) | Lighting & Stage Design | 72 | 74 | 69 | 67 | 65 | 79 | 76 | 72 | **71.8** |
| **Judge 10 (Neon-5)** | Gemini 4 Neon (`high`) | Gore/VFX & Compositing | 81 | 80 | 79 | 73 | 76 | 85 | 84 | 82 | **80.0** |
| **R4F Internal Mean** | **10 Judges** | — | **75.5** | **74.9** | **71.9** | **66.9** | **69.5** | **80.8** | **76.2** | **73.7** | **73.7** |
| **Δ vs R4E Internal** | — | — | **+7.3** | **+3.7** | **+9.5** | **+2.7** | **+5.8** | **+5.9** | **+4.8** | **+3.7** | **+5.4** |
| **Latest Outside Mean** | 11-Bot (+ Grok 4.7) | R4B (`H/D/B`) / R3 (`rest`) | *46.1* | *47.1* | *48.1 (49)* | *37.6* | *45.4 (46)* | *56.5* | *49.0* | *49.3* | — |

**Round 4F Summary:** **Grand Mean = `73.7 / 100`** (**+5.4 pts** vs R4E `68.3`, **+21.1 pts** vs R4B `52.6`; **8/8 bosses improved**; **`harry` broke 80+ (`80.8`, 10/10 judges 79–85)**; `ivy 76.2`, `bertie 75.5`, `charlie 74.9`, `kewpie 73.7`, `desi 71.9`, `bessie 69.5`, `tippi 66.9`; **0/80 cells ≥ 90**).

### Round 4F Unanimous 10/10 Consensus Blockers Driving Round 4G (The 90+ Push!)
1. **Break Sonny's Repetitive Front-Facing Shot 6 A-Pose & Fix Sonny's Model Polish (10/10):**
   - Replace Sonny's stiff parallel-legged front A-stance & empty raised left glove across all 8 Shot 6 finales with **TRUE asymmetric 3/4 contrapposto stances, hip-cocked weight shifts, bent knees, active head turns, and prop-connected living buttons** (Harry: visibly flipping gleaming pointed gold tooth coin; Bessie: catching/twirling brass key IN his glove with ZERO air-gap; Kewpie: smoking brass launcher resting BACK HORIZONTALLY OVER HIS SHOULDER with curling muzzle smoke; Ivy: turning 3/4 raising scorched fingers right to his puckered mouth blowing smoke; Tippi: 3/4 back-glance gesturing toward glowing `ELEVATOR`; Charlie: leaning smugly tossing salt / flicking cleaver with NO fist-over-muzzle; Bertie: contrapposto palm-dusting after tossing broken bottle neck cleanly into can; Desi: plucking/leaning back with hip-cocked brow-wipe).
   - Fix Sonny's clipped `"Sonn"` chest pocket UV (`sonny_shirt.png` / shirt UV), thicken forearms slightly (`0.056` -> `0.072`) with closed sleeve cuffs, and eliminate the dark grey lower-muzzle shadow block on `bessie`/`kewpie`.
2. **Shrink & Center `T16 f190` Circular Iris for Clean 360° Black Margin (9/10):**
   - Tighten `f190` iris diameter by ~14% (`0.94 * rem`) and lift `iy_t` slightly (`0.42..0.48`) so ALL 8 irises stay 100% clear of the bottom `y=100%` edge (no 2.39:1 bottom clip!) AND re-center `bessie` (`0.59, 0.42`), `ivy` (`0.54, 0.46`), `kewpie` (`0.60, 0.40`), `harry` (`0.64, 0.40`) so ZERO ears, launcher tips, or meat discs get clipped by the iris rim!
3. **Kill Remaining 3D Curb Bars, Floor Glare & Oversized Contact Starbursts (10/10):**
   - **Remove garish abrupt 3D trim bars** added in R4F that cut off mid-frame: delete/replace `Prop_BoilerCurb`/`Prop_BoilerPipeLow` (Kewpie's bright yellow/red floating bar), `Prop_RoofParapetWall`/`Cap` (Desi's smooth grey/pink box slab clashing with painted brick), `Prop_AlleyCurb` (Charlie's abrupt grey curb), and `Prop_BarCounter` (Bertie's double-bar blocking painted bar!).
   - **Kill Tippi's blinding bottom-center floor specular hotspot** (`Prop_FootBulb` point-light/bloom burn at `y=92..100%`!) & lower `bessie`/`bertie` floor light reflection!
   - **Shrink `T06 f56` contact starburst (`0.86 -> 0.44`, offset slightly behind weapon tip!)** so `T06 f56` NEVER swallows Desi's beak/hanger, Bessie's LP-in-mouth, Tippi's beak/pole, Bertie's forehead smash, or Harry's chest hook — AND move Charlie's `T06` starburst UP from his belly to his cracked shell (`z=1.36`)!
4. **Per-Boss Surgical 90+ Locks (10/10):**
   - **`harry` (`80.8` -> 90+):** Flip `HDisc_GoldTooth` upward & lower `z` onto lower jaw so teeth jut **UPWARD** in a true bulldog underbite; make `HDisc_Scar` unmissable across his cheek; add bold legible `"HARRY"` chest patch on Chip #6 facing camera; hide `Harry_BackExitWound` red ball on `T07`; pull `T08` lever knob off Sonny's nose & hide `T07` blood droplets during `T08`; widen `T12` top headroom; show Sonny flipping Harry's gleaming gold tooth coin in Shot 6; keep `T11` Sonny completely off-screen left (`x=-4.5`).
   - **`ivy` (`76.2` -> 90+):** Bend Ivy's slumped body organically OVER the solid wooden crate lid (articulated knee-fold, draped limp arms/wings hugging the crate, ZERO hovering horizontal ironing board & ZERO gown-through-wood slot!); add rich inked **charred soot scorch halo** across the wooden crate top + gentle rising smoke wisps off charred Ivy & the dead Tiffany shade; angle Tiffany shade cleanly in 3/4 flared bell profile (`rot=(1.05, 0.25, 0.35)` showing flared leaded-glass cone, ZERO top-down sea-urchin hole!); keep `Prop_WharfOutlet` visible behind crate with power cord cleanly connecting lamp to outlet!
   - **`bertie` (`75.5` -> 90+):** Eliminate `T09–T10` apron/foot clipping through the front metal can wall by lifting Bertie strictly `z >= 1.38` BEFORE moving `x -> 1.92` over the can opening; raise `trash_lid` (`z=1.74`) tilted cleanly clear of left bear ear; slump Bertie's head & drape paws limp over can rim + show lolling dead tongue + inked blood streaks dripping down galvanized ribs + settled green bottle glass shards on floor; fix `T03 f24` bottle top headroom & `T08..T13` broken bottle neck continuity (keep in Sonny's hand until tossed!).
   - **`charlie` (`74.9` -> 90+):** Upgrade `Charlie_MouseSurvivor` to the FULL articulated mouse model (arms, paws, coat, pink inner ears, prominent rectangular Chaplin toothbrush mustache — ZERO armless bowling pin!); delete stray hearth-clipping orange claw; replace 4 pyramid hearth flames with sinuous curling inked 1930s flame tongues; pull `T02/T05/T06` cameras wider so mouse toque hat NEVER crops at top 2.39:1 bar; show Claude visibly hoisted with twine-bound legs in `T09–T10` before dunking; add frothy amber broth drips down pot wall.
   - **`kewpie` (`73.7` -> 90+):** Truly flatten Kewpie's ruptured torso (`scale=(1.22, 0.14, 0.64)`) and drop BOTH pink legs (`b_rot=[0.04, -1.56, 0.0]`, `b_pos.z=0.12`) 100% FLAT on the steel deck (ZERO upright yellow barrel or hovering 45° leg!) with readable shredded mustard `"KEWPIE"` shirt tatters & lolling tongue; sling brass launcher **HORIZONTAL/DIAGONAL BACK OVER SONNY'S SHOULDER** with curling inked muzzle smoke; complete the 7th pin `"STRIKE!"` fall 100% FLAT onto the steel deck by `f170`; separate far-right bowling ball from white pin (zero ball-through-pin clip!); gate red blood droplets strictly to `sf >= 262` (KABOOM pop — pure smoke/steam during inflation!).
   - **`desi` (`71.9` -> 90+):** Set `motion_blur_shutter = 0.0` at `T12 f134` ground splat so splat is razor-crisp (zero smear mush!); add brief Coyote hang/snap beat right before plummet; sculpt visible splayed robe sleeves + BOTH yellow legs with prominent ivory leg spurs flat on roof; thin wire coat hanger into crisp metallic steel wire (not chunky clay pretzel!) driven straight into open beak by Sonny's gripping fist (`T06`); remove top-right stray wire stub (`wire_snap_r` scale `0.001` in Shot 6) & show overhead swaying snapped clothesline cleanly in upper frame.
   - **`bessie` (`69.5` -> 90+):** Replace twin duplicate `"Bessie's BOUNCING BALLROOM"` booths with **ONE** full-width booth (`Prop_BessieDJBooth`) that shatters into asymmetric angled wreckage planks on `T11–T12` (never two identical mini-boxes!); keep Bessie tightly tucked into a compact sphere (`b_pelvis_scale=(1.22, 1.22, 0.44)`, `b_pos.z=0.58`) rolling through `T10–T12` (zero torpedo plank, zero floor-sunk cut, zero Sonny left-edge photobomb!); add architectural Art Deco moldings & sconces to the flanking plum wall; show BOTH limp legs/boots & visible LP edge-wedged right beside her crimson Chelsea smile; lock brass key **DIRECTLY IN SONNY'S GLOVE** on catch (ZERO floating key!) and center `T16` iris cleanly on her X-eyed face (`0.58, 0.42`)!
   - **`tippi` (`66.9` -> 90+):** **FIX "TOOTH TO TAILBONE" POLE ALIGNMENT ONCE AND FOR ALL!** Place `planted` pole at `(1.44, 0.24, 0.0)` and position Tippi's slumped, head-lolled body centered **DIRECTLY ON** `(1.44, 0.24, -0.44)` with wide-open yellow beak angled around the chrome shaft + visible crimson blood streak clinging down the upper pole into the floor pool; kill the freestanding right red curtain pillar (`cx = ±5.4` cleanly framing outer edges); kill the bottom-center floor specular hotspot (`Prop_FootBulb` dim/matte); animate the **ON-CAMERA GRAVITY SLIDE** across `T11 f124 -> T12 f134` (so `f134` shows Tippi sliding low with X-eyes & drooping wings, NOT perched high!); drop both raven wings 100% LIMP flat onto the floorboards (ZERO 45° rigid paddle wings!) + show visible gloved arms!
