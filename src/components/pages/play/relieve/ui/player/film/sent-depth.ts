import type { PartyGuest } from '../../../application/together/party-guest';
import type { ArrivedDepth } from '../../../domain/together/together.types';
import type { Preparation } from '../../../domain/watched/preparation.types';
import type { DepthReading } from './depth-ahead.types';
import type { SentDepthParts } from './sent-depth.types';

/** Seconds to have before going on, so that the film doesn't stop again at once. */
const START_SECONDS = 3;
/** Each one is copied to the graphics chip, which is also drawing. */
const MOST_AT_ONCE = 8;

/** The depth the host of the room made, for somebody who doesn't need an AI then. */
export class SentDepth implements DepthReading {
  waits = 0;
  private list: ArrivedDepth[] | null = null;
  private taken = 0;

  constructor(
    private readonly guest: PartyGuest,
    private readonly parts: SentDepthParts,
  ) {}

  margin(playhead: number): number {
    const { guest, taken } = this;
    const { maps } = this.parts;
    if (!guest.host) return 0;
    if (!guest.host.hasDepth || (guest.hasAllDepth && taken === guest.depth.length)) return Infinity;
    if (maps.length === 0 || maps[0].time > playhead + 1) return 0;
    return Math.max(0, maps[maps.length - 1].time - playhead);
  }

  isReady(playhead: number): boolean {
    return this.margin(playhead) >= START_SECONDS;
  }

  wait(): void {
    this.waits++;
  }

  /** The host decides. */
  hurry(): void {}

  preparation(): Preparation | null {
    return this.guest.host?.preparation ?? null;
  }

  update(): void {
    const { guest, parts } = this;
    if (this.list !== guest.depth) {
      if (this.list) parts.clear();
      this.list = guest.depth;
      this.taken = 0;
    }
    for (const depth of guest.depth.slice(this.taken, this.taken + MOST_AT_ONCE)) {
      parts.add(depth);
      this.taken++;
    }
  }

  rest(): void {}

  /** The host tells when they are of no use. */
  jump(): boolean {
    return false;
  }

  setRate(): void {}
}
