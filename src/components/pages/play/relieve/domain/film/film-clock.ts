/** Farther off than this it isn't the clock trembling but the film having jumped. */
const JUMP_SECONDS = 0.15;
/** How much of the difference is made up for on every refresh. */
const PULL = 0.05;

/**
 * The time of a film that plays, without the trembling of the clock of a video element. With it some pictures would stay
 * one refresh too many and others one too few, which is seen as a jerk even when no refresh is missed.
 */
export class FilmClock {
  private time = 0;
  private readAt: number | null = null;

  /** `time` is what the video says, in seconds, and `now` the time of the refresh, in milliseconds. */
  read(time: number, now: number): number {
    const guess = this.readAt === null ? time : this.time + (now - this.readAt) / 1000;
    const off = time - guess;
    this.readAt = now;
    this.time = Math.abs(off) > JUMP_SECONDS ? time : guess + off * PULL;
    return this.time;
  }

  forget(): void {
    this.readAt = null;
  }
}
