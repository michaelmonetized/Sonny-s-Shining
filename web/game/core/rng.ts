/** Seeded PRNG (mulberry32). State is a plain number so it serializes with the game state. */
export function nextRandom(state: { rng: number }): number {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randRange(state: { rng: number }, a: number, b: number): number {
  return a + (b - a) * nextRandom(state);
}

export function randInt(state: { rng: number }, a: number, bInclusive: number): number {
  return a + Math.floor(nextRandom(state) * (bInclusive - a + 1));
}
