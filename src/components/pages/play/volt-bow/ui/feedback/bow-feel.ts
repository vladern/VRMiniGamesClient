import { FULL_DRAW_M } from '../../domain/engine/bow-draw.constants';
import type { BowHold } from '../input/bow-hold.types';
import type { BowFeedback, BowPulse } from './bow-feel.types';

/** One tick for every centimeter of string, as in Longbow. */
const TICKS = FULL_DRAW_M / 0.01;
const TICK_MS = 10;
/** Weakest and strongest tick; Longbow goes from 100 to 500 microseconds, one to five. */
const SOFT = 0.12;
const HARD = 0.6;
/** Fully drawn, the bow complains every so often: between these seconds. */
const STRAIN_S = [0.1, 0.5] as const;
/** After a shot the string shakes the hand of the bow: strength of each shake, one every 50 ms. */
const SHAKES = [1, 0.55, 0.35, 0.2];
const SHAKE_EVERY_S = 0.05;

/** What the hands feel and the ears hear while the arrow is nocked, drawn and let go. */
export class BowFeel {
  private lastTick = 0;
  private was: Pick<BowHold, 'isDrawing' | 'isInReach'> & { hasArrow: boolean } = { isDrawing: false, isInReach: false, hasArrow: true };
  private strainS = 0;
  private shakes: { inS: number; intensity: number }[] = [];

  /** The arrow has gone. */
  shoot(pull: number): void {
    this.shakes = SHAKES.map((strength, i) => ({ inS: (i + 1) * SHAKE_EVERY_S, intensity: strength * (0.4 + 0.6 * pull) }));
  }

  next({ isDrawing, pull, isInReach, arrow }: BowHold, dt: number): BowFeedback {
    const { was } = this;
    const tick = Math.floor(pull * TICKS);
    const hasTicked = isDrawing && tick !== this.lastTick;
    this.lastTick = tick;
    this.was = { isDrawing, isInReach, hasArrow: Boolean(arrow) };
    const feedback: BowFeedback = { pulses: this.shake(dt), sounds: [] };
    if (arrow && !was.hasArrow) feedback.sounds.push(['fetch', {}]);
    if (isInReach && !was.isInReach && !isDrawing && arrow) {
      feedback.sounds.push(['nock', {}]);
      feedback.pulses.push({ hand: 'string', intensity: HARD, durationMs: 15 });
    }
    if (isDrawing && !was.isDrawing) feedback.sounds.push(['slide', {}]);
    if (!hasTicked && !this.strains(isDrawing && pull >= 1, dt)) return feedback;
    const intensity = SOFT + (HARD - SOFT) * pull;
    feedback.pulses.push({ hand: 'string', intensity, durationMs: TICK_MS }, { hand: 'bow', intensity, durationMs: TICK_MS });
    feedback.sounds.push(['creak', { volume: 0.35 + pull * 0.65, pitch: 0.95 + pull * 0.1 }]);
    return feedback;
  }

  private strains(isFull: boolean, dt: number): boolean {
    this.strainS -= dt;
    if (!isFull || this.strainS > 0) return false;
    this.strainS = STRAIN_S[0] + Math.random() * (STRAIN_S[1] - STRAIN_S[0]);
    return true;
  }

  private shake(dt: number): BowPulse[] {
    for (const shake of this.shakes) shake.inS -= dt;
    const now = this.shakes.filter(({ inS }) => inS <= 0);
    this.shakes = this.shakes.filter(({ inS }) => inS > 0);
    return now.map(({ intensity }) => ({ hand: 'bow', intensity, durationMs: 35 }));
  }
}
