/**
 * Bonus Chase renderer: true 90-degree overhead city street (GDD §4.1, §4.4).
 * Flat-cel + crisp #0d0a07 ink (zero shadowBlur, zero Neon bloom).
 */
import { CHASE } from "../data/difficulty";
import type { Assets } from "../engine/assets";
import type { OverhaulImages } from "../engine/overhaulAssets";
import type { ChaseState } from "../logic/chase";
import type { GameState } from "../logic/game";
import {
  drawChaseForegroundOverlay,
  drawChasePickupsOverhaul,
  drawChaseRoadAndRooftops,
  drawChaseVehiclesOverhaul,
  hasChaseOverhaul,
} from "./chaseLayer";
import { drawFx, type Fx } from "./fx";
import { label, panel, playerHud, text, type Fonts } from "./hud";
import { blobPath, ellipsePath, flat, inked, line, type Ctx } from "./ink";
import { INK, PARCHMENT } from "./palette";

const CAR_COLORS = ["#4a5d74", "#7a363c", "#47604c", "#74624c"] as const;

function drawSedan(ctx: Ctx, x: number, y: number, col: string) {
  inked(ctx, (c) => c.roundRect(x - 42, y - 68, 84, 136, 18), col, 4);
  // Roof + rear/front windshields
  inked(ctx, (c) => c.roundRect(x - 30, y - 30, 60, 62, 10), "#272930", 3);
  flat(ctx, (c) => c.roundRect(x - 24, y - 20, 48, 42, 6), col);
  // Headlights facing DOWN (oncoming traffic)
  for (const hx of [-26, 26]) inked(ctx, (c) => ellipsePath(c, x + hx, y + 62, 9, 6), "#f7e39c", 2);
}

