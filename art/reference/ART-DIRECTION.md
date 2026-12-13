# Sonny's Shining — Canonical Art Direction

> **2026-12-13 Addendum (ACTIVE OVERRIDE — supersedes conflicting Look / Film-Grain wording below):**
> Per Michael's 2026-12-13 direction following the Phase 3a playtest, **the rendering style is now full 1930s hand-inked rubber-hose animation over multi-layer painted gouache/watercolor backgrounds**, guided by the private 22-sheet 1930s cartoon timing reference set (style & timing reference only — never copy third-party characters or assets).
>
> - **What OVERRIDES the 2026-12-07 text below:**
>   - Characters, enemies, bosses, props, and VFX MUST be **hand-inked raster animation frames** drawn **on twos** (each cel held 2 native frames inside the 60 fps loop) with confident varied-width black ink outlines, noodle limbs, white four-fingered gloves, pie-eyes where the plates have them, painted two-tone cel shading, squash-and-stretch, anticipation-to-strike timing, dash smear frames, and cycling 1–2 frame muzzle flashes.
>   - **No procedural canvas shapes or tweened static plate cutouts** in finished levels (`web/game/render/` code may only composite atlases, drive parallax/camera, spawn pre-drawn raster FX frames, and composite the post layer).
>   - **Multi-layer painted environments:** every finished level uses at least 3 painted raster layers (far wall/windows/skyline, mid floor/furniture/props, near foreground silhouette overlay) with subtle parallax and animated environmental life (drifting smoke wisps, neon/chandelier flicker, swaying patrons/dancers, live clock hands).
>   - **Global 1930s celluloid post layer:** subtle animated film grain, warm vignette, and gentle frame-edge flicker are now **ON by default** with a `FILM GRAIN` toggle in Settings; `REDUCED FLASHING` forces strictly 0 Hz static vignette/grain and disables all flicker/jitter.
> - **What STAYS 100% unchanged from 2026-12-07:**
>   - **Character designs from the plates** (`art/reference/*.jpeg`: costumes, palettes, silhouettes, proportions — Sonny, Lucy, Bertie, Charlie, Desi, Tippi, Bessie, Harry, Ivy, Kewpie, and the ensemble).
>   - **Cameras:** straight-on, front-facing isometric for rooms, true side-view for boss fights, true overhead for The Midnight Chase.
>   - **Exclusion:** never copy, commit, or use the excluded **"Sonny & The Alley Cats"** plate.

**Effective:** 2026-12-07 (updated 2026-12-13)  
**Status:** This folder is the source of truth for all game art, marketing art, and KDP covers. It supersedes every earlier Neon-generated art direction, sprite sheet, background, and cover concept.

Michael selected these reference plates on 2026-12-07 because the previous Neon pipeline look was not good enough. Redo existing in-repo art and assets to match these plates. Do not keep iterating on the old style.

## What is deprecated (do not delete)

Leave older generated art in place, but treat it as obsolete reference only:

- `game/art-pipeline/` SVG rubber-hose rigs, `raw-bg/` plates, and compiled `game/public/media/` sprites, backgrounds, FX, and icons produced before this date
- Any earlier Neon cover drafts, title key art, or "watercolor / film-grain Cuphead pastiche" that does not match the plates below
- Any 3/4-turn isometric camera or 3/4-default character gameplay view described in older plans, comments, or the pre-2026-12-07 GDD wording

Those files may stay in the tree for comparison. They must not ship as the final look. Rebuild to match `art/reference/`.

## Camera (gameplay) — straight-on, front-facing isometric

This is a hard requirement, not a suggestion.

Main gameplay is a **straight-on, front-facing isometric** view. It is **not** a 3/4 turn of the room or of the characters.

- The far / back wall of each space sits **parallel to the picture plane** (you look straight at the bar, signs, and back wall, as in `berties-bustling-bubbles-keyart.jpeg`).
- The floor is an orthographic / isometric playfield so maze layouts, enemy patterns, and projectile paths stay readable.
- Do **not** rotate the set 45 degrees to show two walls equally (classic 3/4 isometric "corner" view).
- Characters face the camera when standing or moving toward the player, and face away when moving toward the back wall. Side views are for lateral movement only. The default gameplay pose is front-facing, not a 3/4 hero turn.
- Boss fights stay true side-view. The bonus chase stays true overhead. Interstitials may still start first-person and pull back, but they settle into this straight-on isometric camera.

The GDD camera note and §4.4 were corrected on 2026-12-07 to match this. If any other doc still says "3/4 isometric" or "3/4 top-down," this file and the GDD win.

## Look

1930s rubber-hose / Fleischer cartoon, but cleaner and more graphic than a muddy watercolor wash.

- **Line:** Crisp, slightly varied hand-inked black outlines. Confident, closed shapes. Not sketchy, not hairline-thin, not painterly-broken.
- **Fill:** Flat, punchy cel color with simple two-tone shadows. Minimal rendering. Paper grain and faint age spotting on the *sheet background* only; do not bury characters in film grain, heavy watercolor paper, or murk.
- **Palette:** Warm parchment / newsprint ground (`#e8d9b8`–`#f3e6c8`). Ink black. Cream, caramel, and oxblood/burgundy for Sonny. Deep burgundy velvet, warm amber light, and teal neon in Bertie's. Character palettes stay limited and readable (see plates).
- **Type on plates:** Casual hand-lettered character names; bolder vintage display lettering for location titles (e.g. "BERTIE'S BUSTLING BUBBLES").
- **Bodies:** Anthropomorphic animals, rubber-hose limbs, four-fingered white gloves on Sonny, Lucy, and the waitresses. Expressive pie-cut or large cartoon eyes. Perpetual squash-and-stretch potential, even in idle.

