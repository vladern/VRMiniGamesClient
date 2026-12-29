/** Differences up to this can't be noticed, so they aren't worth a jump. */
const UNNOTICED_SECONDS = 0.025;
const HEADROOM_SECONDS = 0.03;
/** Every change is seen as a jerk, so the delay only comes down when a lot of it is left over. */
const SPARE_SECONDS = 0.15;

/** Next delay for picture and sound: it goes up when maps arrive late and hardly ever comes down. */
export function steadyDelay(current: number, wanted: number, longest: number): number {
  const limit = Math.max(0, longest);
  if (current > limit) return limit;
  if (wanted > current + UNNOTICED_SECONDS || wanted < current - SPARE_SECONDS) {
    const next = Math.min(limit, wanted + HEADROOM_SECONDS);
    return Math.abs(next - current) < UNNOTICED_SECONDS ? current : next;
  }
  return current;
}
