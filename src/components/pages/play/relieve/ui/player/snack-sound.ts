import type { SnackEvent } from '../../domain/snacks/snacks.types';

const NOISE_SECONDS = 1;

/** The sounds of eating and drinking, made on the spot. Quiet: the film goes first. */
export class SnackSound {
  private readonly noise: AudioBuffer;

  constructor(
    private readonly context: AudioContext,
    private readonly output: AudioNode,
  ) {
    this.noise = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  play(kind: SnackEvent['kind']): void {
    const now = this.context.currentTime;
    const around = (value: number, by = 0.2): number => value * (1 + (Math.random() * 2 - 1) * by);
    switch (kind) {
      case 'crunch':
        // Three bites, each one with several small cracks.
        for (let bite = 0; bite < 3; bite++) {
          const start = now + bite * around(0.19, 0.12);
          for (let crack = 0; crack < 6; crack++) this.burst(start + Math.random() * 0.075, around(0.018, 0.5), around(2600, 0.5), 1.4, around(0.13, 0.4) / (1 + bite * 0.5));
          this.burst(start, 0.07, 520, 0.8, 0.06);
        }
        return;
      case 'take':
        for (let i = 0; i < 4; i++) this.burst(now + i * 0.03 + Math.random() * 0.02, 0.02, around(3400, 0.3), 1, 0.035);
        return;
      case 'sip':
        this.burst(now, 0.6, around(1150), 5, 0.1, 0.12);
        this.burst(now + 0.05, 0.5, around(2300), 7, 0.035, 0.12);
        this.gulp(now + 0.68);
        return;
      case 'slurp':
        for (let i = 0; i < 14; i++) this.burst(now + i * 0.05 + Math.random() * 0.02, around(0.035, 0.4), around(850, 0.5), 6, around(0.2, 0.5));
        return;
      case 'grab':
        this.burst(now, 0.05, around(1800), 0.7, 0.04);
        return;
      case 'put':
        this.burst(now + 0.25, 0.06, 240, 1, 0.12);
        return;
      case 'fill':
        for (let i = 0; i < 16; i++) this.burst(now + i * 0.035 + Math.random() * 0.02, 0.018, around(3000, 0.4), 1.2, 0.025);
    }
  }

  /** A bit of noise around one pitch. `rise` is how long it takes to get loud. */
  private burst(at: number, seconds: number, pitch: number, narrow: number, loudness: number, rise = 0.002): void {
    const { context } = this;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: pitch, Q: narrow });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loudness, at + rise);
    gain.gain.exponentialRampToValueAtTime(0.0005, at + Math.max(rise + 0.005, seconds));
    source.connect(filter).connect(gain).connect(this.output);
    source.start(at, Math.random() * NOISE_SECONDS);
    source.stop(at + seconds + 0.05);
  }

  private gulp(at: number): void {
    const { context } = this;
    const tone = new OscillatorNode(context, { frequency: 210 });
    const gain = new GainNode(context, { gain: 0 });
    tone.frequency.setValueAtTime(230, at);
    tone.frequency.exponentialRampToValueAtTime(95, at + 0.09);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.09, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0005, at + 0.13);
    tone.connect(gain).connect(this.output);
    tone.start(at);
    tone.stop(at + 0.15);
  }
}
