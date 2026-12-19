import type { PocketAceEventType } from '../../domain/pocket-ace.types';

/** Pulse of the hand that holds the ship, for the events it should feel. */
export const EVENT_HAPTICS: Partial<Record<PocketAceEventType, { intensity: number; durationMs: number }>> = {
  'ship-hit': { intensity: 1, durationMs: 160 },
  graze: { intensity: 0.15, durationMs: 20 },
  pickup: { intensity: 0.3, durationMs: 40 },
  overdrive: { intensity: 0.7, durationMs: 400 },
  bomb: { intensity: 0.9, durationMs: 250 },
  'boss-down': { intensity: 0.8, durationMs: 500 },
};
