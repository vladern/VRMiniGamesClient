import type { GameboyDirection } from './dpad-tracker.types';

/** Part of the pad, from its middle, where the thumb rests without pressing anything. */
const DEAD_ZONE = 0.14;
/** An arm counts from this share of the push, which leaves eight equal sectors. */
const ARM = Math.sin(Math.PI / 8);

/** Arms of the pad under a thumb that is `x`, `y` away from its middle; both go from -1 to 1. */
export function padDirections(x: number, y: number, diagonals: boolean): GameboyDirection[] {
  const push = Math.hypot(x, y);
  if (push < DEAD_ZONE) return [];
  const across: GameboyDirection = x < 0 ? 'left' : 'right';
  const along: GameboyDirection = y < 0 ? 'up' : 'down';
  if (!diagonals) return [Math.abs(x) > Math.abs(y) ? across : along];
  const pressed: GameboyDirection[] = [];
  if (Math.abs(x) / push > ARM) pressed.push(across);
  if (Math.abs(y) / push > ARM) pressed.push(along);
  return pressed;
}
