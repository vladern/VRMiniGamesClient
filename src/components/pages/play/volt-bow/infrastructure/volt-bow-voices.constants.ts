import type { VoltBowSound } from '../domain/ports/volt-bow-sounds.port';
import type { Voice } from './volt-bow-voices.types';

/** A struck metal plate: tones that are not in tune with each other, the high ones shorter. */
const struck = (base: number, lengthS: number, gain: number): Voice[] =>
  [1, 1.52, 2.03, 2.74, 3.76, 5.1].map((k, i) => ({
    wave: 'sine', from: base * k * 1.01, to: base * k, lengthS: lengthS / (1 + i * 0.45), gain: gain / (1 + i * 0.55), attackS: 0.003,
  }));

const melody = (notes: readonly number[], everyS: number, lengthS: number, gain: number, wave: OscillatorType = 'triangle'): Voice[] =>
  notes.map((note, i) => ({ wave, from: note, to: note, lengthS, gain, delayS: i * everyS }));

/** Every sound of the game, made from nothing: no recordings. */
export const VOICES: Record<VoltBowSound, readonly Voice[]> = {
  fetch: [
    { wave: 'noise', from: 1800, to: 4200, lengthS: 0.09, gain: 0.05, filter: 'bandpass' },
    { wave: 'triangle', from: 640, to: 520, lengthS: 0.03, gain: 0.03, delayS: 0.07 },
  ],
  nock: [
    { wave: 'triangle', from: 980, to: 560, lengthS: 0.035, gain: 0.12, attackS: 0.001 },
    { wave: 'noise', from: 2600, to: 1500, lengthS: 0.025, gain: 0.14, filter: 'bandpass', attackS: 0.001 },
  ],
  slide: [{ wave: 'noise', from: 700, to: 1500, lengthS: 0.2, gain: 0.07, filter: 'bandpass', attackS: 0.04 }],
  creak: [
    { wave: 'noise', from: 1150, to: 800, lengthS: 0.022, gain: 0.07, filter: 'bandpass', attackS: 0.001 },
    { wave: 'triangle', from: 260, to: 210, lengthS: 0.02, gain: 0.03, attackS: 0.001 },
  ],
  loose: [
    { wave: 'triangle', from: 190, to: 82, lengthS: 0.22, gain: 0.26, attackS: 0.002 },
    { wave: 'sawtooth', from: 380, to: 160, lengthS: 0.09, gain: 0.08, attackS: 0.002 },
    { wave: 'noise', from: 3200, to: 700, lengthS: 0.26, gain: 0.2, filter: 'bandpass' },
  ],
  clank: [...struck(420, 0.22, 0.12), { wave: 'noise', from: 2600, to: 900, lengthS: 0.07, gain: 0.2, filter: 'bandpass' }],
  shield: [...struck(240, 0.5, 0.16), { wave: 'noise', from: 1500, to: 600, lengthS: 0.06, gain: 0.2, filter: 'bandpass' }],
  crack: [
    { wave: 'noise', from: 5200, to: 7600, lengthS: 0.3, gain: 0.24, filter: 'highpass' },
    { wave: 'sine', from: 2093, to: 2093, lengthS: 0.2, gain: 0.09 },
    { wave: 'sine', from: 3136, to: 3136, lengthS: 0.3, gain: 0.08, delayS: 0.05 },
  ],
  wreck: [
    { wave: 'noise', from: 1400, to: 160, lengthS: 0.4, gain: 0.34, filter: 'lowpass' },
    { wave: 'square', from: 320, to: 45, lengthS: 0.3, gain: 0.07 },
    ...struck(180, 0.3, 0.07),
  ],
  gong: [...struck(98, 3.4, 0.3), ...struck(147, 2.4, 0.12), { wave: 'noise', from: 700, to: 200, lengthS: 0.12, gain: 0.2, filter: 'lowpass' }],
  blast: [
    { wave: 'noise', from: 1900, to: 70, lengthS: 0.95, gain: 0.6, filter: 'lowpass', attackS: 0.004 },
    { wave: 'sine', from: 120, to: 32, lengthS: 0.6, gain: 0.5, attackS: 0.004 },
  ],
  whine: [{ wave: 'sawtooth', from: 90, to: 640, lengthS: 1.4, gain: 0.07, attackS: 0.3 }],
  cannon: [
    { wave: 'noise', from: 2600, to: 60, lengthS: 0.8, gain: 0.6, filter: 'lowpass', attackS: 0.002 },
    { wave: 'sine', from: 160, to: 34, lengthS: 0.6, gain: 0.5, attackS: 0.002 },
  ],
  freeze: [
    { wave: 'noise', from: 5200, to: 900, lengthS: 0.9, gain: 0.3, filter: 'bandpass', attackS: 0.004 },
    { wave: 'triangle', from: 1900, to: 420, lengthS: 0.5, gain: 0.1, attackS: 0.004 },
  ],
  rocket: [
    { wave: 'noise', from: 900, to: 3600, lengthS: 0.75, gain: 0.10, filter: 'bandpass', attackS: 0.05 },
    { wave: 'sine', from: 620, to: 1500, lengthS: 0.7, gain: 0.03, attackS: 0.08 },
  ],
  firework: [
    { wave: 'sine', from: 110, to: 36, lengthS: 0.55, gain: 0.45, attackS: 0.003 },
    { wave: 'noise', from: 2400, to: 120, lengthS: 0.6, gain: 0.4, filter: 'lowpass', attackS: 0.003 },
    // The stars crackle as they fall
    ...Array.from({ length: 14 }, (_, i): Voice => ({ wave: 'noise', from: 5200 + ((i * 1370) % 2600), to: 3000, lengthS: 0.03, gain: 0.10 - i * 0.005, filter: 'highpass', attackS: 0.001, delayS: 0.4 + i * 0.075 + ((i * 37) % 11) / 260 })),
  ],
  bridge: [
    ...struck(190, 0.34, 0.26),
    { wave: 'noise', from: 420, to: 160, lengthS: 0.55, gain: 0.22, filter: 'bandpass', delayS: 0.05 },
    ...struck(120, 0.4, 0.3).map((voice) => ({ ...voice, delayS: 0.32 })),
  ],
  slam: [
    { wave: 'sine', from: 95, to: 34, lengthS: 0.6, gain: 0.7, attackS: 0.002 },
    { wave: 'noise', from: 900, to: 90, lengthS: 0.5, gain: 0.5, filter: 'lowpass', attackS: 0.002 },
  ],
  gate: [
    { wave: 'sawtooth', from: 92, to: 58, lengthS: 0.32, gain: 0.2 },
    { wave: 'noise', from: 2600, to: 1300, lengthS: 0.2, gain: 0.12, filter: 'bandpass' },
  ],
  charge: [
    { wave: 'sawtooth', from: 160, to: 760, lengthS: 0.38, gain: 0.08 },
    { wave: 'noise', from: 500, to: 3800, lengthS: 0.45, gain: 0.18, filter: 'bandpass' },
  ],
  lantern: melody([783.99, 987.77, 1174.66, 1567.98], 0.06, 0.24, 0.1),
  horn: [
    { wave: 'sawtooth', from: 108, to: 110, lengthS: 1.1, gain: 0.13, attackS: 0.12 },
    { wave: 'sawtooth', from: 163, to: 165, lengthS: 1.1, gain: 0.1, attackS: 0.12 },
  ],
  clear: melody([523.25, 659.25, 783.99, 1046.5], 0.1, 0.32, 0.1),
  thud: [
    { wave: 'noise', from: 1500, to: 180, lengthS: 0.07, gain: 0.26, filter: 'lowpass', attackS: 0.001 },
    // The shaft goes on shaking for a moment
    { wave: 'triangle', from: 172, to: 158, lengthS: 0.22, gain: 0.1, attackS: 0.002 },
  ],
  ricochet: [...struck(760, 0.16, 0.08), { wave: 'triangle', from: 420, to: 330, lengthS: 0.05, gain: 0.07, delayS: 0.13 }, { wave: 'triangle', from: 390, to: 320, lengthS: 0.04, gain: 0.04, delayS: 0.24 }],
  // The doors give way, the stones roll down and the fire catches
  fall: [
    { wave: 'sine', from: 78, to: 24, lengthS: 1.8, gain: 0.8, attackS: 0.004 },
    { wave: 'noise', from: 1300, to: 60, lengthS: 2.6, gain: 0.55, filter: 'lowpass', attackS: 0.006 },
    ...struck(92, 1.2, 0.2).map((voice) => ({ ...voice, delayS: 0.35 })),
    ...Array.from({ length: 9 }, (_, i): Voice => ({ wave: 'noise', from: 620 - i * 30, to: 90, lengthS: 0.24, gain: 0.34 - i * 0.025, filter: 'lowpass', attackS: 0.002, delayS: 0.5 + i * 0.17 + ((i * 53) % 9) / 90 })),
    { wave: 'noise', from: 320, to: 520, lengthS: 9, gain: 0.16, filter: 'lowpass', attackS: 2.2, delayS: 0.6 },
    ...Array.from({ length: 46 }, (_, i): Voice => ({ wave: 'noise', from: 1800 + ((i * 1370) % 3600), to: 1200, lengthS: 0.025, gain: 0.05 + ((i * 29) % 10) / 90, filter: 'bandpass', attackS: 0.001, delayS: 1.2 + i * 0.17 + ((i * 37) % 13) / 60 })),
  ],
  lost: melody([440, 369.99, 311.13, 220, 146.83], 0.2, 0.5, 0.12, 'sawtooth'),
  won: melody([523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5], 0.13, 0.42, 0.12),
};
