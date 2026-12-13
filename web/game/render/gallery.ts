/**
 * Interactive runtime-only Art & Animation Gallery (/play?gallery=1).
 * - NEVER reads or writes localStorage / sessionStorage.
 * - Loops EVERY Sonny, Bertie, Waitress, Crowd, Level 1 Prop, Shared FX, and 1935 Title Card animation
 *   over the new painted Level 1 Boss Arena backdrop with the live film grain + vignette post layer.
 * - Supports interactive keyboard navigation:
 *     ← / → : switch gallery pages (0: Sonny, 1: Bertie & Level 1 Cast, 2: FX, Props & Title Cards)
 *     SPACE : pause / resume playback
 *     .     : advance exactly 1 fixed 60 Hz frame (ideal for inspecting drawn-on-twos timing!)
 *     G     : toggle film grain post layer
 * - Supports `?gallery=1&strip=run` and `?gallery=1&strip=dash` (starts paused at tick 0 so '.' steps 30 exact 60Hz frames!).
 */
import type { OverhaulImages } from "../engine/overhaulAssets";
import { evaluateClip } from "./anim";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { CLIPS } from "./atlasData";
import { text, type Fonts } from "./hud";
import { contactShadow, type Ctx } from "./ink";
import { drawLevel1BossBackdrop } from "./level1Layer";
import { drawPostLayer, drawTitleCard } from "./postfx";

export type GalleryStripMode = null | "run" | "dash";

export interface GalleryState {
  page: number;
  tick: number;
  paused: boolean;
  filmGrain: boolean;
  reducedFlashing: boolean;
  stripMode: GalleryStripMode;
}

export const GALLERY_PAGES = 3;

export function createGalleryState(stripMode: GalleryStripMode = null, reducedFlashing = false): GalleryState {
  return {
    page: 0,
    tick: 0,
    paused: stripMode !== null,
    filmGrain: true,
    reducedFlashing,
    stripMode,
  };
}

export function stepGallery(st: GalleryState, singleStep = false) {
  if (!st.paused || singleStep) {
    st.tick++;
  }
}

function drawBadge(ctx: Ctx, O: OverhaulImages | undefined, x: number, y: number, w: number, h: number, labelStr: string, sub: string, F: Fonts) {
  ctx.save();
  ctx.fillStyle = "rgba(18, 12, 8, 0.72)";
  ctx.strokeStyle = "#d6a13f";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  text(ctx, labelStr, x, y + 26, 22, F.display, { align: "center", color: "#f3e6c8", outline: 4 });
  text(ctx, sub, x, y + 48, 16, F.hand, { align: "center", color: "#d6a13f" });
  ctx.restore();
  void O;
}

