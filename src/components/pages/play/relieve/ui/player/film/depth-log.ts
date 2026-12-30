import { reliefOf } from '../../../domain/relief-of';

/** With less relief than this a scene looks like 2D. */
const FLAT = 0.2;
const MOST_FLAT = 40;

/** What went wrong with the depth of a film, for the report. */
export class DepthLog {
  /** Seconds of the film at which the AI saw almost no depth. */
  readonly flatAt: number[] = [];
  readonly failures: string[] = [];

  map(data: Uint8Array, time: number): void {
    if (reliefOf(data) < FLAT && this.flatAt.length < MOST_FLAT) this.flatAt.push(Math.round(time * 10) / 10);
  }

  failure(message: string, time: number): void {
    this.failures.push(`${time.toFixed(0)} s: ${message}`.slice(0, 200));
  }
}
