/** Tuning constants. All times are in 60 Hz frames; distances in world px. */
export const HP_PER_SEGMENT = 6;
export const HP_SEGMENTS = 3;
/** Number of segments shown on both fighters' bars in Street Fighter boss-fight mode. */
export const BOSS_HP_SEGMENTS = 7;
export const DMG_MINOR = 2;
export const DMG_MAJOR = 6;
export const HEAL_HOTDOG = 3;
export const HEAL_PIE = 6;
export const START_LIVES = 3;
export const HURT_IFRAMES = 60;

/**
 * Scale a raw lead-up damage tier (DMG_MINOR = 2, medium = 4, DMG_MAJOR = 6) onto Sonny's
 * boss-mode health pool (`bossMaxHp`). Maps the 3-pip room grammar 1:1 onto the 7-segment
 * boss bar (minor = 1/3 seg, medium = 2/3 seg, major = 1 full seg). Uses Math.ceil so every
 * boss cleanly KOs on hit 7 for major attacks without leaving a 1-3 HP sliver.
 */
export function bossAttackDamage(rawDmg: number, bossMaxHp: number): number {
  if (rawDmg <= 0) return 0;
  return Math.max(1, Math.ceil((rawDmg * bossMaxHp) / (BOSS_HP_SEGMENTS * HP_PER_SEGMENT)));
}

export const TOWEL = {
  /** frames from press until the projectile reaches the catch radius */
  perfect: 6,
  good: 15,
  /** a projectile that reaches an idle player waits this many frames before it hits (early-press grace) */
  grace: 3,
  /** holding past the good window raises the towel too late: cooldown before another try */
  lateCooldown: 20,
  radius: 78,
  hitstopPerfect: 8,
  throwSpeed: 15,
} as const;

export const PLAYER_ROOM = {
  speed: 5.4,
  accel: 0.35,
  slipAccel: 0.05,
  radius: 26,
  lightFrames: 16,
  lightActive: [4, 9] as const,
  lightRange: 96,
  lightDamage: 4,
  heavyFrames: 32,
  heavyActive: [13, 19] as const,
  heavyRange: 118,
  heavyDamage: 9,
  dodgeFrames: 18,
  dodgeIframes: [2, 16] as const,
  dodgeSpeed: 11.5,
  dodgeCooldown: 28,
  hitstop: 4,
} as const;

export const PLAYER_BOSS = {
  speed: 7.5,
  jumpV: 21,
  gravity: 1.1,
  width: 70,
  height: 200,
  crouchHeight: 120,
  blockFactor: 1 / 3,
} as const;

/** Total frames Sonny spends airborne during a boss jump (~39 frames). */
export const JUMP_AIRTIME = Math.ceil((2 * PLAYER_BOSS.jumpV) / PLAYER_BOSS.gravity);
/** Peak boss jump height in world px (~200.45 px). */
export const JUMP_APEX = (PLAYER_BOSS.jumpV * PLAYER_BOSS.jumpV) / (2 * PLAYER_BOSS.gravity);

export const RETURN_MULT = { good: 2, perfect: 3 } as const;

export const LAUNCHER = {
  maxCharge: 100,
  shotsPerCharge: 3,
  chargeRoomHit: 10,
  chargeBossTauntHit: 12,
  chargeGoodCatch: 25,
  chargePerfectCatch: 40,
  roomDamage: 18,
  bossDamage: 24,
  speed: 19,
  cooldown: 22,
} as const;

export const CHASE = {
  lanes: [540, 820, 1100, 1380] as const,
  laneSpacing: 280,
  roadLeft: 400,
  roadRight: 1520,
  steerSpeed: 15,
  telegraphFrames: 45,
  ramFrames: 18,
  ramCooldown: 120,
  baseSpeed: 9,
  maxSpeed: 13.5,
  nitroBonus: 3,
  brakeFactor: 0.65,
  crashFrames: 110,
  totalDist: 17400,
  checkpoints: [0, 0.34, 0.68] as const,
} as const;