export function drawGallery(ctx: Ctx, st: GalleryState, O: OverhaulImages | undefined, F: Fonts, versionSha?: string) {
  ctx.fillStyle = "#18110c";
  ctx.fillRect(0, 0, 1920, 1080);

  // Paint full 3-layer Level 1 Boss Arena backdrop + animated smoke + Layer 2 foreground silhouettes
  const scrollX = st.stripMode ? 960 - st.tick * 12 : 960 + Math.sin(st.tick * 0.015) * 160;
  drawLevel1BossBackdrop(ctx, O, scrollX, 58 + st.tick / 120, st.tick, st.reducedFlashing);

  // Dedicated 60fps strip showcase mode (?gallery=1&strip=run | dash) — Sonny cleanly moving across painted floor!
  if (st.stripMode === "run" || st.stripMode === "dash") {
    const isDash = st.stripMode === "dash";
    // Dash strip shows full 18f dash (crouch -> smears + O-ring dust -> snap-back) then transitions cleanly
    // at tick 18..29 into Sonny's idle/run recovery (zero 16 frozen landing frames!)
    const inDashRecovery = isDash && st.tick >= 18;
    const clipId = isDash ? (inDashRecovery ? "sonny_run_side" : "sonny_dodge_side") : "sonny_run_side";
    const clipTick = inDashRecovery ? st.tick - 18 : st.tick;
    const clip = CLIPS[clipId];
    const sample = evaluateClip(clip, clipTick);
    const sx = isDash
      ? 400 + (st.tick < 2 ? 0 : Math.min(16, st.tick - 2) * 44) + (inDashRecovery ? (st.tick - 18) * 18 : 0)
      : 380 + (st.tick * 24) % 1160;
    const fy = 890;

    contactShadow(ctx, sx, fy, 58, 15);
    if (isDash && st.tick >= 2 && st.tick < 14) {
      drawOverhaulClip(ctx, O, "fx_dust_dash", st.tick - 2, sx - 160, fy - 76, { height: 155 });
    } else if (!isDash && st.tick >= 2) {
      const stepAge = (st.tick - 2) % 8;
      if (stepAge < 6) {
        drawOverhaulClip(ctx, O, "fx_dust_step", stepAge, sx - 76, fy - 18, { height: 78 });
      }
    } else if (inDashRecovery && st.tick >= 20) {
      const stepAge = (st.tick - 20) % 8;
      if (stepAge < 6) {
        drawOverhaulClip(ctx, O, "fx_dust_step", stepAge, sx - 76, fy - 18, { height: 78 });
      }
    }
    drawOverhaulClip(ctx, O, clipId, clipTick, sx, fy, { height: 295 });
    drawPostLayer(ctx, O, st.tick, st.filmGrain, st.reducedFlashing);

    // Subtle top technical strip label proving 60fps tick & drawn-on-twos cel index
    ctx.save();
    ctx.fillStyle = "rgba(18, 12, 8, 0.78)";
    ctx.fillRect(28, 22, 710, 56);
    text(
      ctx,
      `${isDash ? (inDashRecovery ? "SONNY DASH -> RUN RECOVERY" : "SONNY DASH (18f ON TWOS)") : "SONNY RUN (16f ON TWOS)"}  ·  TICK #${String(st.tick).padStart(2, "0")}  ·  CEL ${sample.frameIndex + 1}/${clip.frames.length}`,
      48,
      58,
      26,
      F.hand,
      { color: "#f2c14e" },
    );
    ctx.restore();
    return;
  }

  // Dark translucent stage plate behind gallery showcase rows so every sprite & FX pops cleanly
  ctx.save();
  ctx.fillStyle = "rgba(18, 12, 9, 0.44)";
  ctx.fillRect(36, 108, 1848, 892);
  ctx.strokeStyle = "#d6a13f";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 108, 1848, 892);
  ctx.restore();

  const titles = [
    "PAGE 1/3 · SONNY (ALL VIEWS & COMBAT — ON TWOS)",
    "PAGE 2/3 · BOSS BERTIE (FRAME-BY-FRAME) & LEVEL 1 CAST",
    "PAGE 3/3 · SHARED FX, PROJECTILES, PROPS & 1935 TITLE CARDS",
  ];

  // Clean Art Deco gold-trimmed top header bar (guaranteed centered inside 1920px viewport)
  ctx.save();
  ctx.fillStyle = "rgba(18, 12, 8, 0.86)";
  ctx.fillRect(36, 16, 1848, 76);
  ctx.strokeStyle = "#d6a13f";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 16, 1848, 76);
  ctx.restore();
  text(ctx, `SONNY'S SHINING GALLERY  —  ${titles[st.page]}`, 960, 64, 30, F.display, {
    align: "center",
    color: "#f2c14e",
    outline: 6,
  });

  if (st.page === 0) {
    // Row 1: Idles, Walks, Run, Dash
    const row1: Array<{ clip: string; label: string; sub: string; x: number; fx?: "dash" | "muzzle" }> = [
      { clip: "sonny_idle_front", label: "FRONT IDLE", sub: "breathe + blink", x: 185 },
      { clip: "sonny_walk_front", label: "FRONT WALK", sub: "on twos", x: 435 },
      { clip: "sonny_walk_back", label: "BACK WALK", sub: "from anim sheet", x: 685 },
      { clip: "sonny_run_side", label: "SIDE RUN", sub: "8 cels / 16f", x: 960 },
      { clip: "sonny_dodge_side", label: "DASH SMEAR", sub: "ant→smear→snap", x: 1270, fx: "dash" },
      { clip: "sonny_light_side", label: "LIGHT PUNCH", sub: "16f hit@4", x: 1550 },
      { clip: "sonny_heavy_side", label: "BOWL SWING", sub: "32f hit@13", x: 1775 },
    ];
    for (const item of row1) {
      const fy = 450;
      const t = item.clip === "sonny_dodge_side" ? st.tick % 28 : item.clip === "sonny_light_side" ? st.tick % 24 : item.clip === "sonny_heavy_side" ? st.tick % 40 : st.tick;
      contactShadow(ctx, item.x, fy, 46, 11);
      if (item.fx === "dash" && t >= 2 && t < 14) {
        drawOverhaulClip(ctx, O, "fx_dust_dash", t - 2, item.x - 90, fy - 58, { height: 112 });
      }
      drawOverhaulClip(ctx, O, item.clip, t, item.x, fy, { height: 225 });
      drawBadge(ctx, O, item.x, fy + 16, 210, 58, item.label, item.sub, F);
    }

    // Row 2: Towel, Boss Shoot+Muzzle, Boss Crouch/Jump/Land, Hurt, KO
    const row2: Array<{ clip: string; label: string; sub: string; x: number; muzzle?: boolean }> = [
      { clip: "sonny_towel_open", label: "TOWEL CATCH", sub: "taut stretch", x: 185 },
      { clip: "sonny_towel_hold", label: "TOWEL HOLD", sub: "caught item", x: 435 },
      { clip: "sonny_shoot_side", label: "SHOOT+MUZZLE", sub: "4 flash shapes", x: 710, muzzle: true },
      { clip: "sonny_crouch_side", label: "BOSS CROUCH", sub: "block guard", x: 970 },
      { clip: "sonny_jump_rise", label: "BOSS JUMP", sub: "rise + apex", x: 1220 },
      { clip: "sonny_land", label: "BOSS LAND", sub: "6f squash", x: 1455 },
      { clip: "sonny_hurt_side", label: "HURT RECOIL", sub: "X-eye knockback", x: 1650 },
      { clip: "sonny_ko", label: "K.O.", sub: "dizzy stars", x: 1815 },
    ];
    for (const item of row2) {
      const fy = 865;
      const t = item.muzzle ? st.tick % 18 : item.clip === "sonny_jump_rise" ? st.tick % 20 : item.clip === "sonny_land" ? st.tick % 16 : item.clip === "sonny_ko" ? 10 : st.tick;
      contactShadow(ctx, item.x, fy, 44, 11);
      drawOverhaulClip(ctx, O, item.clip, t, item.x, fy, { height: 220 });
      if (item.muzzle && t < 4) {
        const mv = `fx_muzzle_${Math.floor(st.tick / 18) % 4}`;
        drawOverhaulClip(ctx, O, mv, t, item.x + 92, fy - 118, { height: 125 });
      }
      drawBadge(ctx, O, item.x, fy + 16, 196, 58, item.label, item.sub, F);
    }
  } else if (st.page === 1) {
    // Row 1: All Boss Bertie Animations (cutout removed!)
    const berties: Array<{ clip?: string; frame?: string; label: string; sub: string; x: number; steam?: boolean; flash?: boolean }> = [
      { clip: "bertie_idle", label: "BERTIE IDLE/TAUNT", sub: "arms crossed", x: 205 },
      { clip: "bertie_juggle_windup", label: "JUGGLE WIND-UP", sub: "telegraph coil", x: 495 },
      { clip: "bertie_juggle_throw", label: "FAST THROW", sub: "strike→follow", x: 785 },
      { clip: "bertie_slide_throw", label: "SLIDE THROW", sub: "low sweep+dust", x: 1085 },
      { clip: "bertie_steamed", label: "STEAMED ENRAGE", sub: "phase shift", x: 1375, steam: true },
      { clip: "bertie_ko", label: "BERTIE K.O.", sub: "dazed stars", x: 1625, flash: true },
      { frame: "bertie_trashcan", label: "LAST CALL GAG", sub: "fatality sprite", x: 1810 },
    ];
    for (const item of berties) {
      const fy = 475;
      const t = st.tick % 44;
      contactShadow(ctx, item.x, fy, 74, 15);
      if (item.frame) {
        drawOverhaulFrame(ctx, O, "bertie", item.frame, item.x, fy, { height: 255 });
      } else if (item.clip) {
        drawOverhaulClip(ctx, O, item.clip, item.clip === "bertie_idle" ? st.tick : t, item.x, fy, {
          height: 290,
          mirror: true,
          flashAlpha: item.flash && !st.reducedFlashing && (st.tick % 24) < 5 ? 0.65 : 0,
        });
      }
      if (item.steam && t < 12) {
        drawOverhaulClip(ctx, O, "fx_steam_burst", t, item.x - 56, fy - 240, { height: 145, mirror: true });
        drawOverhaulClip(ctx, O, "fx_steam_burst", t, item.x + 56, fy - 240, { height: 145 });
      }
      drawBadge(ctx, O, item.x, fy + 16, 224, 58, item.label, item.sub, F);
    }

    // Row 2: Waitress Animations + Patrons + Dancing Couple + Jazz Trio
    const cast: Array<{ clip?: string; frame?: string; label: string; sub: string; x: number }> = [
      { clip: "waitress_walk_side", label: "WAITRESS WALK", sub: "pie-eyes cel", x: 170 },
      { clip: "waitress_windup", label: "BROOM WINDUP", sub: "telegraph", x: 385 },
      { clip: "waitress_swing", label: "BROOM SWING", sub: "stretch strike", x: 605 },
      { clip: "waitress_throw_wind", label: "TRAY THROW", sub: "tray aloft", x: 825 },
      { clip: "waitress_hurt", label: "WAITRESS HURT", sub: "cap pop + X-eye", x: 1035 },
      { clip: "crowd_dancer", label: "DANCERS", sub: "waltz sway", x: 1265 },
      { frame: "musician_brass", label: "JAZZ HORN", sub: "stage band", x: 1475 },
      { frame: "musician_drums", label: "JAZZ DRUMS", sub: "stage band", x: 1715 },
    ];
    for (const item of cast) {
      const fy = 875;
      contactShadow(ctx, item.x, fy, 46, 11);
      if (item.frame) {
        drawOverhaulFrame(ctx, O, "level1-actors", item.frame, item.x, fy, { height: 205 });
      } else if (item.clip) {
        drawOverhaulClip(ctx, O, item.clip, st.tick % 24, item.x, fy, { height: 215 });
      }
      drawBadge(ctx, O, item.x, fy + 16, 196, 58, item.label, item.sub, F);
    }
  } else {
    // Page 2: Shared FX, Projectiles, Level 1 Painted Props & Flickering 1935 Title Cards
    const fxRow: Array<{ clip: string; label: string; sub: string; x: number }> = [
      { clip: `fx_muzzle_${Math.floor(st.tick / 12) % 4}`, label: "MUZZLE (1-4)", sub: "changes each shot", x: 200 },
      { clip: "fx_hit_spark", label: "HIT SPARK", sub: "starburst on 2s", x: 465 },
      { clip: "fx_dust_dash", label: "DASH DUST", sub: "hollow O-ring", x: 730 },
      { clip: "fx_parry_burst", label: "PARRY BURST", sub: "perfect catch", x: 1005 },
      { clip: "fx_death_burst", label: "DEATH BURST", sub: "multi-stage", x: 1290 },
      { clip: "fx_steam_burst", label: "ENRAGE STEAM", sub: "boss transition", x: 1560 },
    ];
    for (const item of fxRow) {
      const cy = 315;
      drawOverhaulClip(ctx, O, item.clip, st.tick % 24, item.x, cy, { height: 175 });
      drawBadge(ctx, O, item.x, 425, 224, 58, item.label, item.sub, F);
    }

    // Projectiles showcase (far right row 1)
    const projs = ["proj_bottle", "proj_shaker", "proj_gold_glass", "proj_tray", "proj_bowling"];
    const pIdx = Math.floor(st.tick / 20) % projs.length;
    drawOverhaulFrame(ctx, O, "fx-shared", projs[pIdx], 1785, 315, { height: 115, rot: st.tick * 0.08 });
    drawBadge(ctx, O, 1785, 425, 190, 58, "PROJECTILES", "bottle/shaker/ball", F);

    // Row 2: Painted Level 1 Props + Flickering 1935 Title Cards
    const props: Array<{ frame: string; label: string; x: number; h: number }> = [
      { frame: "prop_table", label: "TABLE+LAMP", x: 180, h: 150 },
      { frame: "prop_booth", label: "VELVET BOOTH", x: 405, h: 150 },
      { frame: "prop_plant", label: "BRASS PALM", x: 615, h: 165 },
      { frame: "prop_barfront", label: "MAHOGANY BAR", x: 905, h: 135 },
      { frame: "prop_stage", label: "JAZZ STAGE", x: 1220, h: 160 },
    ];
    for (const pr of props) {
      drawOverhaulFrame(ctx, O, "level1-props", pr.frame, pr.x, 765, { height: pr.h });
      drawBadge(ctx, O, pr.x, 795, 190, 54, pr.label, "painted raster", F);
    }

    // Cycling flickering 1935 Title Cards on bottom-right!
    const cards: Array<"card_ready" | "card_last_call" | "card_knockout"> = ["card_ready", "card_last_call", "card_knockout"];
    const cardId = cards[Math.floor(st.tick / 45) % cards.length];
    drawTitleCard(ctx, O, cardId, (st.tick % 45) / 45, st.tick, st.reducedFlashing, 1615, 675, 180);
    drawBadge(ctx, O, 1615, 795, 340, 54, "1935 TITLE CARDS", "flicker on twos (0Hz reduced)", F);
  }

  // Global Film Grain / Vignette Post Layer (no opaque corner curtain over gallery showcase cards!)
  drawPostLayer(ctx, O, st.tick, st.filmGrain, st.reducedFlashing);

  // Footer controls bar (drawn cleanly above post layer)
  ctx.save();
  ctx.fillStyle = "rgba(18, 12, 8, 0.82)";
  ctx.fillRect(0, 1018, 1920, 62);
  text(
    ctx,
    `[← / →] PAGE ${st.page + 1}/${GALLERY_PAGES}   ·   [SPACE] ${st.paused ? "PAUSED" : "PLAYING"}   ·   [.] STEP 1 FRAME (60Hz)   ·   [G] FILM GRAIN: ${st.filmGrain ? "ON" : "OFF"}   ·   TICK ${st.tick}`,
    960,
    1058,
    26,
    F.hand,
    { align: "center", color: "#f3e6c8" },
  );
  if (versionSha) {
    text(ctx, `build ${versionSha}`, 26, 1058, 22, F.hand, { color: "#d6a13f" });
  }
  ctx.restore();
}
