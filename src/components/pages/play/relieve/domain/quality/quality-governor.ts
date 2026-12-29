import { QUALITY_LEVELS } from './quality-levels';
import type { Strain } from './quality.types';

const MAX_MISSED = 0.08;
/** The film is about to run out of depth. */
const LEAST_AHEAD = 1.5;
/** One bad stretch may be anything; this many in a row are not. */
const BAD_STRETCHES = 2;

/** Decides when the device can't keep up and the quality has to go down. It never goes up by itself, so it can't swing. */
export class QualityGovernor {
  private bad = 0;

  /** `step` is how many levels to go down at once: every change makes the AI start again, and that is a jerk in itself. */
  constructor(public level: number, private readonly step = 1) {}

  /** True if the level has just gone down. */
  judge({ missedRefreshRatio, aheadSeconds }: Strain): boolean {
    const isStrained = missedRefreshRatio > MAX_MISSED || (aheadSeconds !== null && aheadSeconds < LEAST_AHEAD);
    this.bad = isStrained ? this.bad + 1 : 0;
    if (this.bad < BAD_STRETCHES || this.level >= QUALITY_LEVELS.length - 1) return false;
    this.bad = 0;
    this.level = Math.min(QUALITY_LEVELS.length - 1, this.level + this.step);
    return true;
  }
}
