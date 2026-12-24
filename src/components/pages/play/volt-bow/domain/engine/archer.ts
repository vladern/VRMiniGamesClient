import { MAX_MULTIPLIER, STREAK_STEP } from '../volt-bow.constants';
import type { Archer } from '../volt-bow.types';

export const newArcher = (): Archer => ({ streak: 0, multiplier: 1, volleys: 0, bowlS: 0, shots: 0, hits: 0 });

export function setStreak(archer: Archer, streak: number): void {
  archer.streak = streak;
  archer.multiplier = Math.min(MAX_MULTIPLIER, 1 + Math.floor(streak / STREAK_STEP));
}
