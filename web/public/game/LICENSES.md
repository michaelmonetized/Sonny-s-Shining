# Sonny's Shining — Runtime Asset & Library Licenses

This file summarizes provenance and licenses for all game runtime assets and third-party rendering libraries shipped under `web/`.

## 1. Third-Party Rendering Libraries

### Three.js (`three@0.187.0` + `@types/three@0.187.0`)
- **Role:** Real-time WebGL 3D cinematic fatality renderer (`web/game/render/fatality3d.ts`), lazy-loaded in an isolated async chunk only when entering a boss fight or `?fatality=1` preview.
- **License:** MIT License (`https://github.com/mrdoob/three.js/blob/dev/LICENSE`)
- **Copyright:** Copyright © 2010–2026 three.js authors.
- **Usage Terms:** Permitted for commercial and non-commercial redistribution with copyright/permission notice retained.

## 2. Procedural 3D Fatality Assets (`web/game/render/fatality3d.ts`, `web/game/render/fatalityDirector.ts`)
- **Provenance:** 100% original TypeScript procedural geometry, PBR material definitions, procedural `PMREMGenerator` dark-studio reflection environment, procedural canvas overlays (lens blood streaks, embossed `FATALITY` stamp), and real-time ballistic gore simulation authored specifically for Sonny's Shining.
- **Zero external 3D models, `.glb`/`.gltf` meshes, stock gore textures, or pre-rendered video files** were downloaded, embedded, or committed (`0` bytes of raster/video files added under `web/public/`).
- **Stage Backdrops:** Reuses the game's existing shipped stage boss-arena WebP backdrops (`web/public/game/overhaul/level*-bg-boss.*.webp`) mapped onto a curved 3D stage cyclorama when loaded.
- **Author / Owner:** Michael C. Hurley (Sonny's Shining project).

## 3. Existing 2D Art & Audio Provenance
- **2D Sprite Atlases & Backdrops:** Documented in [`docs/ART-PROVENANCE.md`](../../../docs/ART-PROVENANCE.md).
- **Audio Loops, Stingers & Foley:** Documented in [`web/public/game/audio/LICENSES.md`](./audio/LICENSES.md) (100% original procedural DSP; fatality gore beats synthesized live in `web/game/engine/audio.ts`).
