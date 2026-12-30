import { BAR_ROOM } from './bar-room';
import type { BarSight } from './bars.types';

/** Moments in a row that have to agree before the picture is made smaller. After having been wrong, many more. */
const AGREE = { first: 5, again: 20 };
/** A film that keeps changing stays as large as it gets, or the screen would never be still. */
const MOST_CHANGES = 2;

/**
 * Follows the bars of one axis through the film. Nothing of the picture may be left out, so a bar with something to see
 * in it gives way at once, while several moments have to agree for a bar to be believed.
 */
export class BarFollower {
  private candidate = 0;
  private times = 0;
  private needed = AGREE.first;
  private changes = 0;

  constructor(public size = 0) {}

  look(seen: BarSight | null): void {
    if (!seen) return;
    const { size, isSharp } = seen;
    if (size < this.size - BAR_ROOM) {
      this.size = size;
      this.needed = AGREE.again;
      this.changes++;
      this.times = 0;
    } else if (size <= this.size + BAR_ROOM) {
      this.times = 0;
    } else if (isSharp && this.changes < MOST_CHANGES) {
      const isSame = this.times > 0 && Math.abs(size - this.candidate) <= BAR_ROOM;
      this.candidate = isSame ? Math.min(size, this.candidate) : size;
      this.times = isSame ? this.times + 1 : 1;
      if (this.times < this.needed) return;
      this.size = this.candidate;
      this.times = 0;
    }
  }
}
