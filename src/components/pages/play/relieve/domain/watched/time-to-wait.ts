const STEP_SECONDS = 5;
const MINUTE = 60;

/** How long is left, in words. It goes in steps, so it doesn't dance. */
export function timeToWait(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return 'Working out how long it takes…';
  if (seconds < MINUTE - STEP_SECONDS) return `About ${Math.max(1, Math.ceil(seconds / STEP_SECONDS)) * STEP_SECONDS} seconds left`;
  const minutes = Math.max(1, Math.round(seconds / MINUTE));
  return minutes === 1 ? 'About 1 minute left' : `About ${minutes} minutes left`;
}
