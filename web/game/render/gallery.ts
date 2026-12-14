/**
 * Interactive runtime-only Art & Animation Gallery (/play?gallery=1).
 * - NEVER reads or writes localStorage / sessionStorage.
 * - Loops EVERY Sonny, Bertie, Level 1-9 Boss, Stage 6 Chase, Stage 10 Labyrinth, Lucy, Dawn Ending, Title, Map,
 *   Enemy, Crowd, Prop, Shared FX, Stage Medallion, and 1935 Title Card over stage-owned painted backdrops
 *   with the live film grain + vignette post layer.
 * - Supports interactive keyboard navigation:
 *     ← / → : switch gallery pages (1: Sonny, 2: Bertie & L1, 3: FX & Cards, 4: L2-3 Charlie & Desi, 5: L4-5 Tippi & Bessie, 6: L7-8 Harry & Ivy, 7: Stage 6 Chase & L9 Kewpie, 8: Stage 10 Labyrinth, Lucy, Dawn, Title & Map)
 *     SPACE : pause / resume playback
 *     .     : advance exactly 1 fixed 60 Hz frame (ideal for inspecting drawn-on-twos timing!)
 *     G     : toggle film grain post layer
 * - Supports `?gallery=1&page=1..8` (1-indexed, clamped safely) and `?gallery=1&strip=run|dash`.
 */
import type { StageId } from "../data/types";
import type { OverhaulImages } from "../engine/overhaulAssets";
import { evaluateClip } from "./anim";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { CLIPS, OVERHAUL_FRAMES } from "./atlasData";
import { text, type Fonts } from "./hud";
import { contactShadow, type Ctx } from "./ink";
import { drawLevel1BossBackdrop } from "./level1Layer";
import { drawLevel2BossBackdrop } from "./level2Layer";
import { drawLevel5BossBackdrop } from "./level5Layer";
import { drawLevel7BossBackdrop } from "./level7Layer";
import { drawLevel9BossBackdrop } from "./level9Layer";
import { stageAmbientAlpha } from "./overhaulShared";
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

export const GALLERY_PAGES = 8;

/** Which overhaul stage atlases each gallery page owns & pins (strictly <= 2 stages simultaneously). */
export function galleryStagesForPage(page: number): readonly StageId[] {
  if (page === 3) return ["charlie", "desi"];
  if (page === 4) return ["tippi", "bessie"];
  if (page === 5) return ["harry", "ivy"];
  if (page === 6) return ["chase", "kewpie"];
  if (page === 7) return ["labyrinth"];
  return ["bertie"];
}

