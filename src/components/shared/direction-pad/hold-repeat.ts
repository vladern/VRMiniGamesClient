/** The wait before a held button repeats, and the pace after it, in milliseconds. */
const FIRST_MS = 190;
const NEXT_MS = 60;

/** Repeats an action while a button is held, like a held key does. */
export class HoldRepeat {
  private timer: ReturnType<typeof setTimeout> | null = null;

  start(action: () => void): void {
    this.stop();
    const again = (): void => {
      this.timer = setTimeout(again, NEXT_MS);
      action();
    };
    this.timer = setTimeout(again, FIRST_MS);
  }

  stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
