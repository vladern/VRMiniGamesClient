/** Tells when a button has been held long enough. It answers once for each press. */
export class LongPress {
  private since: number | null = null;
  private isDone = false;

  constructor(private readonly holdMs: number) {}

  /** The press began in this frame or an earlier one and is not over. */
  get isDown(): boolean {
    return this.since !== null;
  }

  step(now: number, isDown: boolean): boolean {
    if (!isDown) {
      this.since = null;
      this.isDone = false;
      return false;
    }
    this.since ??= now;
    if (this.isDone || now - this.since < this.holdMs) return false;
    this.isDone = true;
    return true;
  }
}
