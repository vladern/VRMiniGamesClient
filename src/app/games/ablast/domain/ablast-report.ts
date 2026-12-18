import type { AblastState } from './ablast.engine';

export type AblastRank = 'S' | 'A' | 'B' | 'C';
type Run = Pick<AblastState, 'hitsTaken' | 'shotsFired' | 'shotsHit' | 'time' | 'enemiesKilled' | 'score'>;

export function accuracy(s: Pick<AblastState, 'shotsFired' | 'shotsHit'>): number {
  return s.shotsFired === 0 ? 100 : Math.min(100, Math.round((s.shotsHit / s.shotsFired) * 100));
}

/** Not getting hit matters most; good aim can lift the rank by one step. */
export function runRank(s: Run): AblastRank {
  const aim = accuracy(s) >= 60 ? 1 : 0;
  const steps = (s.hitsTaken <= 4 ? 3 : s.hitsTaken <= 12 ? 2 : s.hitsTaken <= 22 ? 1 : 0) + aim;
  return (['C', 'B', 'A', 'S', 'S'] as const)[steps];
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Rows of the end screen. */
export function runReport(s: Run): [string, string][] {
  return [
    ['SCORE', String(s.score)],
    ['TIME', formatTime(s.time)],
    ['KILLS', String(s.enemiesKilled)],
    ['ACCURACY', `${accuracy(s)}%`],
    ['HITS TAKEN', String(s.hitsTaken)],
  ];
}
