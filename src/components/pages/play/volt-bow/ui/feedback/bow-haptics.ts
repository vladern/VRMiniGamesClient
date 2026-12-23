import type { BowPulse } from './bow-haptics.types';

/** One tick for every stretch of string, as if it went over a ratchet. */
const TICKS = 22;

/** What the hands feel while the string is drawn. It also tells when to play the creak. */
export class BowHaptics {
  private lastTick = 0;
  private wasDrawing = false;
  private wasInReach = false;

  next(isDrawing: boolean, pull: number, isInReach: boolean): BowPulse[] {
    const tick = Math.floor(pull * TICKS);
    const isTaken = isDrawing && !this.wasDrawing;
    const isNear = isInReach && !this.wasInReach && !isDrawing;
    const isTick = isDrawing && tick !== this.lastTick;
    this.wasDrawing = isDrawing;
    this.wasInReach = isInReach;
    this.lastTick = tick;
    if (isTaken) return [{ hand: 'string', intensity: 0.7, durationMs: 40 }];
    if (isNear) return [{ hand: 'string', intensity: 0.25, durationMs: 15 }];
    if (!isTick) return [];
    const intensity = 0.12 + 0.5 * pull;
    return [
      { hand: 'string', intensity, durationMs: 14 },
      { hand: 'bow', intensity: intensity * 0.7, durationMs: 14 },
    ];
  }
}
