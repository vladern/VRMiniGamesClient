import type { GameboyDirection } from '../direction-pad/dpad-tracker.types';

const KEYS: Record<string, GameboyDirection> = {
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
  arrowup: 'up',
  arrowleft: 'left',
  arrowdown: 'down',
  arrowright: 'right',
};

/** The direction of a key, WASD or an arrow, or null. */
export function directionKey(key: string): GameboyDirection | null {
  return KEYS[key.toLowerCase()] ?? null;
}
