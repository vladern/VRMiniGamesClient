import type { PocketAceSample, PocketAceSamples } from '../domain/ports/pocket-ace-audio.port';
import { SAMPLES } from './pocket-ace-samples.constants';

const FOLDER = '/pocket-ace/sounds';
const VOLUME = 0.5;

/** Plays the effects of the game from its .ogg files. A missing file just stays silent. */
export class PocketAceSamplePlayer implements PocketAceSamples {
  private ctx: AudioContext | null = null;
  private readonly buffers = new Map<PocketAceSample, AudioBuffer>();
  private readonly lastAt = new Map<PocketAceSample, number>();

  wake(): void {
    if (this.ctx || typeof AudioContext === 'undefined') {
      void this.ctx?.resume();
      return;
    }
    this.ctx = new AudioContext();
    for (const sample of Object.keys(SAMPLES) as PocketAceSample[]) void this.load(this.ctx, sample);
  }

  play(sample: PocketAceSample, pan = 0, volume = 1): boolean {
    const buffer = this.buffers.get(sample);
    if (!this.ctx || !buffer) return false;
    const now = this.ctx.currentTime;
    const { gapS, gain, detune } = SAMPLES[sample];
    // Many at the same time would only be noise.
    if (now - (this.lastAt.get(sample) ?? -1) < gapS) return true;
    this.lastAt.set(sample, now);
    const source = this.ctx.createBufferSource();
    const level = this.ctx.createGain();
    const side = this.ctx.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (Math.random() - 0.5) * detune;
    level.gain.value = VOLUME * gain * volume;
    side.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(level).connect(side).connect(this.ctx.destination);
    source.start();
    return true;
  }

  dispose(): void {
    const { ctx } = this;
    this.ctx = null;
    this.buffers.clear();
    void ctx?.close().catch(() => undefined);
  }

  private async load(ctx: AudioContext, sample: PocketAceSample): Promise<void> {
    try {
      const file = await fetch(`${FOLDER}/${sample}.ogg`);
      if (file.ok) this.buffers.set(sample, await ctx.decodeAudioData(await file.arrayBuffer()));
    } catch {
      // Without the file the shared synth sounds instead.
    }
  }
}
