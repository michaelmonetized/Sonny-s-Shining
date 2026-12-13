# Sonny's Shining — Audio Provenance & Licensing

All audio files in this directory (`web/public/game/audio/*.mp3`) are **100% original compositions, arrangements, and procedural DSP syntheses** generated directly from source code in `web/scripts/build-audio.ts`.

## Provenance
- **Author / Owner:** Michael C. Hurley (Sonny's Shining project)
- **License:** Original project assets created specifically for Sonny's Shining (all rights reserved to the repository owner for use, distribution, and modification with the game).
- **Generation command:** `cd web && bun run audio:build`
- **Codec tooling:** `ffmpeg` (`libmp3lame`, 48 kHz mono 64 kbps, `-write_xing 1 -map_metadata -1 -id3v2_version 0 -bitexact`) used strictly as an audio encoder for PCM streams piped from TypeScript.

## Originality Guarantee
- **Zero third-party audio samples, loops, vocal recordings, impulse responses, or SoundFonts** were copied, downloaded, or embedded.
- **Zero copyrighted 1930s standards or melodies** were transcribed; all 12 loops and 8 boss stingers are original period-inspired harmonic progressions and melodic motifs written in code (`web/scripts/build-audio.ts`).
- All 4 Lucy giggle variations (`lucy-giggle-1..4.mp3`) are synthesized via multi-formant vocal-tract DSP modeling.
- All 18 Foley sound effects (`sfx-*.mp3`) are synthesized procedurally via physical/modal/noise DSP models.

## Manifest Inventory (42 Files)
- **12 Seamless 1930s Music Loops** (`music-title.mp3`, `music-bertie.mp3`, `music-charlie.mp3`, `music-desi.mp3`, `music-tippi.mp3`, `music-bessie.mp3`, `music-chase.mp3`, `music-harry.mp3`, `music-ivy.mp3`, `music-kewpie.mp3`, `music-labyrinth.mp3`, `music-ending.mp3`) — rendered with 100 ms circular pre-roll/post-roll for gapless cross-browser WebAudio looping.
- **8 Boss Entrance Stingers** (`stinger-bertie.mp3` .. `stinger-kewpie.mp3`).
- **4 Lucy Giggle Variations** (`lucy-giggle-1.mp3` .. `lucy-giggle-4.mp3`).
- **18 Period Foley SFX** (`sfx-punch-light.mp3`, `sfx-punch-heavy.mp3`, `sfx-towel-snap.mp3`, `sfx-catch-perfect.mp3`, `sfx-catch-good.mp3`, `sfx-glass-shatter.mp3`, `sfx-bowling-fire.mp3`, `sfx-boss-hit.mp3`, `sfx-hurt.mp3`, `sfx-ko.mp3`, `sfx-pickup.mp3`, `sfx-slip.mp3`, `sfx-crash.mp3`, `sfx-steam.mp3`, `sfx-transform.mp3`, `sfx-finisher.mp3`, `sfx-crow.mp3`, `sfx-unlock.mp3`).
