import type { KeepUp } from './keep-up.types';

/** Seconds of difference nobody notices, not even two people side by side with the sound on. */
const CLOSE = 0.04;
/** Farther than this it is better to jump. */
const FAR = 0.8;
/** With the film stopped, everybody should see the same picture. */
const STILL_FAR = 0.1;
/** Little enough for nobody to hear it. */
const MOST_CHANGE = 0.04;

/** Compares where a guest is with where the host is. */
export function keepUp(mine: number, theirs: number, runs: boolean): KeepUp {
  const late = theirs - mine;
  const isFar = Math.abs(late) > (runs ? FAR : STILL_FAR);
  if (isFar) return { jumpTo: theirs, rate: 1 };
  if (!runs || Math.abs(late) < CLOSE) return { jumpTo: null, rate: 1 };
  return { jumpTo: null, rate: 1 + Math.min(MOST_CHANGE, Math.max(-MOST_CHANGE, late * 0.2)) };
}
