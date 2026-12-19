import type { Note } from './note.types';
import { clampStereoPan } from './stereo-pan';

const SILENCE = 0.0001;

/** Plays one note: an oscillator with a soft start and end, filtered and placed left or right. */
export function scheduleNote(context: AudioContext, note: Note): void {
  try {
    const start = context.currentTime + (note.delay ?? 0);
    const end = start + note.duration;

    const oscillator = context.createOscillator();
    oscillator.type = note.type;
    oscillator.frequency.setValueAtTime(note.startFreq, start);
    if (note.endFreq !== note.startFreq) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, note.endFreq), end);
    }

    const volume = context.createGain();
    volume.gain.setValueAtTime(SILENCE, start);
    volume.gain.linearRampToValueAtTime(note.gain, start + 0.01);
    volume.gain.exponentialRampToValueAtTime(SILENCE, end);

    const chain: AudioNode[] = [oscillator];
    if (note.filterCutoff && typeof context.createBiquadFilter === 'function') {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(note.filterCutoff, start);
      chain.push(filter);
    }
    chain.push(volume);
    if (typeof context.createStereoPanner === 'function') {
      const panner = context.createStereoPanner();
      panner.pan.setValueAtTime(clampStereoPan(note.pan), start);
      chain.push(panner);
    }
    chain.push(context.destination);
    for (let i = 1; i < chain.length; i++) chain[i - 1].connect(chain[i]);

    oscillator.start(start);
    oscillator.stop(end + 0.01);
  } catch {
    // Some browsers restrict Web Audio; the game goes on without the sound.
  }
}
