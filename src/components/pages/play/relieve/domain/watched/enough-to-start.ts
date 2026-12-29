/** With less, any stretch with many shots would stop the film. */
const LEAST_SECONDS = 60;
/** The speed is never quite the same. */
const SPARE = 1.15;

/** Seconds of depth a film needs before it starts so as not to run out: `speed` is how many are made in each second of watching. */
export function enoughToStart(remaining: number, speed: number, most: number): number {
  const needed = Math.max(0, remaining * (1 - speed / SPARE));
  return Number.isFinite(needed) ? Math.min(most, Math.max(LEAST_SECONDS, needed)) : most;
}
