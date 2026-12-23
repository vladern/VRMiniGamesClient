import type { VoltBowSound, VoltBowSoundPlace, VoltBowSounds } from '../domain/ports/volt-bow-sounds.port';
import { VOICES } from './volt-bow-voices.constants';
import type { AudioDesk, Voice } from './volt-bow-voices.types';

const SILENCE = 0.0001;

/** Plays the sounds of the game with oscillators and noise. */
export class VoltBowSynth implements VoltBowSounds {
  constructor(private readonly desk: AudioDesk) {}

  play(sound: VoltBowSound, { pan = 0, volume = 1, pitch = 1 }: VoltBowSoundPlace = {}): void {
    const context = this.desk.wake();
    if (!context || volume <= 0) return;
    const out = context.createGain();
    out.gain.value = Math.min(1, volume);
    const side = context.createStereoPanner();
    side.pan.value = Math.max(-1, Math.min(1, pan));
    out.connect(side).connect(context.destination);
    for (const voice of VOICES[sound]) this.sing(context, out, voice, pitch);
  }

  private sing(context: AudioContext, out: AudioNode, voice: Voice, pitch: number): void {
    const { wave, lengthS, gain, delayS = 0, attackS = 0.008, filter = 'bandpass' } = voice;
    const start = context.currentTime + delayS;
    const end = start + lengthS;
    const volume = context.createGain();
    volume.gain.setValueAtTime(SILENCE, start);
    volume.gain.linearRampToValueAtTime(gain, start + attackS);
    volume.gain.exponentialRampToValueAtTime(SILENCE, end);
    volume.connect(out);
    const glide = (frequency: AudioParam): void => {
      frequency.setValueAtTime(voice.from * pitch, start);
      frequency.exponentialRampToValueAtTime(voice.to * pitch, end);
    };
    if (wave === 'noise') {
      const source = context.createBufferSource();
      const sieve = context.createBiquadFilter();
      source.buffer = this.desk.noise(context);
      sieve.type = filter;
      glide(sieve.frequency);
      source.connect(sieve).connect(volume);
      source.start(start, Math.random(), lengthS + 0.02);
      return;
    }
    const tone = context.createOscillator();
    tone.type = wave;
    glide(tone.frequency);
    tone.connect(volume);
    tone.start(start);
    tone.stop(end + 0.02);
  }
}
