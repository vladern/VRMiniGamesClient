/** Share of late refreshes above which the AI is in the way, and below which it can do more. In between it stays as it is. */
const LATE_SHARE = { most: 0.025, least: 0.015 };
/** In refreshes. One that comes this late is seen as a jerk, even if the next one makes up for it. */
const LATE = 1.4;
const JUDGE_EVERY_MS = 1000;
/**
 * Seconds that are judged together, by the best of them. When the AI is in the way it is so all the time, while the pieces of a
 * film that a server sends stop the picture every few seconds, and would do it without the AI too.
 */
const JUDGED_TOGETHER = 3;
/** Resting more than the most hardly helps the picture, and leaves the film without depth. */
const REST = { least: 0.1, most: 3, start: 0.75 };
const SLOWER = 1.5;
const FASTER = 0.75;
/** After going slower it stays there for so many judgements, or it would be back at the limit at once. */
const CALM = 2;
/** Longer than this it wasn't a missed refresh, but a page that was hidden. */
const PAUSE_MS = 500;
/** What the AI was doing before the film started still gets in the way for a moment. */
const SETTLE_MS = 1000;

/** Decides how much the AI rests while the film plays: a smooth picture goes first, and the depth is made with what is left. */
export class WorkShare {
  /** In times what each piece of work takes. */
  rest: number = REST.start;
  private gaps: number[] = [];
  private shares: number[] = [];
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
      this.shares = [];
      this.since = at + SETTLE_MS;
      return;
    }
    if (at < this.since) return;
    this.gaps.push(gap);
    if (at - this.since < JUDGE_EVERY_MS) return;
    this.usual = Math.min(this.usual, [...this.gaps].sort((a, b) => a - b)[Math.floor(this.gaps.length / 2)]);
    this.shares.push(this.gaps.filter((value) => value > LATE * this.usual).length / this.gaps.length);
    this.gaps = [];
    this.since = at;
    if (this.shares.length < JUDGED_TOGETHER) return;
    const share = Math.min(...this.shares);
    this.shares = [];
    if (share > LATE_SHARE.most) {
      this.rest = Math.min(REST.most, this.rest * SLOWER);
      this.calm = CALM;
    } else if (this.calm > 0) this.calm--;
    else if (share < LATE_SHARE.least) this.rest = Math.max(REST.least, this.rest * FASTER);
  }
}
