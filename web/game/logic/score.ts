export interface ScoreState {
  score: number;
  combo: number;
  comboTimer: number;
  best: number;
}

export const COMBO_WINDOW = 120;

export function createScore(): ScoreState {
  return { score: 0, combo: 0, comboTimer: 0, best: 0 };
}

export function multiplier(s: ScoreState): number {
  return Math.min(4, 1 + Math.floor(s.combo / 5) * 0.5);
}

/** Award points for a hit; returns the points actually added. */
export function addHit(s: ScoreState, base: number): number {
  s.combo++;
  s.comboTimer = COMBO_WINDOW;
  const pts = Math.round(base * multiplier(s));
  s.score += pts;
  if (s.score > s.best) s.best = s.score;
  return pts;
}

export function addFlat(s: ScoreState, pts: number) {
  s.score += pts;
  if (s.score > s.best) s.best = s.score;
}

export function tickScore(s: ScoreState) {
  if (s.comboTimer > 0) {
    s.comboTimer--;
    if (s.comboTimer === 0) s.combo = 0;
  }
}

export function breakCombo(s: ScoreState) {
  s.combo = 0;
  s.comboTimer = 0;
}
