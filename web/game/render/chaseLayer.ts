/**
 * Stage 6 ("The Midnight Chase") — 100% painted true 90-degree overhead night city avenue renderer.
 * - Seamless 1920x540 painted wet-asphalt road & Art Deco sidewalk tile (`chase-bg-road`)
 * - Scrolling painted Art Deco building rooftops, curb fire hydrants & warm wrought-iron streetlamps
 * - Scripted Tow Truck T-bone cross-street corridor (`[playerY - 125, playerY + 125]`) cleanly clips
 *   BOTH Layer 1 margin rooftops/curb props AND Layer 2 outer skyscraper cornices so nothing occludes the crash!
 * - Strictly pause-safe (`animTick`, never raw `time`) and 0 Hz static under `reducedFlashing`.
 * - Text-bearing vehicles (`chase_taxi_*` "TAXI", `chase_tow_truck` "HARRY'S") strictly forbid horizontal mirroring.
 */
import { CHASE } from "../data/difficulty";
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { ChaseState } from "../logic/chase";
import { drawOverhaulClip, drawOverhaulFrame } from "./atlas";
import { contactShadow, type Ctx } from "./ink";
import { catchableGlowAlpha, stageAmbientAlpha } from "./overhaulShared";

const ROAD_TILE_H = 540;
const ROOF_STRIDE = 270;

export function hasChaseOverhaul(O: OverhaulImages | undefined): boolean {
  return Boolean(O?.["chase-bg-road"] && O?.["chase-actors"]);
}

