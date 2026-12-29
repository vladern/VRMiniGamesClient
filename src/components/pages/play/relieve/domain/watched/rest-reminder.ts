const LONG_SECONDS = 3600;

/** What to say in a pause to somebody who has been in the headset for long, or nothing. */
export function restReminder(playedSeconds: number): string {
  return playedSeconds < LONG_SECONDS ? '' : "You've been watching for a while. Rest your eyes for a moment.";
}
