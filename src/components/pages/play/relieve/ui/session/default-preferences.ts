import type { Preferences } from '../../domain/ports/preferences.port';

export const DEFAULT_PREFERENCES: Preferences = {
  picture: { mode: 'red-cyan', isGrey: false, isSqueezed: true, isRelief: true, intensity: 0.4, screenPlane: 0.85, swapEyes: false },
  quality: 'auto',
  bestScore: 0,
  person: null,
  hat: 'none',
};
