import type { Note } from './note.types';

/** The notes of each sound effect. */

/** Short rising double chirp; `urgency` from 0 to 1 raises pitch and volume. */
export function threatWarning(pan: number, urgency: number): Note[] {
  const level = Math.max(0, Math.min(1, urgency));
  const freq = 880 + 520 * level;
  return [0, 0.075].map((delay) => ({
    startFreq: freq,
    endFreq: freq * 1.35,
    duration: 0.05,
    delay,
    type: 'square',
    gain: 0.035 + 0.04 * level,
    pan,
    filterCutoff: 3200,
  }));
}

export function move(pan: number): Note[] {
  return [{ startFreq: 520, endFreq: 680, duration: 0.038, type: 'triangle', gain: 0.075, pan }];
}

export function rotate(pan: number): Note[] {
  return [{ startFreq: 420, endFreq: 860, duration: 0.068, type: 'sine', gain: 0.095, pan }];
}

export function softDrop(pan: number): Note[] {
  return [{ startFreq: 250, endFreq: 185, duration: 0.032, type: 'triangle', gain: 0.06, pan }];
}

export function hardDrop(pan: number): Note[] {
  return [{ startFreq: 260, endFreq: 54, duration: 0.145, type: 'sawtooth', gain: 0.13, pan, filterCutoff: 950 }];
}

export function lineClear(lines: number): Note[] {
  const chord = lines >= 4 ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
  return chord.map((freq, i) => ({
    startFreq: freq,
    endFreq: freq * 1.015,
    duration: 0.14,
    delay: i * 0.055,
    type: 'triangle',
    gain: 0.11,
    pan: (i - (chord.length - 1) / 2) * 0.35,
  }));
}

/** Goes up in pitch with the rally. */
export function paddleHit(rally: number, pan: number, isPlayer: boolean): Note[] {
  const freq = (isPlayer ? 330 : 262) * Math.min(1.85, 1 + Math.max(0, rally) * 0.035);
  return [{ startFreq: freq, endFreq: freq * 1.42, duration: 0.085, type: 'triangle', gain: 0.13, pan }];
}

export function wallBounce(pan: number): Note[] {
  return [{ startFreq: 215, endFreq: 150, duration: 0.06, type: 'sine', gain: 0.09, pan }];
}

export function score(playerScored: boolean): Note[] {
  const melody = playerScored ? [440, 554.37, 659.25] : [329.63, 261.63, 196.0];
  return melody.map((freq, i) => ({
    startFreq: freq,
    endFreq: freq,
    duration: 0.13,
    delay: i * 0.075,
    type: playerScored ? 'triangle' : 'sawtooth',
    gain: 0.105,
    pan: (i - 1) * 0.25,
    filterCutoff: playerScored ? 2400 : 900,
  }));
}

export function gameOver(): Note[] {
  return [440, 369.99, 311.13, 220].map((freq, i) => ({
    startFreq: freq,
    endFreq: freq * 0.94,
    duration: 0.17,
    delay: i * 0.095,
    type: 'sawtooth',
    gain: 0.1,
    pan: 0,
    filterCutoff: 850,
  }));
}

export function socialPing(isEmote: boolean): Note[] {
  return (isEmote ? [659.25, 880.0] : [587.33, 783.99]).map((freq, i) => ({
    startFreq: freq,
    endFreq: freq,
    duration: 0.085,
    delay: i * 0.055,
    type: 'sine',
    gain: 0.065,
    pan: 0,
    filterCutoff: 2400,
  }));
}
