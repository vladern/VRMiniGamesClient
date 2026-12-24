import type { GameboyDirection } from '../../../../../shared/direction-pad/dpad-tracker.types';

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

/** Where a key flies the ship, or null. */
export function flightKey(key: string): GameboyDirection | null {
  return KEYS[key.toLowerCase()] ?? null;
}
