import type { Fingers } from './company.types';

/** How fast each finger gets there. The little one is the last, as in any hand that closes. */
const SPEEDS: Fingers = [34, 42, 34, 30, 26];
/** Under 1 they go a little too far and come back. */
const DAMPING = 0.8;
/** Springs go wild with long steps. */
const STEP = 1 / 120;

/** Fingers with some weight, which go after where they should be. */
export class FingerSprings {
  private bends: number[] | null = null;
  private readonly speeds = [0, 0, 0, 0, 0];

  follow(goal: Fingers, seconds: number): Fingers {
    const bends = (this.bends ??= [...goal]);
    const steps = Math.ceil(seconds / STEP);
    for (let step = 0; step < steps; step++) {
      for (const [i, pull] of SPEEDS.entries()) {
        this.speeds[i] += ((goal[i] - bends[i]) * pull * pull - 2 * DAMPING * pull * this.speeds[i]) * (seconds / steps);
        bends[i] += this.speeds[i] * (seconds / steps);
      }
    }
    return bends as unknown as Fingers;
  }
}
