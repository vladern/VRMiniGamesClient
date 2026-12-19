import type { TablePongInput } from '../../domain/table-pong.types';
import type { Control } from './volley-keymap.types';

const P1_KEYS: Record<string, Control> = { w: 'p1Up', s: 'p1Down', a: 'p1Left', d: 'p1Right' };
const ARROWS: Record<string, { p1: Control; p2: Control }> = {
  ArrowUp: { p1: 'p1Up', p2: 'p2Up' },
  ArrowDown: { p1: 'p1Down', p2: 'p2Down' },
  ArrowLeft: { p1: 'p1Left', p2: 'p2Left' },
  ArrowRight: { p1: 'p1Right', p2: 'p2Right' },
};

/** WASD always moves player 1; the arrows move player 2 only when two people share the keyboard. */
export function pressKey(input: TablePongInput, key: string, sharedKeyboard: boolean): void {
  const letter = P1_KEYS[key.toLowerCase()];
  if (letter) input[letter] = true;
  const arrow = ARROWS[key];
  if (arrow) input[sharedKeyboard ? arrow.p2 : arrow.p1] = true;
}

/** Releases the key for both players, in case the mode changed while it was down. */
export function releaseKey(input: TablePongInput, key: string): void {
  const letter = P1_KEYS[key.toLowerCase()];
  if (letter) input[letter] = false;
  const arrow = ARROWS[key];
  if (!arrow) return;
  input[arrow.p1] = false;
  input[arrow.p2] = false;
}

export function releaseAllKeys(input: TablePongInput): void {
  for (const key of [...Object.keys(P1_KEYS), ...Object.keys(ARROWS)]) releaseKey(input, key);
}

/** Keys that would scroll the page or press a button. */
export function isCapturedKey(key: string): boolean {
  return key in ARROWS || key === ' ' || key === 'Enter';
}
