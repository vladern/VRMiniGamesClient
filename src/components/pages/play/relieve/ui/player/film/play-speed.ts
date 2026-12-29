const KEY = 'relieve-play-speed';
/** A guess until this device has played something. */
const UNKNOWN = 0.8;

/** Seconds of depth this device makes in each second while a film plays, as it was the last time. */
export const playSpeed = {
  read(): number {
    try {
      return Number(localStorage.getItem(KEY)) || UNKNOWN;
    } catch {
      return UNKNOWN;
    }
  },
  keep(speed: number): void {
    try {
      localStorage.setItem(KEY, speed.toFixed(2));
    } catch {
      // The next film starts with the guess.
    }
  },
};
