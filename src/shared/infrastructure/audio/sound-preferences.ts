/** Remembers in this browser what the player turned off. */
export function readPreference(key: string, fallback: boolean): boolean {
  try {
    const saved = globalThis.localStorage?.getItem(key) ?? null;
    return saved === null ? fallback : saved === '1';
  } catch {
    return fallback;
  }
}

export function writePreference(key: string, value: boolean): void {
  try {
    globalThis.localStorage?.setItem(key, value ? '1' : '0');
  } catch {
    // Private mode or no space left: the choice lasts until the page closes.
  }
}
