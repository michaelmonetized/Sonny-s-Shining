/** Tuning constants. All times are in 60 Hz frames; distances in world px. */
export const HP_PER_SEGMENT = 6;
export const HP_SEGMENTS = 3;
export const DMG_MINOR = 2;
export const DMG_MAJOR = 6;
export const HEAL_HOTDOG = 3;
export const HEAL_PIE = 6;
export const START_LIVES = 3;
export const HURT_IFRAMES = 60;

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

export const RETURN_MULT = { good: 2, perfect: 3 } as const;
