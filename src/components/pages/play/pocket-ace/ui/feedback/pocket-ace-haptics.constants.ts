import type { PocketAceEventType } from '../../domain/pocket-ace.types';
import type { HapticPulse } from './ship-haptics.types';

/** Pulse of the hand that holds the ship, for the events it should feel over the hum of the engines. */
export const EVENT_HAPTICS: Partial<Record<PocketAceEventType, HapticPulse>> = {
  'ship-hit': { intensity: 1, durationMs: 200 },
  graze: { intensity: 0.55, durationMs: 30 },
  pickup: { intensity: 0.65, durationMs: 60 },
  overdrive: { intensity: 0.8, durationMs: 400 },
  bomb: { intensity: 0.9, durationMs: 250 },
  'boss-down': { intensity: 0.9, durationMs: 500 },
};

/** The controller gets a new pulse this often. Each one lasts longer than the gap, so the hum never breaks. */
export const PULSE_EVERY_S = 0.03;
export const PULSE_MS = 60;

/** Hum of the engines with the ship still. */
export const IDLE_HUM = 0.1;
/** Extra hum at full speed. */
export const SPEED_HUM = 0.6;
export const FULL_SPEED = 0.8;
/** Extra push when the ship starts, stops or turns sharply. */
export const THRUST_HUM = 0.35;
export const FULL_THRUST = 14;
/** A knock is at least this much stronger than the engines, so it is felt in full flight too. */
export const KNOCK_OVER_HUM = 0.25;
/** How much the hum shakes, and its beats per second with the ship still and at full speed. */
export const FLUTTER = 0.35;
export const IDLE_BEATS = 7;
export const SPEED_BEATS = 5;
/** Seconds the measured speed takes to follow the hand: hides the tremor of the tracking. */
export const SPEED_SMOOTHING_S = 0.04;