/** Draw Layer 0 & 1 painted scrolling avenue, Art Deco margin rooftops, curb props & crash cross-street. */
export function drawChaseRoadAndRooftops(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  s: ChaseState,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  const roadImg = O?.["chase-bg-road"];
  if (!roadImg || !O?.["chase-actors"]) return false;

  const roadScroll = Math.round(((s.dist % ROAD_TILE_H) + ROAD_TILE_H) % ROAD_TILE_H);
  for (let y = roadScroll - ROAD_TILE_H; y < 1080; y += ROAD_TILE_H) {
    ctx.drawImage(roadImg, 0, y, 1920, ROAD_TILE_H);
  }

  const inCrash = s.phase === "crash";
  const crashTop = s.playerY - 125;
  const crashBot = s.playerY + 125;

  // Scrolling Art Deco painted building rooftops & curb hydrants / streetlamps (skipping crash cross-street corridor!)
  const roofScroll = ((s.dist % ROOF_STRIDE) + ROOF_STRIDE) % ROOF_STRIDE;
  const baseIdx = Math.floor(s.dist / ROOF_STRIDE);
  const lampAlpha = stageAmbientAlpha(animTick, reducedFlashing, 0.11, 0.025, 0.09, 0.4);

  for (let row = -1; row <= 5; row++) {
    const cy = Math.round(row * ROOF_STRIDE + roofScroll);
    if (cy < -180 || cy > 1260) continue;
    const tileIdx = row - baseIdx;
    const leftInCross = inCrash && cy + 120 > crashTop && cy - 120 < crashBot;
    const rightCy = cy + 44;
    const rightInCross = inCrash && rightCy + 120 > crashTop && rightCy - 120 < crashBot;

    if (!leftInCross) {
      const leftRoof = (Math.abs(tileIdx) % 2 === 0) ? "chase_roof_0" : "chase_roof_1";
      drawOverhaulFrame(ctx, O, "chase-actors", leftRoof, 158, cy, { height: 240, allowMirror: false });
    }
    if (!rightInCross) {
      const rightRoof = (Math.abs(tileIdx + 1) % 2 === 0) ? "chase_roof_0" : "chase_roof_1";
      drawOverhaulFrame(ctx, O, "chase-actors", rightRoof, 1762, rightCy, { height: 240, allowMirror: false });
    }

    // Curb fire hydrants & Art Deco streetlamps along sidewalks (strictly outside cross-street!)
    const hyL = cy + 60;
    if (!inCrash || hyL < crashTop || hyL > crashBot) {
      if (Math.abs(tileIdx) % 2 === 0) {
        drawOverhaulFrame(ctx, O, "chase-actors", "chase_hydrant", CHASE.roadLeft - 34, hyL, { height: 42 });
      } else {
        drawOverhaulFrame(ctx, O, "chase-actors", "chase_streetlamp", CHASE.roadLeft - 14, hyL, { height: 74 });
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const gL = ctx.createRadialGradient(CHASE.roadLeft + 18, hyL, 8, CHASE.roadLeft + 18, hyL, 128);
        gL.addColorStop(0, `rgba(255, 218, 122, ${lampAlpha.toFixed(3)})`);
        gL.addColorStop(1, "rgba(255, 218, 122, 0)");
        ctx.fillStyle = gL;
        ctx.beginPath();
        ctx.arc(CHASE.roadLeft + 18, hyL, 128, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    const hyR = cy + 150;
    if (!inCrash || hyR < crashTop || hyR > crashBot) {
      if (Math.abs(tileIdx + 1) % 2 === 0) {
        drawOverhaulFrame(ctx, O, "chase-actors", "chase_hydrant", CHASE.roadRight + 34, hyR, { height: 42 });
      } else {
        drawOverhaulFrame(ctx, O, "chase-actors", "chase_streetlamp", CHASE.roadRight + 14, hyR, {
          height: 74,
          mirror: true,
        });
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const gR = ctx.createRadialGradient(CHASE.roadRight - 18, hyR, 8, CHASE.roadRight - 18, hyR, 128);
        gR.addColorStop(0, `rgba(255, 218, 122, ${lampAlpha.toFixed(3)})`);
        gR.addColorStop(1, "rgba(255, 218, 122, 0)");
        ctx.fillStyle = gR;
        ctx.beginPath();
        ctx.arc(CHASE.roadRight - 18, hyR, 128, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Painted horizontal cross-street intersection composited directly from chase-bg-road asphalt during Tow Truck crash!
  if (inCrash) {
    const iy = Math.round(s.playerY - 110);
    // Sample pure asphalt band x=420..660 from chase-bg-road and tile smoothly across 0..1920
    for (let sx = 0; sx < 1920; sx += 240) {
      ctx.drawImage(roadImg, 420, 40, 240, 220, sx, iy, 240, 220);
    }
    // Painted crosswalk curb borders (top & bottom of cross-street)
    ctx.fillStyle = "#0d0a07";
    ctx.fillRect(0, iy, 1920, 5);
    ctx.fillRect(0, iy + 215, 1920, 5);
    // Subtle vintage painted crosswalk zebra bars flanking the intersection
    ctx.fillStyle = "rgba(243, 230, 200, 0.34)";
    for (let zx = CHASE.roadLeft + 44; zx < CHASE.roadRight - 44; zx += 84) {
      ctx.fillRect(zx, iy - 28, 42, 16);
      ctx.fillRect(zx, iy + 232, 42, 16);
    }
  }

  return true;
}

/** Draw painted Chase pickups (Shield & Nitro) with 0 Hz-safe rim halo. */
export function drawChasePickupsOverhaul(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  s: ChaseState,
  animTick: number,
  reducedFlashing: boolean,
): boolean {
  if (!O?.["chase-actors"]) return false;
  const glowA = catchableGlowAlpha(animTick, reducedFlashing);
  const bob = reducedFlashing ? 1 : 1 + Math.sin(animTick * 0.16) * 0.05;
  for (const pk of s.pickups) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle =
      pk.kind === "shield"
        ? `rgba(116, 240, 236, ${glowA.toFixed(3)})`
        : `rgba(255, 214, 96, ${glowA.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(pk.x, pk.y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawOverhaulFrame(
      ctx,
      O,
      "chase-actors",
      pk.kind === "shield" ? "chase_pickup_shield" : "chase_pickup_nitro",
      pk.x,
      pk.y,
      { height: 76 * bob, allowMirror: false },
    );
  }
  return true;
}

/** Draw all painted overhead vehicles (oncoming traffic + Kewpie's Pin Limo + Sonny's Taxi + Harry's Tow Truck). */
export function drawChaseVehiclesOverhaul(
  ctx: Ctx,
  O: OverhaulImages | undefined,
  s: ChaseState,
  animTick: number,
  reducedFlashing: boolean,
  drawTelegraphWarn: (x: number) => void,
): boolean {
  if (!O?.["chase-actors"]) return false;

  // 1. Oncoming traffic sedans & headlight telegraph beams
  const beamA = stageAmbientAlpha(animTick, reducedFlashing, 0.14, 0.02, 0.18, 0);
  for (const c of s.cars) {
    if (c.telegraph > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const grad = ctx.createLinearGradient(c.x, 0, c.x, 230);
      grad.addColorStop(0, `rgba(255, 232, 148, ${(beamA * 2.2).toFixed(3)})`);
      grad.addColorStop(1, "rgba(255, 232, 148, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(c.x - 32, 0);
      ctx.lineTo(c.x + 32, 0);
      ctx.lineTo(c.x + 84, 230);
      ctx.lineTo(c.x - 84, 230);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      drawTelegraphWarn(c.x);
      continue;
    }
    const carFrame = `chase_car_${Math.abs(c.color) % 4}`;
    const spinRot = c.knocked ? c.knocked * ((animTick * 0.24) % (Math.PI * 2)) : 0;
    contactShadow(ctx, c.x + 4, c.y + 6, 48, 72);
    drawOverhaulFrame(ctx, O, "chase-actors", carFrame, c.x, c.y, {
      height: 158,
      rot: spinRot,
      allowMirror: false,
    });
  }

  // 2. Kewpie's white bowling-pin stretch limousine weaving ahead (culled cleanly once off top edge!)
  if (s.limoY > -220) {
    contactShadow(ctx, s.limoX + 4, s.limoY + 8, 52, 108);
    drawOverhaulClip(ctx, O, "chase_limo", animTick, s.limoX, s.limoY, { height: 220, mirror: false });
  }

  // 3. Sonny's 1935 Yellow Checkered TAXI cab (pause-safe invuln & steer tilt; ignores stale playerVx in crash!)
  ctx.save();
  if (s.invuln > 0 && s.phase === "drive") {
    if (reducedFlashing) ctx.globalAlpha = 0.65;
    else if (Math.floor(animTick / 12) % 2 === 0) ctx.globalAlpha = 0.5;
  }

  // Warm twin headlight cones ahead of Sonny's cab
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const headGrad = ctx.createLinearGradient(s.playerX, s.playerY - 64, s.playerX, s.playerY - 260);
  headGrad.addColorStop(0, "rgba(255, 240, 178, 0.24)");
  headGrad.addColorStop(1, "rgba(255, 240, 178, 0)");
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.moveTo(s.playerX - 36, s.playerY - 64);
  ctx.lineTo(s.playerX + 36, s.playerY - 64);
  ctx.lineTo(s.playerX + 94, s.playerY - 260);
  ctx.lineTo(s.playerX - 94, s.playerY - 260);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle steer tilt during drive; clean 0 tilt pre-impact during crash; comic knockback spin after T-bone!
  let taxiRot = 0;
  if (s.phase === "drive") {
    taxiRot = Math.max(-0.14, Math.min(0.14, s.playerVx * 0.008));
  } else if (s.crashed) {
    taxiRot = -Math.min(1.15, (s.phaseFrames - 42) * 0.045);
  }
  const rumbleY = s.phase === "drive" && !reducedFlashing ? Math.sin(animTick * 0.45) * 1.4 : 0;

  contactShadow(ctx, s.playerX + 4, s.playerY + 6, 48, 76);
  const clipId = s.ramFrames > 0 ? "chase_taxi_ram" : "chase_taxi_drive";
  drawOverhaulClip(ctx, O, clipId, animTick, s.playerX, s.playerY + rumbleY, {
    height: 168,
    rot: taxiRot,
    mirror: false,
  });

  // Nitro boost exhaust streak & Shield ring (strictly 0 Hz static when reducedFlashing ON!)
  if (s.nitroFrames > 0 && s.phase === "drive") {
    const na = stageAmbientAlpha(animTick, reducedFlashing, 0.13, 0.03, 0.18, 0);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = `rgba(255, 206, 86, ${(na * 2.5).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(s.playerX, s.playerY + 96, 26, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (s.shield > 0) {
    const rPulse = reducedFlashing ? 0 : Math.sin(animTick * 0.15) * 3;
    ctx.save();
    ctx.strokeStyle = "#86e4e0";
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 8]);
    ctx.beginPath();
    ctx.ellipse(s.playerX, s.playerY, 64 + rPulse, 94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 4. Harry's Tow Truck ("HARRY'S" — strictly un-mirrored, blazing left headlights!)
  if (s.phase === "crash") {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const towBeam = ctx.createLinearGradient(s.towX - 110, s.towY, s.towX - 360, s.towY);
    towBeam.addColorStop(0, "rgba(255, 240, 178, 0.34)");
    towBeam.addColorStop(1, "rgba(255, 240, 178, 0)");
    ctx.fillStyle = towBeam;
    ctx.beginPath();
    ctx.moveTo(s.towX - 110, s.towY - 46);
    ctx.lineTo(s.towX - 110, s.towY + 46);
    ctx.lineTo(s.towX - 360, s.towY + 110);
    ctx.lineTo(s.towX - 360, s.towY - 110);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    contactShadow(ctx, s.towX + 6, s.towY + 8, 128, 66);
    drawOverhaulClip(ctx, O, "chase_tow_truck", animTick, s.towX, s.towY, {
      height: 158,
      mirror: false,
    });
  }

  return true;
}

/** Layer 2 outer high-rise cornice silhouettes (strictly inside x < 310 & x > 1610, clipped out of crash cross-street!). */
export function drawChaseForegroundOverlay(ctx: Ctx, O: OverhaulImages | undefined, s: ChaseState) {
  if (!O?.["chase-actors"]) return;
  const fgStride = 540;
  const fgScroll = Math.round(((s.dist * 1.15) % fgStride + fgStride) % fgStride);
  const inCrash = s.phase === "crash";
  const crashTop = s.playerY - 125;
  const crashBot = s.playerY + 125;

  for (let y = fgScroll - fgStride; y < 1260; y += fgStride) {
    const bottomY = y + 320;
    const rightBottomY = bottomY + 160;
    const leftInCross = inCrash && bottomY > crashTop && bottomY - 270 < crashBot;
    const rightInCross = inCrash && rightBottomY > crashTop && rightBottomY - 270 < crashBot;

    if (!leftInCross) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 290, 1080);
      ctx.clip();
      drawOverhaulFrame(ctx, O, "chase-actors", "chase_fg_left", -12, bottomY, {
        height: 270,
        alpha: 0.72,
        allowMirror: false,
      });
      ctx.restore();
    }

    if (!rightInCross) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(1630, 0, 290, 1080);
      ctx.clip();
      drawOverhaulFrame(ctx, O, "chase-actors", "chase_fg_right", 1932, rightBottomY, {
        height: 270,
        alpha: 0.72,
        allowMirror: false,
      });
      ctx.restore();
    }
  }
}
