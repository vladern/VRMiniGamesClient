import type { VoltBowTrack } from '../../domain/ports/volt-bow-audio.port';
import type { VoltBowState } from '../../domain/volt-bow.types';

/** The two songs take turns, this many waves each. The second one starts when the brutes come. */
const WAVES_A_SONG = 3;
const LOW_GATE = 35;

/** Song for this moment, and the one that comes after it. */
export function trackFor({ wave }: VoltBowState): { now: VoltBowTrack; next: VoltBowTrack } {
  return Math.floor((wave - 1) / WAVES_A_SONG) % 2 ? { now: 'siege', next: 'march' } : { now: 'march', next: 'siege' };
}

/** How hot the fight is, from 0 to 1: the horns and the voices of the music follow it. */
export function fightLevel({ status, raiders, gate }: VoltBowState): number {
  if (status === 'break') return 0.3;
  if (status !== 'wave') return 0;
  const isAtGate = raiders.some(({ isAttacking }) => isAttacking);
  return Math.min(1, 0.6 + raiders.length / 20 + (isAtGate ? 0.2 : 0) + (gate < LOW_GATE ? 0.2 : 0));
}
