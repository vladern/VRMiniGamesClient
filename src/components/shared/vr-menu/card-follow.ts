import type { Point } from './card-follow.types';
import { isAway } from './is-away';

const WAIT_MS = 600;

/** Knows when the player has turned away from the card, and not only glanced aside. */
export class CardFollow {
  private since: number | null = null;

  reset(): void {
    this.since = null;
  }

  /** True once the card has to come back in front. `look` is where the head points. */
  step(time: number, head: Point, look: Point, card: Point): boolean {
    if (!isAway(head, look, card)) {
      this.since = null;
      return false;
    }
    this.since ??= time;
    if (time - this.since < WAIT_MS) return false;
    this.since = null;
    return true;
  }
}
