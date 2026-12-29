const LONG_SECONDS = 20;

/** What to say while the film can't go on. A lost connection doesn't always give an error: sometimes nothing else comes. */
export function waitingWords(seconds: number): string {
  return seconds < LONG_SECONDS ? 'One moment, more is on its way…' : 'Nothing is arriving. Check the connection, or go back and open it again: it goes on from here.';
}
