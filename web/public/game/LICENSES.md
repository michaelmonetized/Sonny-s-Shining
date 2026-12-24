# Sonny's Shining — Runtime Asset & Library Licenses

This file summarizes provenance and licenses for all game runtime assets shipped under `web/`.

## 1. Pre-Rendered 3D Fatality Cinematics (`web/public/game/fatalities/*.mp4`, `*-poster.webp`)
- **Provenance:** 100% original procedural 3D character models, stages, shaders, procedural UV textures, and deterministic ballistic gore authored in Python under `art/blender/fatalities/` and rendered offline via Blender 5.1.2 EEVEE + FFmpeg (H.264 Main@L3.1, yuv420p, BT.709, `-an`, `+faststart`).
- **Stage Backdrops:** Reuses the game's existing shipped stage boss-arena WebP backdrops (`web/public/game/overhaul/level*-bg-boss.*.webp`) mapped onto a curved 3D stage cyclorama during offline rendering.
- **Runtime Playback & Fallback:** Played natively via HTML5 `<video>` (`web/game/engine/fatalityVideo.ts`) with a transparent 2D overlay (`web/game/render/fatalities.ts`) and deterministic 2D fallback (`web/game/render/fatalityDirector.ts`) — zero third-party 3D runtime dependencies.
- **Author / Owner:** Michael C. Hurley (Sonny's Shining project).

## 2. Existing 2D Art & Audio Provenance
- **2D Sprite Atlases & Backdrops:** Documented in [`docs/ART-PROVENANCE.md`](../../../docs/ART-PROVENANCE.md).
- **Audio Loops, Stingers & Foley:** Documented in [`web/public/game/audio/LICENSES.md`](./audio/LICENSES.md) (100% original procedural DSP; fatality gore beats synthesized live in `web/game/engine/audio.ts`).
