/** Share of missed refreshes above which the AI is in the way, and below which it can do more. In between it stays as it is. */
const MISSED = { most: 0.03, least: 0.015 };
/** In refreshes. One that comes this late is seen as a jerk, even if the next one makes up for it. */
const LATE = 1.4;
const JUDGE_EVERY_MS = 1000;
const REST = { least: 0.1, most: 8, start: 1.5 };
const SLOWER = 1.5;
const FASTER = 0.85;
/** After going slower it stays there for so many judgements, or it would be back at the limit at once. */
const CALM = 6;
/** Longer than this it wasn't a missed refresh, but a page that was hidden. */
const PAUSE_MS = 500;
/** What the AI was doing before the film started still gets in the way for a moment. */
const SETTLE_MS = 1000;

/** Decides how much the AI rests while the film plays: a smooth picture goes first, and the depth is made with what is left. */
export class WorkShare {
  /** In times what each piece of work takes. */
  rest: number = REST.start;
  private gaps: number[] = [];
  private usual = Infinity;
  private last = 0;
  private since = 0;
  private calm = 0;

  /** To be called at every refresh. */
  refresh(at: number): void {
    const gap = at - this.last;
    if (gap <= 0) return;
    this.last = at;
    if (gap > PAUSE_MS) {
      this.gaps = [];
      this.since = at + SETTLE_MS;
      return;
    }
    if (at < this.since) return;
    this.gaps.push(gap);
    if (at - this.since < JUDGE_EVERY_MS) return;
    this.usual = Math.min(this.usual, [...this.gaps].sort((a, b) => a - b)[Math.floor(this.gaps.length / 2)]);
    const missed = this.gaps.reduce((sum, value) => sum + (value > LATE * this.usual ? Math.max(1, Math.round(value / this.usual) - 1) : 0), 0);
    const share = missed / (missed + this.gaps.length);
    if (share > MISSED.most) {
      this.rest = Math.min(REST.most, this.rest * SLOWER);
      this.calm = CALM;
    } else if (this.calm > 0) this.calm--;
    else if (share < MISSED.least) this.rest = Math.max(REST.least, this.rest * FASTER);
    this.gaps = [];
    this.since = at;
  }
}
