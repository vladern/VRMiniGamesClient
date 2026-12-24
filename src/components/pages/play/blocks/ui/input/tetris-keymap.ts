import type { TetrisAction } from './tetris-actions.types';

const KEY_ACTIONS: Record<string, TetrisAction> = {
  arrowleft: 'moveLeft',
  a: 'moveLeft',
  arrowright: 'moveRight',
  d: 'moveRight',
  arrowdown: 'softDrop',
  s: 'softDrop',
  arrowup: 'rotate',
  w: 'rotate',
  e: 'rotate',
  q: 'rotateBack',
  z: 'rotateBack',
  ' ': 'hardDrop',
  p: 'togglePause',
};
/** Held keys repeat these; the others need a new press. */
const REPEATABLE: ReadonlySet<TetrisAction> = new Set<TetrisAction>(['moveLeft', 'moveRight', 'softDrop']);
/** Keys that would scroll the page or press a button. */
const CAPTURED: ReadonlySet<string> = new Set(['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'Enter']);

export function tetrisActionFor(event: Pick<KeyboardEvent, 'key' | 'repeat'>): TetrisAction | null {
  const action = KEY_ACTIONS[event.key.toLowerCase()];
  return action && (!event.repeat || REPEATABLE.has(action)) ? action : null;
}

export function isCapturedKey(key: string): boolean {
  return CAPTURED.has(key);
}
