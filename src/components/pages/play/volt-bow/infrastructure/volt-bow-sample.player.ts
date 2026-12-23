import type { Ears, VoltBowSample, VoltBowSamples } from '../domain/ports/volt-bow-audio.port';
import type { Vec3 } from '../domain/volt-bow.types';
import { SAMPLES } from './volt-bow-samples.constants';

const FOLDER = '/volt-bow/sounds';
const VOLUME = 0.7;
/** Up to this far, a sound keeps all its volume. */
const NEAR_M = 7;
/** More at the same time would only be noise, and work for the headset. */
const MAX_AT_ONCE = 20;

/** Plays the .ogg files of the game, each from its place in the yard. A missing file just stays silent. */
export class VoltBowSamplePlayer implements VoltBowSamples {
  /** The music shares it: if the steps sound, the music does too. */
  context: AudioContext | null = null;
  private readonly takes = new Map<VoltBowSample, AudioBuffer[]>();
  private readonly lastAt = new Map<VoltBowSample, number>();
  private sounding = 0;

  wake(): void {
    if (this.context || typeof AudioContext === 'undefined') {
      if (this.context?.state === 'suspended') void this.context.resume().catch(() => undefined);
      return;
    }
    this.context = new AudioContext();
    for (const sample of Object.keys(SAMPLES) as VoltBowSample[]) void this.load(this.context, sample);
  }

  listen({ at, ahead }: Ears): void {
    const { context } = this;
    if (!context) return;
    const { listener } = context;
    if (!listener.positionX) {
      // Firefox only has the old way.
      listener.setPosition(at.x, at.y, at.z);
      listener.setOrientation(ahead.x, ahead.y, ahead.z, 0, 1, 0);
      return;
    }
    listener.positionX.value = at.x;
    listener.positionY.value = at.y;
    listener.positionZ.value = at.z;
    listener.forwardX.value = ahead.x;
    listener.forwardY.value = ahead.y;
    listener.forwardZ.value = ahead.z;
  }

  play(sample: VoltBowSample, at?: Vec3): boolean {
    const { context } = this;
    const takes = this.takes.get(sample);
    if (context?.state !== 'running' || !takes?.length) return false;
    const now = context.currentTime;
    const { gapS, gain, detune, isExact } = SAMPLES[sample];
    if (now - (this.lastAt.get(sample) ?? -9) < gapS || this.sounding >= MAX_AT_ONCE) return true;
    this.lastAt.set(sample, now);
    const source = context.createBufferSource();
    const level = context.createGain();
    source.buffer = takes[Math.floor(Math.random() * takes.length)];
    source.playbackRate.value = 1 + (Math.random() - 0.5) * detune;
    level.gain.value = VOLUME * gain;
    const nodes: AudioNode[] = [source, level];
    if (at) {
      nodes.push(
        new PannerNode(context, {
          panningModel: isExact ? 'HRTF' : 'equalpower',
          refDistance: NEAR_M,
          positionX: at.x,
          positionY: at.y,
          positionZ: at.z,
        })
      );
    }
    [...nodes, context.destination].reduce((from, to) => from.connect(to));
    this.sounding += 1;
    source.onended = () => {
      this.sounding -= 1;
      for (const node of nodes) node.disconnect();
    };
    source.start();
    return true;
  }

  dispose(): void {
    const { context } = this;
    this.context = null;
    this.takes.clear();
    void context?.close().catch(() => undefined);
  }

  private async load(context: AudioContext, sample: VoltBowSample): Promise<void> {
    const { takes } = SAMPLES[sample];
    const names = takes === 1 ? [sample] : Array.from({ length: takes }, (_, i) => `${sample}-${i}`);
    const buffers = await Promise.all(names.map((name) => this.take(context, name)));
    if (this.context !== context) return;
    this.takes.set(
      sample,
      buffers.filter((buffer) => buffer !== null)
    );
  }

  private async take(context: AudioContext, name: string): Promise<AudioBuffer | null> {
    try {
      const file = await fetch(`${FOLDER}/${name}.ogg`);
      return file.ok ? await context.decodeAudioData(await file.arrayBuffer()) : null;
    } catch {
      return null;
    }
  }
}
