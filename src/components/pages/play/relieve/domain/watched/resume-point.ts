const FIRST_SECONDS = 10;
/** Credits: whoever stops there has seen it. */
const LAST_SHARE = 0.05;

/** Where to go on from, or 0 when it is as good as not started, or finished. */
export function resumePoint(position: number, duration: number): number {
  if (!(duration > 0) || position < FIRST_SECONDS || duration - position < duration * LAST_SHARE) return 0;
  return position;
}
