import { fallsOn, isOnBeat, stepSeconds } from './fall-pattern';

const STEPS_PER_BEAT = 4;

/** Clock of a run, counted in sixteenths of its music. */
export class FallClock {
  private position = 0;
  private sinceFallS = Infinity;

  get beat(): number {
    return this.position / STEPS_PER_BEAT;
  }

  /** Seconds since the last fall. */
  get sinceFall(): number {
    return this.sinceFallS;
  }

  reset(): void {
    this.position = 0;
    this.sinceFallS = Infinity;
  }

  /** Moves the clock and tells how many rows the piece falls. */
  advance(seconds: number, level: number): number {
    const from = Math.floor(this.position);
    this.position += seconds / stepSeconds(level);
    this.sinceFallS += seconds;
    let falls = 0;
    for (let step = from + 1; step <= this.position; step++) {
      if (!fallsOn(step, level)) continue;
      falls += 1;
      this.sinceFallS = (this.position - step) * stepSeconds(level);
    }
    return falls;
  }

  isOnBeat(level: number): boolean {
    return isOnBeat(this.position, level);
  }
}
