import type { PocketAceSample } from '../domain/ports/pocket-ace-audio.port';

/** How each effect plays: shortest time between two, volume, and how much its pitch changes each time. */
export const SAMPLES: Record<PocketAceSample, { gapS: number; gain: number; detune: number }> = {
  shot: { gapS: 0.09, gain: 0.16, detune: 0.06 },
  graze: { gapS: 0.05, gain: 0.45, detune: 0.2 },
  arrival: { gapS: 0.12, gain: 0.35, detune: 0.1 },
  'enemy-hit': { gapS: 0.06, gain: 0.25, detune: 0.2 },
  'shield-hit': { gapS: 0.08, gain: 0.35, detune: 0.15 },
  'enemy-down': { gapS: 0.05, gain: 0.8, detune: 0.2 },
  mine: { gapS: 0.08, gain: 0.5, detune: 0.2 },
  laser: { gapS: 0.2, gain: 0.7, detune: 0.05 },
  pickup: { gapS: 0.05, gain: 0.7, detune: 0 },
  overdrive: { gapS: 0.3, gain: 1, detune: 0 },
  bomb: { gapS: 0.3, gain: 1, detune: 0 },
  'ship-hit': { gapS: 0.2, gain: 1, detune: 0 },
  'wave-start': { gapS: 0.5, gain: 0.6, detune: 0 },
  'wave-clear': { gapS: 0.5, gain: 0.6, detune: 0 },
  'boss-down': { gapS: 0.5, gain: 1, detune: 0 },
  gameover: { gapS: 0.5, gain: 0.9, detune: 0 },
};
