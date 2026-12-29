import type { Aim } from './line-up.types';

/** Distances between both views, where 1 is the farthest they go. */
const PERFECT = 0.08;
const GOOD = 0.22;
const POINTS: Record<Aim, number> = { perfect: 3, good: 1, missed: 0 };
/** Milliseconds of a swing there and back: it starts slow and gets faster with every hit in a row. */
const SLOWEST = 3400;
const FASTEST = 1400;
const QUICKER = 0.93;
/** The picture stays together for a moment after a hit. */
const SHOWN_MS = 700;
/** While the AI works some frames arrive late, and the picture mustn't jump because of it. */
const LONGEST_STEP = 60;

/** The game for the wait: the views of both eyes swing across each other, and the player has to press when they meet. */
export class LineUp {
  points = 0;
  /** Hits in a row. */
  streak = 0;
  /** Pictures put together, to know which one is on. */
  round = 0;
  last: Aim | null = null;
  /** From -1 to 1, how far apart the views are. */
  gap = 1;
  private turn = 0;
  private seenAt: number | null = null;
  private shownFor = 0;

  constructor(public best = 0) {}

  /** Whether the picture is together, before the next one. */
  get isTogether(): boolean {
    return this.shownFor > 0;
  }

  /** Moves the views on. */
  look(now: number): void {
    const step = Math.min(LONGEST_STEP, now - (this.seenAt ?? now));
    this.seenAt = now;
    if (this.isTogether) {
      this.shownFor -= step;
      if (this.isTogether) return;
      this.shownFor = 0;
      this.round++;
      this.turn = 0;
    }
    this.turn += step / Math.max(FASTEST, SLOWEST * QUICKER ** this.streak);
    this.gap = Math.cos(this.turn * Math.PI * 2);
  }

  /** Counts what the player was seeing, not where the views would be by now. */
  press(): void {
    if (this.isTogether) return;
    const far = Math.abs(this.gap);
    this.last = far <= PERFECT ? 'perfect' : far <= GOOD ? 'good' : 'missed';
    if (this.last === 'missed') {
      this.streak = 0;
      return;
    }
    this.streak++;
    this.points += POINTS[this.last];
    this.best = Math.max(this.best, this.points);
    this.gap = 0;
    this.shownFor = SHOWN_MS;
  }
}
