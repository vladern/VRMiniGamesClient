import { scheduleNote } from './schedule-note';

const SILENCE = 0.0001;
/** Frequency, sharpness and volume of each layer of the roar. */
const ROAR_LAYERS = [
  { freq: 520, q: 0.9, level: 0.16 },
  { freq: 1500, q: 1.4, level: 0.09 },
];

/**
 * Synthesized stadium cheer: a swell of filtered noise (the roar), a few rising "woo" voices and
 * scattered claps. `intensity` from 0 to 1 makes it louder and longer.
 */
export function playCheer(context: AudioContext, noise: AudioBuffer, intensity: number): void {
  const strength = Math.max(0.2, Math.min(1, intensity));
  const start = context.currentTime + 0.02;
  const duration = 1.4 + 1.1 * strength;
  try {
    for (const layer of ROAR_LAYERS) playRoar(context, noise, layer, strength, start, duration);
    for (let i = 0; i < Math.round(4 + 5 * strength); i++) playVoice(context, strength);
    for (let i = 0; i < Math.round(10 + 22 * strength); i++) {
      playClap(context, noise, strength, start + 0.1 + Math.random() * duration * 0.75);
    }
  } catch {
    // Some browsers restrict Web Audio; the game goes on without the sound.
  }
}

function playRoar(
  context: AudioContext,
  noise: AudioBuffer,
  { freq, q, level }: (typeof ROAR_LAYERS)[number],
  strength: number,
  start: number,
  duration: number
): void {
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const band = context.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(freq * 0.85, start);
  band.frequency.linearRampToValueAtTime(freq * 1.15, start + duration * 0.35);
  band.frequency.linearRampToValueAtTime(freq, start + duration);
  band.Q.value = q;
  const volume = context.createGain();
  volume.gain.setValueAtTime(SILENCE, start);
  volume.gain.linearRampToValueAtTime(level * strength, start + 0.25);
  volume.gain.setValueAtTime(level * strength, start + duration * 0.45);
  volume.gain.exponentialRampToValueAtTime(SILENCE, start + duration);
  source.connect(band);
  band.connect(volume);
  volume.connect(context.destination);
  source.start(start, Math.random() * 1.5);
  source.stop(start + duration + 0.05);
}

function playVoice(context: AudioContext, strength: number): void {
  const freq = 260 + Math.random() * 320;
  scheduleNote(context, {
    startFreq: freq,
    endFreq: freq * (1.3 + Math.random() * 0.35),
    duration: 0.6 + Math.random() * 0.7 * strength,
    delay: 0.02 + Math.random() * 0.35,
    type: 'sawtooth',
    gain: 0.012 + 0.012 * strength,
    pan: Math.random() * 1.6 - 0.8,
    filterCutoff: 1100 + Math.random() * 700,
  });
}

function playClap(context: AudioContext, noise: AudioBuffer, strength: number, at: number): void {
  const source = context.createBufferSource();
  source.buffer = noise;
  const band = context.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1800 + Math.random() * 1400;
  band.Q.value = 1.2;
  const volume = context.createGain();
  volume.gain.setValueAtTime((0.05 + Math.random() * 0.05) * strength, at);
  volume.gain.exponentialRampToValueAtTime(SILENCE, at + 0.05);
  source.connect(band);
  band.connect(volume);
  if (typeof context.createStereoPanner === 'function') {
    const panner = context.createStereoPanner();
    panner.pan.value = Math.random() * 1.8 - 0.9;
    volume.connect(panner);
    panner.connect(context.destination);
  } else {
    volume.connect(context.destination);
  }
  source.start(at, Math.random() * 1.5);
  source.stop(at + 0.06);
}
