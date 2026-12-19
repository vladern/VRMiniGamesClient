/** `localStorage` that never throws: it can be missing, blocked or full. */
export const browserStorage = {
  get(key: string): string | null {
    try {
      if (typeof window === 'undefined' || !('localStorage' in window)) return null;
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },

  set(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && 'localStorage' in window) window.localStorage.setItem(key, value);
    } catch {
      // ignore storage quota errors
    }
  },

  remove(key: string): void {
    try {
      if (typeof window !== 'undefined' && 'localStorage' in window) window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};
