import { HallSound } from './hall-sound';

const MAX_DELAY_SECONDS = 1;

/** Plays the sound of a video later, to match a picture that waits for its depth map. In the headset it sounds like a cinema. */
export class DelayedAudio {
  private readonly context = new AudioContext();
  private readonly delay = this.context.createDelay(MAX_DELAY_SECONDS);

  constructor(video: HTMLVideoElement) {
    this.context.createMediaElementSource(video).connect(this.delay).connect(this.context.destination);
  }

  /** Time the system itself takes to make a sample audible, in seconds. */
  get outputLatency(): number {
    return this.context.outputLatency || this.context.baseLatency || 0;
  }

  resume(): Promise<void> {
    return this.context.resume();
  }

  setDelay(seconds: number): void {
    this.delay.delayTime.setTargetAtTime(Math.min(seconds, MAX_DELAY_SECONDS), this.context.currentTime, 0.2);
  }

  enterHall(): HallSound {
    const hall = new HallSound(this.context);
    this.delay.disconnect();
    this.delay.connect(hall.input);
    hall.output.connect(this.context.destination);
    return hall;
  }

  leaveHall(hall: HallSound): void {
    if (this.context.state === 'closed') return;
    this.delay.disconnect();
    hall.output.disconnect();
    this.delay.connect(this.context.destination);
  }

  dispose(): void {
    void this.context.close();
  }
}
