# Sonny's Shining — Blender Fatality 10-Judge AAA Council Scorecard

Target: **AAA cinematic quality (≥90/100 from all 10 judges on every one of the 8 bosses)** — Mortal Kombat 1 brutal kinetic choreography & framing fused with 1930s Cuphead / Fleischer hand-inked cartoon-noir polish, faithful to `art/reference/*-turnaround.jpeg`.

## Council Roster
- **5 × Claude Opus 5.5** via Antigravity (`thought_level: "high"`, the highest effort Antigravity exposes for `claude-opus-5-5`; `claudeAgent` provider is disabled in this environment):
  - **Opus-1**: Character Modeling & Silhouette
  - **Opus-2**: Rigging, Animation & Combat Choreography
  - **Opus-3**: Cinematography, Editing & Pacing
  - **Opus-4**: Lighting, Shading, Materials & Lookdev
  - **Opus-5**: Gore/VFX, Environment & Technical QA
- **5 × Gemini 4 Neon** via Antigravity (`thought_level: "high"`):
  - **Neon-1**: Art Direction & 1930s Cuphead-Noir Style
  - **Neon-2**: Animation, Weight & Mortal Kombat Payoff
  - **Neon-3**: Cinematography, Framing & Mobile Readability
  - **Neon-4**: Lighting, Shaders, Atmosphere & Stage Design
  - **Neon-5**: Gore/VFX, Render Engine, Compositing & Delivery

## Explicit 100-Point AAA Rubric
1. **Character Modeling & Silhouette (15 pts)** — turnaround fidelity, cohesive anatomy/costumes, clean silhouette, zero snowman/floating-limb artifacts.
2. **Rigging & Animation (15 pts)** — articulated armatures (knees/elbows/spine/wrists/expressions), weight, anticipation, squash-and-stretch, follow-through, unique boss kill choreography.
3. **Camera Direction & Shot Composition (15 pts)** — per-boss shot blocking, 2.39:1 letterbox & `FATALITY` stamp safe zones, eyeline continuity, true Vertigo dolly-zoom, dynamic arcs & framing.
4. **Lighting & Color Grading (12 pts)** — motivated per-venue theatrical noir lighting, dark-boss rim separation, crisp graphic cel bands, atmospheric depth, zero plastic sheen or specular pool orb.
5. **Gore / VFX Readability (13 pts)** — wound-anchored stylized 1930s cel-noir blood & boss-specific anatomical trauma/VFX, progressive blood decals, wet meniscus pool, zero noodle tubes or scribble arcs.
6. **Stage & Set Dressing (10 pts)** — grounded 3D foreground/midground venue props bridging floor and painted backdrop cleanly, interactive kill props, zero double-floor horizon clash.
7. **Timing, Pacing & Payoff Beat (10 pts)** — crisp 4-beat escalating MK rhythm locked to audio cues (`106 / 203 / 235 / 265 / 296 / 312`), visible contact & hitstop, iconic Shot 6 cheek towel-wipe tableau.
8. **Technical Quality (10 pts)** — 1920×1080 resolution, high EEVEE samples, motion blur with clean constant cuts, compositor bloom/halation/grade, crisp H.264 encode (≤4 MB/boss), WCAG flash PASS.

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
