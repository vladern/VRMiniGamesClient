import { ARP_ORDER, BASS_STEPS, LAYER_RANGE, SONG, STEPS_PER_BAR, STEPS_PER_BEAT } from './blocks-song.constants';
import type { Hit, SongBar, SongLayer, Tone } from './blocks-song.types';

const LAYERS = Object.keys(LAYER_RANGE) as SongLayer[];
const SILENCE = 0.0001;

/** Makes the song note by note with oscillators and noise, each layer on its own volume. */
export class BlocksSynth {
  /** Volume of everything. */
  readonly output: GainNode;
  private readonly layers: Record<SongLayer, GainNode>;
  private readonly echo: DelayNode;
  private readonly noise: AudioBuffer;

  constructor(private readonly ctx: BaseAudioContext) {
    this.output = ctx.createGain();
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -16;
    glue.ratio.value = 3;
    this.output.connect(glue).connect(ctx.destination);
    this.layers = { base: ctx.createGain(), drums: ctx.createGain(), arp: ctx.createGain(), lead: ctx.createGain() };
    for (const layer of LAYERS) {
      this.layers[layer].gain.value = layer === 'base' ? 1 : 0;
      this.layers[layer].connect(this.output);
    }
    this.echo = ctx.createDelay(1);
    const again = ctx.createGain();
    again.gain.value = 0.34;
    this.echo.connect(again).connect(this.echo);
    again.connect(this.output);
    this.layers.arp.connect(this.echo);
    this.layers.lead.connect(this.echo);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  /** From 0, only the base, to 1, every layer. It rises faster than it calms down. */
  setIntensity(intensity: number, at: number, isRising: boolean): void {
    for (const layer of LAYERS) {
      const [from, full] = LAYER_RANGE[layer];
      const volume = Math.max(0, Math.min(1, (intensity - from) / (full - from)));
      this.layers[layer].gain.setTargetAtTime(volume, at, isRising ? 0.4 : 1.2);
    }
  }

  /** `step` counts sixteenths from the start of the run and `stepS` is how long each lasts. */
  playStep(step: number, at: number, stepS: number, hasKick: boolean): void {
    const bar = SONG[Math.floor(step / STEPS_PER_BAR) % SONG.length];
    const inBar = step % STEPS_PER_BAR;
    if (inBar === 0) this.echo.delayTime.setTargetAtTime(Math.min(1, stepS * 3), at, 0.05);
    if (hasKick) this.kick(at);
    this.playBase(bar, inBar, at, stepS);
    this.playDrums(inBar, at);
    const arp = ARP_ORDER[inBar];
    const pitch = bar.chord[arp % 3] + 12 * Math.floor(arp / 3) + 12;
    this.tone('arp', { type: 'square', pitch, at, lengthS: stepS * 0.9, attackS: 0.004, gain: 0.05, cutoffHz: 2200 });
    for (const { step: start, pitch: high, steps } of bar.lead) {
      if (start !== inBar) continue;
      const lengthS = steps * stepS;
      this.tone('lead', {
        type: 'sawtooth',
        pitch: high,
        at,
        lengthS,
        attackS: 0.015,
        gain: 0.085,
        cutoffHz: 2600,
        detune: 14,
      });
    }
  }

  private playBase({ bass, chord }: SongBar, inBar: number, at: number, stepS: number): void {
    if (inBar === 0) {
      const lengthS = stepS * STEPS_PER_BAR;
      for (const pitch of chord) {
        this.tone('base', {
          type: 'sawtooth',
          pitch,
          at,
          lengthS,
          attackS: 0.3,
          gain: 0.038,
          cutoffHz: 1100,
          detune: 18,
        });
      }
    }
    if (!BASS_STEPS.includes(inBar)) return;
    this.tone('base', {
      type: 'sawtooth',
      pitch: bass,
      at,
      lengthS: stepS * 0.95,
      attackS: 0.006,
      gain: 0.2,
      cutoffHz: 620,
    });
  }

  private playDrums(inBar: number, at: number): void {
    const isOffBeat = inBar % STEPS_PER_BEAT === STEPS_PER_BEAT / 2;
    this.hit({ at, lengthS: isOffBeat ? 0.11 : 0.035, gain: isOffBeat ? 0.22 : 0.09, filter: 'highpass', hz: 8000 });
    if (inBar % 8 === 4) this.hit({ at, lengthS: 0.16, gain: 0.5, filter: 'bandpass', hz: 1700 });
  }

  private kick(at: number): void {
    const body = this.ctx.createOscillator();
    const volume = this.ctx.createGain();
    body.frequency.setValueAtTime(140, at);
    body.frequency.exponentialRampToValueAtTime(46, at + 0.09);
    volume.gain.setValueAtTime(0.5, at);
    volume.gain.exponentialRampToValueAtTime(SILENCE, at + 0.24);
    body.connect(volume).connect(this.layers.base);
    body.start(at);
    body.stop(at + 0.25);
  }

  private tone(layer: SongLayer, { type, pitch, at, lengthS, attackS, gain, cutoffHz, detune }: Tone): void {
    const filter = this.ctx.createBiquadFilter();
    const volume = this.ctx.createGain();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;
    volume.gain.setValueAtTime(SILENCE, at);
    volume.gain.linearRampToValueAtTime(gain, at + attackS);
    volume.gain.setTargetAtTime(SILENCE, at + lengthS * 0.75, lengthS * 0.12);
    filter.connect(volume).connect(this.layers[layer]);
    for (const cents of detune ? [-detune / 2, detune / 2] : [0]) {
      const voice = this.ctx.createOscillator();
      voice.type = type;
      voice.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
      voice.detune.value = cents;
      voice.connect(filter);
      voice.start(at);
      voice.stop(at + lengthS * 1.4);
    }
  }

  private hit({ at, lengthS, gain, filter: type, hz }: Hit): void {
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const volume = this.ctx.createGain();
    source.buffer = this.noise;
    filter.type = type;
    filter.frequency.value = hz;
    volume.gain.setValueAtTime(gain, at);
    volume.gain.exponentialRampToValueAtTime(SILENCE, at + lengthS);
    source.connect(filter).connect(volume).connect(this.layers.drums);
    source.start(at, (at * 7.3) % 0.7, lengthS);
  }
}
