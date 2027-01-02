import type { AblastEvent } from '../../domain/ablast.types';

/** Vibration of both controllers for the big moments: strength from 0 to 1 and milliseconds. */
export const EVENT_HAPTICS: Partial<Record<AblastEvent['type'], { intensity: number; durationMs: number }>> = {
  'boss-intro': { intensity: 0.8, durationMs: 400 },
  'boss-open': { intensity: 0.6, durationMs: 120 },
  deflect: { intensity: 0.7, durationMs: 60 },
  'deflector-break': { intensity: 1, durationMs: 220 },
  'boss-kill': { intensity: 1, durationMs: 300 },
  victory: { intensity: 1, durationMs: 600 },
  pickup: { intensity: 0.5, durationMs: 80 },
};
