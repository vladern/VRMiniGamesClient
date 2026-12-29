import { percentile } from '../../../domain/percentile';
import { steadyDelay } from '../../../domain/steady-delay';

const LATENCIES_KEPT = 60;
const LEAST_LATENCIES = 10;
const EVERY_MS = 1000;

/** How long picture and sound have to wait when the depth is made while the film plays. */
export class LiveDelay {
  /** Seconds. */
  value = 0;
  changes = 0;
  private readonly latencies: number[] = [];
  private at = 0;

  /** Milliseconds from a frame to its map. */
  add(latency: number): void {
    this.latencies.push(Math.max(0, latency));
    if (this.latencies.length > LATENCIES_KEPT) this.latencies.shift();
  }

  clear(): void {
    this.latencies.length = 0;
  }

  /** Waits as long as the slowest usual map takes, but never longer than `most`. True if it changed. */
  adjust(now: number, most: () => number): boolean {
    if (now - this.at <= EVERY_MS) return false;
    this.at = now;
    if (this.latencies.length < LEAST_LATENCIES) return false;
    const value = steadyDelay(this.value, percentile(this.latencies, 0.95) / 1000, most());
    if (value === this.value) return false;
    this.value = value;
    this.changes++;
    return true;
  }
}
