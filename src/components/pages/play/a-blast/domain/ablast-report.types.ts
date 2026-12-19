import type { AblastState } from './ablast.types';

export type AblastRank = 'S' | 'A' | 'B' | 'C';
export type Run = Pick<AblastState, 'hitsTaken' | 'shotsFired' | 'shotsHit' | 'time' | 'enemiesKilled' | 'score'>;
