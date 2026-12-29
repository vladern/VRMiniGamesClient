import type { ScreenShape } from '../../../domain/room/screen-shape.types';
import type { HallListener } from './hall-sound.types';
import { hallEcho } from './hall-echo';

/** The speakers on the walls repeat a little of the film, as in a real cinema, after what sound takes to cross the hall. */
const SIDES = [{ x: -6.4, z: 6.5 }, { x: 6.4, z: 6.5 }, { x: -6.4, z: 11.5 }, { x: 6.4, z: 11.5 }];
const SIDE = { gain: 0.16, delay: 0.018, height: 5 };
const ECHO_GAIN = 0.22;

/** Makes the sound come from the screen and from the walls of the hall, and stay there when the head turns. */
export class HallSound {
  readonly input: GainNode;
  readonly output: GainNode;
  private readonly fronts: PannerNode[];

  constructor(private readonly context: AudioContext) {
    this.input = context.createGain();
    this.output = context.createGain();
    // A stereo track, or a mono one in both speakers.
    this.input.channelCount = 2;
    this.input.channelCountMode = 'explicit';
    const channels = context.createChannelSplitter(2);
    this.input.connect(channels);
    this.fronts = [0, 1].map((channel) => {
      const speaker = this.speaker();
      channels.connect(speaker, channel);
      return speaker;
    });
    const late = context.createDelay(0.1);
    late.delayTime.value = SIDE.delay;
    const soft = context.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 5200;
    const quiet = context.createGain();
    quiet.gain.value = SIDE.gain;
    this.input.connect(late).connect(soft).connect(quiet);
    const lateChannels = context.createChannelSplitter(2);
    quiet.connect(lateChannels);
    SIDES.forEach(({ x, z }, index) => {
      const speaker = this.speaker();
      this.place(speaker, x, SIDE.height, z);
      lateChannels.connect(speaker, index % 2);
    });
    const echo = context.createConvolver();
    echo.buffer = hallEcho(context);
    const wet = context.createGain();
    wet.gain.value = ECHO_GAIN;
    this.input.connect(echo).connect(wet).connect(this.output);
  }

  setScreen({ width, centerY, z }: ScreenShape): void {
    this.fronts.forEach((speaker, index) => this.place(speaker, (index ? 0.36 : -0.36) * width, centerY, z));
  }

  /** The head, in the metres of the hall. */
  setListener({ x, y, z, forward, up }: HallListener): void {
    const { listener } = this.context;
    const values = [x, y, z, ...forward, ...up];
    // Firefox still has only the old way.
    if (!listener.positionX) {
      listener.setPosition(x, y, z);
      listener.setOrientation(...forward, ...up);
      return;
    }
    const knobs = [listener.positionX, listener.positionY, listener.positionZ, listener.forwardX, listener.forwardY, listener.forwardZ, listener.upX, listener.upY, listener.upZ];
    knobs.forEach((knob, index) => knob.setTargetAtTime(values[index], this.context.currentTime, 0.02));
  }

  private place(speaker: PannerNode, x: number, y: number, z: number): void {
    speaker.positionX.value = x;
    speaker.positionY.value = y;
    speaker.positionZ.value = z;
  }

  private speaker(): PannerNode {
    // Near and far seats hear the film about as loud, so only the direction counts.
    const speaker = new PannerNode(this.context, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 8, rolloffFactor: 0.25 });
    speaker.connect(this.output);
    return speaker;
  }
}
