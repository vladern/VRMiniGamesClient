import type { Preferences, PreferencesStore } from '../domain/ports/preferences.port';

const KEY = 'relieve-preferences';

export class PreferencesStorage implements PreferencesStore {
  load(): Partial<Preferences> {
    try {
      return (JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Preferences> | null) ?? {};
    } catch {
      return {};
    }
  }

  save(preferences: Preferences): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(preferences));
    } catch {
      // Private windows may refuse to store anything.
    }
  }
}