Use `berties-bustling-bubbles-keyart.jpeg` as the environment north star (lighting, furniture, checkerboard floor, crowd scale, how characters sit in the room). Use the turnaround plates as the character north star.

## Characters (match these designs)

| File | Who | Design notes |
|------|-----|----------------|
| `sonny-color-turnaround.jpeg` | **Sonny** (primary) | Lanky caramel-and-cream hound, floppy black-tipped ears, heavy lids, white four-fingered gloves, cream bowling shirt with burgundy collar/pocket piping and "Sonny" script, charcoal slacks, burgundy suspenders, oxblood-and-cream saddle shoes, frayed burgundy towel hanging like a tail. Left: bowling action. Right: rear 3/4 standing (reference only — gameplay default is front-facing). |
| `sonny-line-turnaround.jpeg` | Sonny (value / line study) | Same posing and costume in grayscale ink. Use for construction and values, not as a replacement for the color plate. |
| `sonny-animation-sheet.jpeg` | Sonny motion | Idle turnaround (front, sides, back), walk, run, and bowling cycles in ink. Build sprite directions from this sheet, but keep the *gameplay camera* straight-on as specified above. |
| `lucy-turnaround.jpeg` | **Lucy** | Red fox, curled auburn hair, black slit evening gown, pearl necklace, long white gloves, cream-tipped tail, silver heels. Flirty, musical, always in motion. |
| `bertie-turnaround.jpeg` | **Bertie** | Heavy brown bear bartender, grey muzzle, black pinstripe vest, black bow tie, white shirt with gold sleeve bands, long cream apron. Juggles bottles, shakers, and glasses, or stands arms-crossed and put-upon. Bare tan paws, not gloves. |
| `charlie-turnaround.jpeg` | **Charlie** | Bright red crab with a blonde wig, googly eyes, and a cream underbelly, ridden by a tiny grey mouse chef in a tuxedo and toque. Treat the pair as one boss silhouette. |
| `desi-turnaround.jpeg` | **Desi** | Rooster in a teal robe with gold trim and a "DD." monogram, gold belt, pointed teal slippers, long gold-to-rust tail. Loud, theatrical stance. |
| `tippi-turnaround.jpeg` | **Tippi** | Purple-black raven in a buckled purple corset, tiny top hat, long black opera gloves, thigh boots, yellow beak, slit-yellow eyes. Cabaret / burlesque staging. |
| `bessie-turnaround.jpeg` | **Bessie** | Sleek black cat, big yellow eyes, white heart chest tuft, purple sequin mini-dress, chunky purple platform boots, headphones. "Bessie's Bouncing Ballroom" DJ booth with spinning records. |
| `harry-turnaround.jpeg` | **Harry** | Stocky spotted bulldog mechanic, huge black handlebar mustache, stained navy coveralls, "HARRY" name tape, red mesh-back cap, tool belt, work boots, wrenches and a flying muffler. |
| `ivy-turnaround.jpeg` | **Ivy** | Horned owl in a floor-length grey gown with a feathered hem, layered pearls, cloche with a veil, cream-and-brown spotted wings. Props: "IMPORTS" crates, a shattered stained-glass lamp and vase. |
| `kewpie-turnaround.jpeg` | **Kewpie** | Round pink pig, slick black hair, rosy cheeks. Left: mustard bowling shirt, torn cream jacket, spiked bowling ball, rings. Right: cream tuxedo, black bow tie, pink cummerbund, cigar — bowling rival / late-game presence. |
| `ensemble-characters.jpeg` | Crowd / generic enemies | (1) black-cat waitresses in maid kits with brooms; (2) kitchen rats/mice in whites; (3) nightwear tenants (pigeon, raccoon, cat) with household weapons; (4) silhouetted club patrons with glowing eyes; (5) gorilla bouncer in a black suit; (6) hyena mechanics in denim; (7) walrus and seal dock workers; (8) sailor penguins with bowling gear. |
| `berties-bustling-bubbles-keyart.jpeg` | Level 1 key art | Straight-on view of Bertie's speakeasy: back bar and "HAPPY 1935" neon facing the camera, checkered floor, burgundy booths, brass-and-crystal chandeliers, jazz trio on the right-hand stage, packed tables, Bertie mid-throw behind the bar, Sonny in the foreground with a bowling ball. This is the camera and environment target. |

## Do not use

Michael explicitly excluded the plate titled **"Sonny & The Alley Cats"** (also readable as "Sonny's Alley Cats" / "ally cats"). It was in the same download batch and must not be copied into this repo or used as key art, a title card, or a cover. If it appears in a working folder, ignore it.

## How to apply this (game and KDP restarts)

1. Read this file and look at every plate in `art/reference/` before drawing or generating anything.
2. Rebuild sprites, backgrounds, UI, icons, and KDP covers so they match these designs, this palette, this line style, and the straight-on isometric camera.
3. Drop the previous Neon art direction. Do not blend old and new styles.
4. Push finished work to `main` as Michael C. Hurley, after updating `.gitignore` and running `gitleaks git --staged --redact`.
