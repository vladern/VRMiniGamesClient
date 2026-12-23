import type { VoltBowSample } from '../domain/ports/volt-bow-audio.port';
import type { SampleSpec } from './volt-bow-samples.types';

/** All of them are made by scripts/generate_volt_bow_audio.py. */
export const SAMPLES: Record<VoltBowSample, SampleSpec> = {
  paw: { takes: 4, gain: 0.5, gapS: 0.03, detune: 0.16 },
  boot: { takes: 4, gain: 0.7, gapS: 0.05, detune: 0.12 },
  stomp: { takes: 4, gain: 1.1, gapS: 0.05, detune: 0.1 },
  howl: { takes: 3, gain: 1, gapS: 0.5, detune: 0.12, isExact: true },
  order: { takes: 3, gain: 1, gapS: 0.5, detune: 0.1, isExact: true },
  roar: { takes: 3, gain: 1.5, gapS: 0.5, detune: 0.08, isExact: true },
  gate: { takes: 1, gain: 1, gapS: 0.06, detune: 0.14 },
  whine: { takes: 1, gain: 0.9, gapS: 0.3, detune: 0.06, isExact: true },
  cannon: { takes: 1, gain: 1.4, gapS: 0.1, detune: 0.08 },
  freeze: { takes: 1, gain: 1.1, gapS: 0.1, detune: 0.08 },
  horn: { takes: 1, gain: 0.8, gapS: 1, detune: 0 },
  clear: { takes: 1, gain: 0.7, gapS: 1, detune: 0 },
  lost: { takes: 1, gain: 0.8, gapS: 1, detune: 0 },
  won: { takes: 1, gain: 0.8, gapS: 1, detune: 0 },
};