export function createGalleryState(
  stripMode: GalleryStripMode = null,
  reducedFlashing = false,
  initialPage = 0,
): GalleryState {
  const safePage = Number.isFinite(initialPage)
    ? Math.max(0, Math.min(GALLERY_PAGES - 1, Math.trunc(initialPage)))
    : 0;
  return {
    page: safePage,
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

  // Paint a stage-owned backdrop so Pages 4-8 never depend on evicted atlases from other stages!
  const scrollX = st.stripMode ? 960 - st.tick * 12 : 960 + Math.sin(st.tick * 0.015) * 160;
  if (st.stripMode || st.page <= 2) {
    drawLevel1BossBackdrop(ctx, O, scrollX, 58 + st.tick / 120, st.tick, st.reducedFlashing);
  } else if (st.page === 3) {
    drawLevel2BossBackdrop(ctx, O, scrollX, st.tick, st.reducedFlashing);
  } else if (st.page === 4) {
    drawLevel5BossBackdrop(ctx, O, scrollX, st.tick, st.reducedFlashing);
  } else if (st.page === 5) {
    drawLevel7BossBackdrop(ctx, O, scrollX, st.tick, st.reducedFlashing);
  } else if (st.page === 6) {
    drawLevel9BossBackdrop(ctx, O, scrollX, st.tick, st.reducedFlashing);
  } else {
    const dawn = O?.["labyrinth-bg-dawn"];
    if (dawn) {
      ctx.drawImage(dawn, 0, 0, 1920, 1080);
      const shimA = stageAmbientAlpha(st.tick, st.reducedFlashing, 0.1, 0.025, 0.08, 0.2);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = `rgba(255, 228, 152, ${shimA.toFixed(3)})`;
      ctx.fillRect(680, 620, 560, 12);
      ctx.restore();
    }
  }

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
    `PAGE 1/${GALLERY_PAGES} · SONNY (ALL VIEWS & COMBAT — ON TWOS)`,
    `PAGE 2/${GALLERY_PAGES} · BOSS BERTIE (FRAME-BY-FRAME) & LEVEL 1 CAST`,
    `PAGE 3/${GALLERY_PAGES} · SHARED FX, PROJECTILES, PROPS & 1935 TITLE CARDS`,
    `PAGE 4/${GALLERY_PAGES} · LEVELS 2–3: BOSSES CHARLIE & DESI ("DDD.") + CAST`,
    `PAGE 5/${GALLERY_PAGES} · LEVELS 4–5: BOSSES TIPPI & BESSIE (DJ BOOTH) + CAST`,
    `PAGE 6/${GALLERY_PAGES} · LEVELS 7–8: BOSSES HARRY ("HARRY") & IVY ("IMPORTS") + CAST`,
    `PAGE 7/${GALLERY_PAGES} · STAGE 6 CHASE & LEVEL 9 KEWPIE (FORM 1 / 75f TRANSFORM / FORM 2)`,
    `PAGE 8/${GALLERY_PAGES} · STAGE 10 LABYRINTH, LUCY, DAWN ENDING, TITLE & 1935 WORLD MAP`,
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
      { clip: "sonny_walk_front", label: "FRONT WALK", sub: "4 cels / 16f", x: 435 },
      { clip: "sonny_walk_back", label: "BACK WALK", sub: "from anim sheet", x: 685 },
      { clip: "sonny_run_side", label: "SIDE RUN", sub: "8 cels / 16f", x: 960 },
      { clip: "sonny_dodge_side", label: "SIDE DASH", sub: "18f lunge arc", x: 1270, fx: "dash" },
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
  } else if (st.page === 2) {
    // Page 3: Shared FX, Projectiles, Level 1 Painted Props & Flickering 1935 Title Cards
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
  } else if (st.page === 3) {
    // Page 4: Levels 2 & 3 — Boss Charlie, Boss Desi (forward "DDD." strictly un-mirrored), Kitchen Rats, Nightwear Tenants & Projectiles
    const bosses: Array<{
      clip?: string;
      atlas?: "charlie" | "desi";
      frame?: string;
      label: string;
      sub: string;
      x: number;
      h: number;
      steam?: boolean;
    }> = [
      { clip: "charlie_idle", label: "CHARLIE IDLE", sub: "crab + mouse chef", x: 165, h: 255 },
      { clip: "charlie_charge_run", label: "CRAB CHARGE", sub: "scuttle lunge", x: 405, h: 255 },
      { clip: "charlie_wave_roar", label: "FOAM ROAR", sub: "sea-foam wave", x: 645, h: 255 },
      { atlas: "charlie", frame: "charlie_stockpot", label: "SPECIAL OF DAY", sub: "fatality #2", x: 875, h: 235 },
      { clip: "desi_idle", label: "DESI (\"DDD.\")", sub: "native left-facing", x: 1120, h: 265 },
      { clip: "desi_swoop_fly", label: "ROOF SWOOP", sub: "forward DDD.", x: 1365, h: 255 },
      { clip: "desi_enrage", label: "SLUMLORD RAGE", sub: "phase shift", x: 1595, h: 265, steam: true },
      { clip: "desi_card_right", label: "CARD (\"DDD.\")", sub: "un-mirrored right", x: 1805, h: 250 },
    ];
    for (const item of bosses) {
      const fy = 475;
      const t = st.tick % 44;
      contactShadow(ctx, item.x, fy, 68, 14);
      if (item.frame && item.atlas) {
        drawOverhaulFrame(ctx, O, item.atlas, item.frame, item.x, fy, { height: item.h, mirror: false });
      } else if (item.clip) {
        drawOverhaulClip(ctx, O, item.clip, item.clip.endsWith("_idle") ? st.tick : t, item.x, fy, {
          height: item.h,
          mirror: false,
        });
      }
      if (item.steam && t < 12) {
        drawOverhaulClip(ctx, O, "fx_steam_burst", t, item.x - 52, fy - 220, { height: 130, mirror: true });
        drawOverhaulClip(ctx, O, "fx_steam_burst", t, item.x + 52, fy - 220, { height: 130 });
      }
      drawBadge(ctx, O, item.x, fy + 16, 206, 58, item.label, item.sub, F);
    }

    const cast: Array<{ clip?: string; atlas?: "desi"; frame?: string; label: string; sub: string; x: number; h: number }> = [
      { clip: "rat_walk_side", label: "KITCHEN RAT", sub: "cantina walk", x: 165, h: 205 },
      { clip: "rat_swing", label: "SKILLET SWING", sub: "rat melee", x: 385, h: 205 },
      { clip: "raccoon_walk_side", label: "RACCOON", sub: "nightcap tenant", x: 615, h: 210 },
      { clip: "cat_walk", label: "PAJAMA CAT", sub: "striped jammies", x: 845, h: 210 },
      { clip: "pigeon_walk", label: "PIGEON", sub: "pink cap tenant", x: 1075, h: 210 },
      { atlas: "desi", frame: "desi_zipline", label: "LINE DRY GAG", sub: "fatality #3", x: 1320, h: 215 },
    ];
    for (const item of cast) {
      const fy = 875;
      contactShadow(ctx, item.x, fy, 46, 11);
      if (item.frame && item.atlas) {
        // desi_zipline uses a centered pivot so lift by half height to rest cleanly above its badge
        const drawY = item.frame === "desi_zipline" ? fy - item.h * 0.52 : fy;
        drawOverhaulFrame(ctx, O, item.atlas, item.frame, item.x, drawY, { height: item.h, mirror: false });
      } else if (item.clip) {
        drawOverhaulClip(ctx, O, item.clip, st.tick % 24, item.x, fy, { height: item.h });
      }
      drawBadge(ctx, O, item.x, fy + 16, 198, 58, item.label, item.sub, F);
    }

    const l2Projs = ["proj_pan", "proj_gold_pan", "proj_foam"] as const;
    const l2P = l2Projs[Math.floor(st.tick / 22) % l2Projs.length];
    drawOverhaulFrame(ctx, O, "level2-props", l2P, 1565, 765, { height: 115, rot: l2P === "proj_foam" ? 0 : st.tick * 0.08 });
    drawBadge(ctx, O, 1565, 891, 196, 58, "L2 PROJECTILES", "pan / gold / foam", F);

    const l3Projs = ["proj_vase", "proj_note", "proj_crow_wave"] as const;
    const l3P = l3Projs[Math.floor(st.tick / 22) % l3Projs.length];
    drawOverhaulFrame(ctx, O, "level3-props", l3P, 1785, 765, { height: 115, rot: l3P === "proj_vase" ? st.tick * 0.08 : 0 });
    drawBadge(ctx, O, 1785, 891, 196, 58, "L3 PROJECTILES", "vase / rent / crow", F);
  } else if (st.page === 4) {
    // Page 5: Levels 4 & 5 — Boss Tippi, Boss Bessie + Un-Mirrored DJ Booth, Shared Noir Patrons, Gorilla Bouncer & Ballroom Crowd
    const bosses: Array<{
      clip?: string;
      atlas?: "tippi" | "bessie";
      frame?: string;
      label: string;
      sub: string;
      x: number;
      h: number;
      steam?: boolean;
    }> = [
      { clip: "tippi_idle", label: "TIPPI IDLE", sub: "cabaret raven", x: 165, h: 270 },
      { clip: "tippi_swoop_fly", label: "TANGO SWOOP", sub: "stage dive", x: 405, h: 255 },
      { clip: "tippi_enrage", label: "CABARET RAGE", sub: "phase shift", x: 635, h: 265, steam: true },
      { atlas: "tippi", frame: "tippi_pole", label: "LAST DANCE GAG", sub: "fatality #4", x: 865, h: 255 },
      { clip: "bessie_idle", label: "BESSIE IDLE", sub: "ballroom DJ cat", x: 1105, h: 265 },
      { clip: "bessie_record_throw", label: "VINYL FLING", sub: "record toss", x: 1345, h: 265 },
      { clip: "bessie_booth", label: "DJ BOOTH", sub: "un-mirrored text", x: 1595, h: 205 },
      { atlas: "bessie", frame: "bessie_final_spin", label: "FINAL SPIN GAG", sub: "fatality #5", x: 1815, h: 240 },
    ];
    for (const item of bosses) {
      const fy = 475;
      const t = st.tick % 44;
      contactShadow(ctx, item.x, fy, 68, 14);
      if (item.frame && item.atlas) {
        // bessie_final_spin uses a centered pivot so lift by half height to rest cleanly above its badge
        const drawY = item.frame === "bessie_final_spin" ? fy - item.h * 0.52 : fy;
        drawOverhaulFrame(ctx, O, item.atlas, item.frame, item.x, drawY, { height: item.h, mirror: false });
      } else if (item.clip) {
        drawOverhaulClip(ctx, O, item.clip, item.clip.endsWith("_idle") ? st.tick : t, item.x, fy, {
          height: item.h,
          mirror: false,
        });
      }
      if (item.steam && t < 12) {
        drawOverhaulClip(ctx, O, "fx_steam_burst", t, item.x - 52, fy - 220, { height: 130, mirror: true });
        drawOverhaulClip(ctx, O, "fx_steam_burst", t, item.x + 52, fy - 220, { height: 130 });
      }
      drawBadge(ctx, O, item.x, fy + 16, 206, 58, item.label, item.sub, F);
    }

    const cast: Array<{ clip?: string; atlas?: "level5-actors"; frame?: string; label: string; sub: string; x: number; h: number }> = [
      { clip: "patron_enemy_walk_side", label: "NOIR PATRON", sub: "shared L4 & L5", x: 170, h: 210 },
      { clip: "patron_enemy_swing", label: "CLUB SWING", sub: "patron melee", x: 405, h: 210 },
      { clip: "bouncer_walk_side", label: "GORILLA", sub: "ballroom bouncer", x: 650, h: 225 },
      { clip: "bouncer_swing", label: "HEAVY SHOVE", sub: "bouncer melee", x: 900, h: 225 },
      { clip: "bessie_crowd_dancer", label: "BALLROOM DANCE", sub: "deco couple", x: 1155, h: 220 },
      { atlas: "level5-actors", frame: "bessie_patron_0", label: "VIP PATRON", sub: "table guest", x: 1390, h: 200 },
    ];
    for (const item of cast) {
      const fy = 875;
      contactShadow(ctx, item.x, fy, 48, 11);
      if (item.frame && item.atlas) {
        drawOverhaulFrame(ctx, O, item.atlas, item.frame, item.x, fy, { height: item.h });
      } else if (item.clip) {
        drawOverhaulClip(ctx, O, item.clip, st.tick % 24, item.x, fy, { height: item.h });
      }
      drawBadge(ctx, O, item.x, fy + 16, 204, 58, item.label, item.sub, F);
    }

    const l4Gold = Math.floor(st.tick / 24) % 2 === 1;
    drawOverhaulFrame(
      ctx,
      O,
      l4Gold ? "level4-props" : "patron-actors",
      l4Gold ? "proj_gold_stiletto" : "proj_stiletto",
      1610,
      765,
      { height: 112, rot: st.tick * 0.08 },
    );
    drawBadge(ctx, O, 1610, 891, 192, 58, "L4 STILETTO", "crimson / gold", F);

    const l5Projs = ["proj_record", "proj_gold_record", "proj_bass"] as const;
    const l5P = l5Projs[Math.floor(st.tick / 22) % l5Projs.length];
    drawOverhaulFrame(ctx, O, "level5-props", l5P, 1805, 765, { height: 115, rot: l5P === "proj_bass" ? 0 : st.tick * 0.08 });
    drawBadge(ctx, O, 1805, 891, 186, 58, "L5 VINYL/BASS", "record & wave", F);
  } else if (st.page === 5) {
    // Page 6: Levels 7 & 8 — Boss Harry (forward "HARRY" strictly un-mirrored), Boss Ivy, Hyena Mechanic, 2-Variant Walrus Dockers & Props
    const bosses: Array<{
      clip?: string;
      atlas?: "harry" | "ivy";
      frame?: string;
      label: string;
      sub: string;
      x: number;
      h: number;
    }> = [
      { clip: "harry_idle", label: "HARRY (\"HARRY\")", sub: "native left-facing", x: 165, h: 255 },
      { clip: "harry_charge_run", label: "BULLDOG LUNGE", sub: "forward HARRY", x: 405, h: 255 },
      { clip: "harry_card_right", label: "CARD (\"HARRY\")", sub: "un-mirrored right", x: 640, h: 250 },
      { atlas: "harry", frame: "harry_winch_wrapped", label: "CHOP SHOP GAG", sub: "fatality #7", x: 865, h: 250 },
      { clip: "ivy_idle", label: "IVY IDLE", sub: "antiques owl", x: 1105, h: 265 },
      { clip: "ivy_swoop_fly", label: "WHARF SWOOP", sub: "feather dive", x: 1345, h: 255 },
      { atlas: "ivy", frame: "ivy_lamp_head", label: "LAMP HEAD", sub: "fatality #8 p2", x: 1585, h: 255 },
      { atlas: "ivy", frame: "ivy_lamp_glow", label: "LIGHTS OUT", sub: "fatality #8 p3", x: 1805, h: 255 },
    ];
    for (const item of bosses) {
      const fy = 475;
      const t = st.tick % 44;
      contactShadow(ctx, item.x, fy, 68, 14);
      if (item.frame && item.atlas) {
        drawOverhaulFrame(ctx, O, item.atlas, item.frame, item.x, fy, {
          height: item.h,
          allowMirror: false,
          mirror: false,
        });
      } else if (item.clip) {
        drawOverhaulClip(ctx, O, item.clip, item.clip.endsWith("_idle") ? st.tick : t, item.x, fy, {
          height: item.h,
          mirror: false,
        });
      }
      drawBadge(ctx, O, item.x, fy + 16, 206, 58, item.label, item.sub, F);
    }

    const cast: Array<{
      clip?: string;
      atlas?: "level7-props" | "level8-props";
      frame?: string;
      label: string;
      sub: string;
      x: number;
      h: number;
    }> = [
      { clip: "mechanic_walk_side", label: "HYENA MECH", sub: "L7 walk", x: 165, h: 205 },
      { clip: "mechanic_swing", label: "WRENCH SWING", sub: "L7 melee", x: 385, h: 205 },
      { clip: "docker_walk_side", label: "WALRUS V1", sub: "turtleneck", x: 615, h: 215 },
      { clip: "docker2_swing", label: "WALRUS V2", sub: "cargo hooks", x: 845, h: 215 },
      { atlas: "level7-props", frame: "prop_winch_hook", label: "WINCH HOOK", sub: "ceiling crane", x: 1080, h: 175 },
      { atlas: "level8-props", frame: "prop_container", label: "\"IMPORTS\"", sub: "un-mirrored crate", x: 1330, h: 155 },
    ];
    for (const item of cast) {
      const fy = 875;
      contactShadow(ctx, item.x, fy, 48, 11);
      if (item.frame && item.atlas) {
        drawOverhaulFrame(ctx, O, item.atlas, item.frame, item.x, fy, {
          height: item.h,
          allowMirror: false,
          mirror: false,
        });
      } else if (item.clip) {
        drawOverhaulClip(ctx, O, item.clip, st.tick % 24, item.x, fy, { height: item.h });
      }
      drawBadge(ctx, O, item.x, fy + 16, 202, 58, item.label, item.sub, F);
    }

    const l7Projs = ["proj_muffler", "proj_wrench"] as const;
    const l7P = l7Projs[Math.floor(st.tick / 22) % l7Projs.length];
    drawOverhaulFrame(ctx, O, "level7-props", l7P, 1575, 765, { height: 115, rot: st.tick * 0.08 });
    drawBadge(ctx, O, 1575, 891, 196, 58, "L7 PROJECTILES", "muffler / wrench", F);

    const l8Projs = ["proj_lamp", "proj_pearl", "proj_gold_heirloom"] as const;
    const l8P = l8Projs[Math.floor(st.tick / 22) % l8Projs.length];
    drawOverhaulFrame(ctx, O, "level8-props", l8P, 1790, 765, {
      height: 115,
      rot: l8P === "proj_pearl" ? 0 : st.tick * 0.08,
    });
    drawBadge(ctx, O, 1790, 891, 196, 58, "L8 PROJECTILES", "lamp / pearl / gold", F);
  } else if (st.page === 6) {
    // Page 7: Stage 6 Midnight Chase + Level 9 Kewpie (Form 1, 75f Transform, Form 2, Fatality #9, Sailor Penguins & L9 Props)
    const row1: Array<{
      clip?: string;
      atlas?: "kewpie-f2";
      frame?: string;
      label: string;
      sub: string;
      x: number;
      h: number;
      centered?: boolean;
      tickMod?: number;
    }> = [
      { clip: "chase_taxi_drive", label: "\"TAXI\" CAB", sub: "un-mirrored L6", x: 165, h: 175, centered: true },
      { clip: "chase_taxi_ram", label: "RAM SURGE", sub: "golden cab ram", x: 385, h: 185, centered: true },
      { clip: "chase_limo", label: "KEWPIE LIMO", sub: "bowling-pin fin", x: 615, h: 200, centered: true },
      { clip: "chase_tow_truck", label: "\"HARRY'S\" TOW", sub: "crash T-bone", x: 855, h: 155, centered: true },
      { clip: "kewpie_f1_idle", label: "KEWPIE F1", sub: "cream tuxedo", x: 1105, h: 250 },
      { clip: "kewpie_transform", label: "75f TRANSFORM", sub: "jacket rip", x: 1345, h: 255, tickMod: 75 },
      { clip: "kewpie_f2_charge_run", label: "FORM 2 KEWPIE", sub: "forward KEWPIE", x: 1585, h: 250 },
      {
        atlas: "kewpie-f2",
        frame: Math.floor(st.tick / 36) % 2 === 0 ? "kewpie_inflate_0" : "kewpie_pop_burst",
        label: "PERFECT 300",
        sub: "fatality #9",
        x: 1805,
        h: 245,
      },
    ];
    for (const item of row1) {
      const fy = 475;
      contactShadow(ctx, item.x, fy, 68, 14);
      if (item.frame && item.atlas) {
        const drawY = item.frame === "kewpie_pop_burst" ? fy - item.h * 0.52 : fy;
        drawOverhaulFrame(ctx, O, item.atlas, item.frame, item.x, drawY, {
          height: item.h,
          allowMirror: false,
          mirror: false,
        });
      } else if (item.clip) {
        const drawY = item.centered ? fy - item.h * 0.54 : fy;
        const t = item.tickMod ? st.tick % item.tickMod : st.tick % 44;
        drawOverhaulClip(ctx, O, item.clip, t, item.x, drawY, {
          height: item.h,
          mirror: false,
        });
      }
      drawBadge(ctx, O, item.x, fy + 16, 206, 58, item.label, item.sub, F);
    }

    // Row 2: Oncoming sedans, Shield/Nitro pickups, Sailor Penguins, Pin Rack, Champagne Fountain, L9 Projectiles & Kewpie KO
    const cars = ["chase_car_0", "chase_car_1", "chase_car_2", "chase_car_3"] as const;
    const carId = cars[Math.floor(st.tick / 22) % cars.length];
    contactShadow(ctx, 165, 875, 48, 12);
    drawOverhaulFrame(ctx, O, "chase-actors", carId, 165, 760, { height: 175, allowMirror: false });
    drawBadge(ctx, O, 165, 891, 200, 58, "1935 TRAFFIC", "4 oncoming cars", F);

    const pickId = Math.floor(st.tick / 26) % 2 === 0 ? "chase_pickup_shield" : "chase_pickup_nitro";
    contactShadow(ctx, 385, 875, 42, 10);
    drawOverhaulFrame(ctx, O, "chase-actors", pickId, 385, 780, { height: 112, allowMirror: false });
    drawBadge(ctx, O, 385, 891, 200, 58, "CHASE PICKUPS", "shield / nitro", F);

    const castRow: Array<{
      clip?: string;
      atlas?: "level9-props";
      frame?: string;
      label: string;
      sub: string;
      x: number;
      h: number;
    }> = [
      { clip: "sailor_walk_side", label: "SAILOR PENGUIN", sub: "L9 yacht crew", x: 615, h: 215 },
      { clip: "sailor_swing", label: "PIN SWING", sub: "sailor melee", x: 845, h: 215 },
      { atlas: "level9-props", frame: "prop_pin_rack", label: "PIN RACK", sub: "maple lanes", x: 1080, h: 170 },
      { atlas: "level9-props", frame: "prop_fountain", label: "CHAMPAGNE", sub: "gold fountain", x: 1320, h: 190 },
      { clip: "kewpie_f2_ko", label: "KEWPIE K.O.", sub: "un-mirrored", x: 1790, h: 225 },
    ];
    for (const item of castRow) {
      const fy = 875;
      contactShadow(ctx, item.x, fy, 48, 11);
      if (item.frame && item.atlas) {
        drawOverhaulFrame(ctx, O, item.atlas, item.frame, item.x, fy, {
          height: item.h,
          allowMirror: false,
          mirror: false,
        });
      } else if (item.clip) {
        drawOverhaulClip(ctx, O, item.clip, st.tick % 24, item.x, fy, {
          height: item.h,
          mirror: false,
        });
      }
      drawBadge(ctx, O, item.x, fy + 16, 202, 58, item.label, item.sub, F);
    }

    const l9Projs = ["proj_pin", "proj_gold_pin", "proj_spiked_ball", "proj_smoke"] as const;
    const l9P = l9Projs[Math.floor(st.tick / 20) % l9Projs.length];
    drawOverhaulFrame(ctx, O, "level9-props", l9P, 1560, 765, {
      height: 115,
      rot: l9P === "proj_smoke" ? 0 : st.tick * 0.08,
      allowMirror: false,
    });
    drawBadge(ctx, O, 1560, 891, 204, 58, "L9 PROJECTILES", "pin / spiked / smoke", F);
  } else {
    // Page 8: Stage 10 Labyrinth (4 Rooms & Props), Animated Lucy, New Year's Day Dawn Ending, Title Hero Art, 1935 World Map & 10 Stage Medallions
    const row1: Array<{
      clip?: string;
      atlas?: "labyrinth-props";
      frame?: string;
      label: string;
      sub: string;
      x: number;
      h: number;
      centered?: boolean;
    }> = [
      { clip: "lucy_idle", label: "LUCY IDLE", sub: "flirty sway", x: 165, h: 245 },
      { clip: "lucy_giggle", label: "LUCY GIGGLE", sub: "map & red room", x: 390, h: 245 },
      { clip: "lucy_flee", label: "LUCY FLEE", sub: "labyrinth escape", x: 620, h: 245 },
      { clip: "lucy_gasp", label: "LUCY GASP", sub: "mirror doorway", x: 850, h: 245 },
      { clip: "lucy_boat_helm", label: "DAWN HELM", sub: "boat steering", x: 1080, h: 215 },
      { atlas: "labyrinth-props", frame: "lab_fishing_boat", label: "FISHING BOAT", sub: "3/4 rear-right", x: 1320, h: 165, centered: true },
      {
        atlas: "labyrinth-props",
        frame: (["lab_prop_pillar", "lab_prop_table", "lab_prop_booth", "lab_prop_pinrack"] as const)[Math.floor(st.tick / 28) % 4],
        label: "LABYRINTH PROPS",
        sub: "4 room obstacles",
        x: 1565,
        h: 195,
      },
      {
        atlas: "labyrinth-props",
        frame: (["lab_mask_comedy", "lab_mask_tragedy", "lab_prop_glove"] as const)[Math.floor(st.tick / 26) % 3],
        label: "MASKS & GLOVE",
        sub: "tracking sclera",
        x: 1790,
        h: 145,
        centered: true,
      },
    ];
    for (const item of row1) {
      const fy = 475;
      contactShadow(ctx, item.x, fy, 58, 12);
      if (item.frame && item.atlas) {
        const drawY = item.centered ? fy - item.h * 0.56 : fy;
        drawOverhaulFrame(ctx, O, item.atlas, item.frame, item.x, drawY, {
          height: item.h,
          allowMirror: false,
          mirror: false,
        });
      } else if (item.clip) {
        drawOverhaulClip(ctx, O, item.clip, st.tick % 48, item.x, fy, {
          height: item.h,
          mirror: false,
        });
      }
      drawBadge(ctx, O, item.x, fy + 16, 206, 58, item.label, item.sub, F);
    }

    // Row 2: Framed Miniature Preview Plates (Title Hero Art, 1935 World Map, 4 Labyrinth Rooms, Dawn Ending) + Cycling 10 Stage Medallions
    const drawMiniPlate = (
      x: number,
      y: number,
      w: number,
      h: number,
      drawInside: () => void,
      title: string,
      sub: string,
    ) => {
      ctx.save();
      ctx.fillStyle = "#16100d";
      ctx.fillRect(x, y, w, h);
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      drawInside();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = "#d6a13f";
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
      drawBadge(ctx, O, x + w / 2, y + h + 16, Math.min(340, w), 58, title, sub, F);
    };

    const py = 656;
    const ph = 216;
    const pw = 368;
    drawMiniPlate(
      76,
      py,
      pw,
      ph,
      () => {
        if (O?.["shell-title-bg"]) ctx.drawImage(O["shell-title-bg"], 76, py, pw, ph);
      },
      "TITLE HERO ART",
      "1935 New Year's Eve",
    );

    drawMiniPlate(
      476,
      py,
      pw,
      ph,
      () => {
        if (O?.["shell-map-bg"]) ctx.drawImage(O["shell-map-bg"], 476, py, pw, ph);
      },
      "1935 WORLD MAP",
      "all 10 city & harbor stops",
    );

    const labRooms = [
      { key: "labyrinth-bg-mirror", label: "MIRROR HALL" },
      { key: "labyrinth-bg-mask", label: "MASK PARLOR" },
      { key: "labyrinth-bg-red", label: "THE RED ROOM" },
      { key: "labyrinth-bg-collection", label: "THE COLLECTION" },
    ] as const;
    const curLab = labRooms[Math.floor(st.tick / 36) % labRooms.length];
    drawMiniPlate(
      876,
      py,
      pw,
      ph,
      () => {
        const wImg = O?.[curLab.key];
        const fImg = O?.["labyrinth-bg-floor"];
        if (wImg) ctx.drawImage(wImg, 876, py, pw, Math.round(ph * 0.56));
        if (fImg) ctx.drawImage(fImg, 876, py + Math.round(ph * 0.56), pw, Math.round(ph * 0.44));
      },
      "4 LABYRINTH ROOMS",
      curLab.label,
    );

    drawMiniPlate(
      1276,
      py,
      328,
      ph,
      () => {
        if (O?.["labyrinth-bg-dawn"]) ctx.drawImage(O["labyrinth-bg-dawn"], 1276, py, 328, ph);
        const railF = OVERHAUL_FRAMES["labyrinth-props"]?.dawn_railing;
        if (O?.["labyrinth-props"] && railF) {
          ctx.drawImage(O["labyrinth-props"], railF.x, railF.y, railF.w, railF.h, 1276, py + ph - 58, 328, 58);
        }
      },
      "DAWN ENDING",
      "1920x1080 stern finale",
    );

    const meds = [
      "med_bertie",
      "med_charlie",
      "med_desi",
      "med_tippi",
      "med_bessie",
      "med_chase",
      "med_harry",
      "med_ivy",
      "med_kewpie",
      "med_labyrinth",
    ] as const;
    const curMed = meds[Math.floor(st.tick / 20) % meds.length];
    drawOverhaulFrame(ctx, O, "shell-ui", curMed, 1748, py + ph / 2, {
      height: 196,
      allowMirror: false,
    });
    drawBadge(ctx, O, 1748, py + ph + 16, 224, 58, "10 MEDALLIONS", curMed.replace("med_", "").toUpperCase(), F);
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
