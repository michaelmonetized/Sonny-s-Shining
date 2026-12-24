# Sonny's Shining — Blender 3D Fatality Cinematics Pipeline

This directory contains the deterministic Python/Blender 5.1.2 source pipeline that generates and renders all 8 pre-rendered boss fatality cinematics for Sonny's Shining (`bertie`, `charlie`, `desi`, `tippi`, `bessie`, `harry`, `ivy`, `kewpie`).

## Architecture & Source Layout
- `timeline.json` — Single-source-of-truth timing & boss metadata exported from `web/game/render/fatalityDirector.ts` via `cd web && bun scripts/export-fatality-timeline.ts`.
- `materials.py` — 1930s Cuphead-Noir NPR-PBR hybrid EEVEE shaders (`Shader to RGB` cel ramp + backface-culled inverted-hull ink outlines + deep glossy arterial blood + procedural feathered blood pool).
- `mesh_utils.py` — Organic sculpted `bmesh` lofted anatomical cross-sections, Bezier rubber-hose limbs, 4-fingered cartoon gloves, and expressive pie-cut cartoon eyes.
- `characters.py` — Articulated rigs for Sonny + all 8 unique bosses (matched to `art/reference/*-turnaround.jpeg`) and their 8 signature fatality weapons.
- `stages.py` — 3D theatrical noir venues backed by the game's painted 1930s overhaul boss arenas (`web/public/game/overhaul/level*-bg-boss.*.webp`) and dramatic 3-point + crimson rim lighting.
- `gore.py` — Motion-blur-safe static-topology gore system (curved arterial spray streams, 200 velocity-stretched glossy droplets, sculpted ribcage + bone/viscera chunks, 36 boss-specific shattering 3D debris pieces, and expanding reflective floor pool).
- `build_fatality.py` — Master scene builder, 6-shot camera choreographer (196 frames @ 30 fps = 6.533 s, locked to `FATAL_FRAMES = 390` @ 60 Hz), and EEVEE renderer.
- `render_all.sh` — Full batch render + iOS-Safari-tuned H.264 MP4 & WebP poster encoder.

## Binary Storage Plan
- **Committed to Git:** Only the lightweight Python scripts (`~55 KB`), `timeline.json`, and final compressed web outputs in `web/public/game/fatalities/` (`8 × 960×540 H.264 MP4 + WebP poster`, total `< 8 MB` across all 8 bosses).
- **Gitignored (`_build/`, `*.blend`, `*.blend1`, raw PNG sequences):** Intermediate `.blend` files (`~4 MB` each), generated UV textures (`web/scripts/generate-fatality-textures.ts`), and uncompressed PNG frame sequences are regenerated deterministically on demand and never committed to git history.

## Re-Rendering Locally
```bash
# Regenerate all 8 boss MP4s & posters:
bash art/blender/fatalities/render_all.sh

# Render or inspect a single boss (with saved .blend in art/blender/fatalities/_build/):
blender -b --factory-startup -P art/blender/fatalities/build_fatality.py -- --boss bertie --preview-stills --save-blend
```