function drawTaxi(ctx: Ctx, x: number, y: number, ramming: boolean, shield: number, time: number) {
  if (ramming) {
    // Ram bumper burst arcs
    inked(ctx, (c) => blobPath(c, [[x - 56, y - 72], [x, y - 108], [x + 56, y - 72], [x + 36, y - 62], [x - 36, y - 62]], 0.15), "#f2c14e", 3);
  }
  inked(ctx, (c) => c.roundRect(x - 44, y - 72, 88, 144, 18), "#e8b434", 4);
  // Black-and-white checkered cab stripe along sides
  for (let i = 0; i < 6; i++) {
    flat(ctx, (c) => c.rect(x - 42, y - 46 + i * 16, 8, 8), i % 2 === 0 ? INK : "#fbf8f0");
    flat(ctx, (c) => c.rect(x + 34, y - 46 + i * 16, 8, 8), i % 2 === 0 ? INK : "#fbf8f0");
  }
  // Cab roof + glowing TAXI sign
  inked(ctx, (c) => c.roundRect(x - 30, y - 28, 60, 62, 10), "#22242a", 3);
  flat(ctx, (c) => c.roundRect(x - 24, y - 18, 48, 42, 6), "#f0c560");
  inked(ctx, (c) => c.roundRect(x - 18, y - 10, 36, 14, 3), "#fbf8f0", 2);
  // Tail lights facing down, headlights facing up
  for (const hx of [-26, 26]) {
    inked(ctx, (c) => ellipsePath(c, x + hx, y - 66, 9, 6), "#fff6d6", 2);
    inked(ctx, (c) => ellipsePath(c, x + hx, y + 66, 9, 5), "#b8323a", 2);
  }
  if (shield > 0) {
    ctx.save();
    ctx.strokeStyle = "#86e4e0";
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 8]);
    ctx.beginPath();
    ctx.ellipse(x, y, 64 + Math.sin(time * 0.15) * 3, 92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** Kewpie's unmistakable white bowling-pin stretch limousine weaving ahead! */
function drawPinLimo(ctx: Ctx, x: number, y: number) {
  inked(
    ctx,
    (c) =>
      blobPath(
        c,
        [
          [x - 28, y - 108],
          [x + 28, y - 108],
          [x + 20, y - 62],
          [x + 48, y + 18],
          [x + 38, y + 92],
          [x - 38, y + 92],
          [x - 48, y + 18],
          [x - 20, y - 62],
        ],
        0.28,
      ),
    "#fbf6ea",
    4,
  );
  // Twin red bowling-pin neck stripes
  flat(ctx, (c) => c.rect(x - 22, y - 66, 44, 8), "#b8323a");
  flat(ctx, (c) => c.rect(x - 24, y - 52, 48, 8), "#b8323a");
  // Dark tinted sunroof + pink tail fins
  inked(ctx, (c) => c.roundRect(x - 26, y - 10, 52, 66, 8), "#22242c", 3);
  for (const tx of [-28, 28]) inked(ctx, (c) => ellipsePath(c, x + tx, y + 86, 10, 5), "#e86a82", 2);
}

function drawTowTruck(ctx: Ctx, x: number, y: number, font: string) {
  // Horizontal tow truck roaring in from the right cross street ("HARRY'S HOLY HAULERS")
  inked(ctx, (c) => c.roundRect(x - 110, y - 64, 240, 128, 16), "#384b66", 4);
  inked(ctx, (c) => c.roundRect(x - 104, y - 50, 74, 100, 10), "#b8323a", 3.5);
  // Rear crane boom + yellow hazard stripes
  inked(ctx, (c) => c.rect(x + 20, y - 16, 98, 32), "#d6a13f", 3.5);
  // Bright headlights pointing left
  for (const hy of [-36, 36]) inked(ctx, (c) => ellipsePath(c, x - 108, y + hy, 8, 12), "#fff6d6", 2);
  text(ctx, "HARRY'S", x + 30, y + 6, 26, font, { align: "center", color: "#f3e6c8", outline: 5 });
}

export function drawChase(
  ctx: Ctx,
  g: GameState,
  s: ChaseState,
  A: Assets,
  fx: Fx,
  F: Fonts,
  time: number,
  overhaul?: OverhaulImages,
) {
  const animTick = fx.track.animTick;
  const reduced = g.save.settings.reducedFlashing;

  if (hasChaseOverhaul(overhaul)) {
    drawChaseRoadAndRooftops(ctx, overhaul, s, animTick, reduced);
    drawChasePickupsOverhaul(ctx, overhaul, s, animTick, reduced);
    drawChaseVehiclesOverhaul(ctx, overhaul, s, animTick, reduced, (warnX) => {
      text(ctx, "!", warnX, 76, 56, F.display, { align: "center", color: "#f2c14e", outline: 8 });
    });
    drawChaseForegroundOverlay(ctx, overhaul, s);
  } else {
    // Night city avenue rooftops on left/right margins (procedural fallback when overhaul atlases unavailable)
    ctx.fillStyle = "#191c28";
    ctx.fillRect(0, 0, 1920, 1080);

    // Sidewalks
    ctx.fillStyle = "#8a857a";
    ctx.fillRect(CHASE.roadLeft - 72, 0, 72, 1080);
    ctx.fillRect(CHASE.roadRight, 0, 72, 1080);
    // Asphalt avenue
    ctx.fillStyle = "#2d3038";
    ctx.fillRect(CHASE.roadLeft, 0, CHASE.roadRight - CHASE.roadLeft, 1080);

    // Scrolling Art Deco building roofs & fire hydrants along sidewalks
    const scroll = s.dist % 220;
    for (let y = -220 + scroll; y < 1200; y += 220) {
      inked(ctx, (c) => c.rect(24, y, CHASE.roadLeft - 112, 180), "#252938", 4);
      inked(ctx, (c) => c.rect(CHASE.roadRight + 88, y + 40, 1920 - CHASE.roadRight - 112, 180), "#252938", 4);
      // Warm rooftop skylights
      flat(ctx, (c) => c.rect(90, y + 52, 140, 68), "#3a3644");
      flat(ctx, (c) => c.rect(CHASE.roadRight + 140, y + 92, 140, 68), "#3a3644");
      // Fire hydrants on curbs
      inked(ctx, (c) => ellipsePath(c, CHASE.roadLeft - 30, y + 90, 12, 12), "#b8323a", 3);
      inked(ctx, (c) => ellipsePath(c, CHASE.roadRight + 30, y + 170, 12, 12), "#b8323a", 3);
    }

    // Curb ink borders & scrolling lane dashes
    line(ctx, (c) => {
      c.moveTo(CHASE.roadLeft, 0);
      c.lineTo(CHASE.roadLeft, 1080);
      c.moveTo(CHASE.roadRight, 0);
      c.lineTo(CHASE.roadRight, 1080);
    }, 5, INK);

    const dashScroll = s.dist % 110;
    ctx.save();
    ctx.strokeStyle = "#f2c14e";
    ctx.lineWidth = 6;
    ctx.setLineDash([48, 62]);
    ctx.lineDashOffset = -dashScroll;
    for (let i = 1; i < CHASE.lanes.length; i++) {
      const lx = (CHASE.lanes[i - 1] + CHASE.lanes[i]) / 2;
      ctx.beginPath();
      ctx.moveTo(lx, -110);
      ctx.lineTo(lx, 1190);
      ctx.stroke();
    }
    ctx.restore();

    // Cross-street intersection visible during scripted Tow Truck crash
    if (s.phase === "crash") {
      ctx.fillStyle = "#2d3038";
      ctx.fillRect(0, s.playerY - 110, 1920, 220);
      line(ctx, (c) => {
        c.moveTo(0, s.playerY - 110);
        c.lineTo(1920, s.playerY - 110);
        c.moveTo(0, s.playerY + 110);
        c.lineTo(1920, s.playerY + 110);
      }, 5, INK);
    }

    // Pickups
    for (const pk of s.pickups) {
      inked(ctx, (c) => ellipsePath(c, pk.x, pk.y, 32, 32), pk.kind === "shield" ? "#86e4e0" : "#f2c14e", 4);
      text(ctx, pk.kind === "shield" ? "S" : "⚡", pk.x, pk.y + 12, 34, F.display, { align: "center", color: INK });
    }

    // Oncoming traffic + top-edge headlight telegraph beams!
    for (const c of s.cars) {
      if (c.telegraph > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(247,227,156,0.34)";
        ctx.beginPath();
        ctx.moveTo(c.x - 32, 0);
        ctx.lineTo(c.x + 32, 0);
        ctx.lineTo(c.x + 76, 220);
        ctx.lineTo(c.x - 76, 220);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        text(ctx, "!", c.x, 76, 56, F.display, { align: "center", color: "#f2c14e", outline: 8 });
        continue;
      }
      drawSedan(ctx, c.x, c.y, CAR_COLORS[c.color % CAR_COLORS.length]);
    }

    // Kewpie's limo ahead
    drawPinLimo(ctx, s.limoX, s.limoY);

    // Sonny's cab
    ctx.save();
    if (s.invuln > 0 && s.phase === "drive") {
      if (reduced) ctx.globalAlpha = 0.65;
      else if (Math.floor(animTick / 12) % 2 === 0) ctx.globalAlpha = 0.5;
    }
    drawTaxi(ctx, s.playerX, s.playerY, s.ramFrames > 0, s.shield, animTick);
    ctx.restore();

    // Harry's Tow Truck during T-bone crash
    if (s.phase === "crash") drawTowTruck(ctx, s.towX, s.towY, F.display);
  }
  void time;

  drawFx(ctx, fx, "chase", (x, y) => [x, y], F.display, overhaul);

  // HUD
  playerHud(ctx, A, F, s.hp, g.lives, g.score, `CHECKPOINT ${s.checkpoint + 1}/3`, undefined, overhaul);

  // Progress bar + checkpoint pips at bottom center
  const prog = Math.min(1, s.dist / CHASE.totalDist);
  panel(ctx, 560, 996, 800, 64, undefined, overhaul);
  inked(ctx, (c) => c.roundRect(600, 1018, 720, 22, 8), "#2b2420", 3);
  flat(ctx, (c) => c.roundRect(604, 1022, 712 * prog, 14, 5), "#f2c14e");
  for (const cp of CHASE.checkpoints) {
    const px = 604 + 712 * cp;
    inked(ctx, (c) => ellipsePath(c, px, 1029, 8, 8), PARCHMENT.light, 2.5);
  }
  const ramText = s.ramCool === 0 ? `${label("ram")}: RAM READY` : "RAM CHARGING...";
  text(ctx, `${ramText}  ·  ${label("brake")}: BRAKE`, 960, 984, 28, F.hand, {
    align: "center",
    color: "#f3e6c8",
    outline: 6,
  });
}
