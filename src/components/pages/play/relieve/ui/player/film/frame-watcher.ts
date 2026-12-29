/** Without callbacks for this long while playing, the watcher looks at the clock of the video instead. */
const SILENCE_MS = 250;
const MIN_STEP_SECONDS = 1 / 65;
/** Steps between pictures to look at before saying how many there are per second. */
const STEPS = 24;

/** Tells when the video has a new frame, and how many went by unseen. */
export class FrameWatcher {
  presented = 0;
  skipped = 0;
  source: 'callback' | 'clock' = 'callback';
  private handle = 0;
  private lastCallback = performance.now();
  private lastCount = 0;
  private pending: number | null = null;
  private lastTime = -1;
  private lastMediaTime = 0;
  private readonly steps: number[] = [];

  constructor(private readonly video: HTMLVideoElement) {
    this.listen();
  }

  /** Pictures per second of the film, or null until enough were seen. */
  get rate(): number | null {
    if (this.steps.length < STEPS) return null;
    // Some go by unseen and make a longer step, so the usual one is on the short side.
    return 1 / [...this.steps].sort((a, b) => a - b)[STEPS >> 2];
  }

  /** Media time of a frame not seen before, or null. */
  take(): number | null {
    if (this.pending !== null) {
      const time = this.pending;
      this.pending = null;
      return this.accept(time);
    }
    const silent = !this.video.paused && performance.now() - this.lastCallback > SILENCE_MS;
    if (silent && Math.abs(this.video.currentTime - this.lastTime) >= MIN_STEP_SECONDS) {
      this.source = 'clock';
      return this.accept(this.video.currentTime);
    }
    return null;
  }

  /** Drops a frame that belongs to where the film was before a jump. */
  forget(): void {
    this.pending = null;
  }

  dispose(): void {
    this.video.cancelVideoFrameCallback(this.handle);
  }

  private accept(time: number): number {
    this.lastTime = time;
    this.presented++;
    return time;
  }

  private listen(): void {
    this.handle = this.video.requestVideoFrameCallback((_now, { mediaTime, presentedFrames }) => {
      if (this.lastCount > 0) this.skipped += Math.max(0, presentedFrames - this.lastCount - 1);
      this.lastCount = presentedFrames;
      const step = mediaTime - this.lastMediaTime;
      this.lastMediaTime = mediaTime;
      if (step > 0 && step < 0.5 && this.steps.push(step) > STEPS) this.steps.shift();
      this.lastCallback = performance.now();
      this.source = 'callback';
      if (this.pending !== null) this.skipped++;
      this.pending = mediaTime;
      this.listen();
    });
  }
}
