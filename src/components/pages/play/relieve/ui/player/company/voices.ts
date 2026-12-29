import type { Company } from '../../../application/together/company';
import type { Pose, Voice } from '../../../domain/company/company.types';
import { restingHead } from '../../../domain/company/resting-head';
import type { HeardVoice, MeteredVoice } from './voices.types';

/** What counts as shouting, as the average of the samples. */
const LOUD = 0.12;
/** Metres at which a voice sounds as it is. Farther away it fades slowly: it is for talking, not to be real. */
const NEAR = 1.2;
const FADING = 0.35;

/** What the others say, coming from where they sit, and how loud everybody talks. */
export class Voices {
  private readonly context = new AudioContext();
  private readonly heard = new Map<number, HeardVoice>();
  /** The viewer, who sees their own mouth in the mirror. */
  private own: MeteredVoice | null = null;
  private readonly samples = new Float32Array(512);
  /** Browsers want a click before any sound. */
  private readonly onPress = (): void => void this.context.resume();

  constructor(private readonly company: Company) {
    window.addEventListener('pointerdown', this.onPress);
    this.onPress();
  }

  /** Called several times a second. */
  update(): void {
    const { company, heard } = this;
    for (const [id, { voice }] of heard) if (company.others.get(id)?.voice !== voice) this.forget(id);
    this.listenFrom(company.me.head ?? restingHead(company.me.seat));
    for (const [id, other] of company.others) {
      if (!other.voice) continue;
      const line = heard.get(id) ?? this.listenTo(id, other.voice);
      this.place(line.speaker, (other.here.head ?? restingHead(other.here.seat)).at);
      other.loudness = this.measure(line);
    }
    if ((this.own?.voice ?? null) !== company.voice) {
      this.own?.source.disconnect();
      this.own = company.voice && this.meter(company.voice, new MediaStream([company.voice as MediaStreamTrack]));
    }
    company.loudness = this.own ? this.measure(this.own) : 0;
  }

  dispose(): void {
    window.removeEventListener('pointerdown', this.onPress);
    for (const id of [...this.heard.keys()]) this.forget(id);
    void this.context.close();
  }

  private listenTo(id: number, voice: Voice): HeardVoice {
    const { context } = this;
    const stream = new MediaStream([voice as MediaStreamTrack]);
    // Chrome gives no sound from another person to the mixer unless something plays it too.
    const element = Object.assign(new Audio(), { srcObject: stream, muted: true });
    void element.play().catch(() => undefined);
    const metered = this.meter(voice, stream);
    const speaker = new PannerNode(context, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: NEAR, rolloffFactor: FADING });
    metered.source.connect(speaker).connect(context.destination);
    const line = { ...metered, element, speaker };
    this.heard.set(id, line);
    return line;
  }

  private meter(voice: Voice, stream: MediaStream): MeteredVoice {
    const source = this.context.createMediaStreamSource(stream);
    const meter = new AnalyserNode(this.context, { fftSize: this.samples.length });
    source.connect(meter);
    return { voice, source, meter };
  }

  private forget(id: number): void {
    const line = this.heard.get(id);
    if (!line) return;
    this.heard.delete(id);
    line.element.srcObject = null;
    line.source.disconnect();
    line.speaker.disconnect();
  }

  private measure({ meter }: MeteredVoice): number {
    meter.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const sample of this.samples) sum += sample * sample;
    return Math.min(1, Math.sqrt(sum / this.samples.length) / LOUD);
  }

  private place({ positionX, positionY, positionZ }: PannerNode, { x, y, z }: Pose['at']): void {
    const { currentTime } = this.context;
    for (const [knob, value] of [[positionX, x], [positionY, y], [positionZ, z]] as const) knob.setTargetAtTime(value, currentTime, 0.03);
  }

  private listenFrom({ at, turn: [x, y, z, w] }: Pose): void {
    const { listener, currentTime } = this.context;
    const forward = [-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))] as const;
    const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)] as const;
    // Firefox still has only the old way.
    if (!listener.positionX) {
      listener.setPosition(at.x, at.y, at.z);
      listener.setOrientation(...forward, ...up);
      return;
    }
    const knobs = [listener.positionX, listener.positionY, listener.positionZ, listener.forwardX, listener.forwardY, listener.forwardZ, listener.upX, listener.upY, listener.upZ];
    [at.x, at.y, at.z, ...forward, ...up].forEach((value, i) => knobs[i].setTargetAtTime(value, currentTime, 0.03));
  }
}
