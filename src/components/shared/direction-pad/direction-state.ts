import type { DirectionState, GameboyDirection } from './dpad-tracker.types';

export const ALL_DIRS: GameboyDirection[] = ['up', 'down', 'left', 'right'];

export function createInitialDirectionState(): DirectionState {
  return { up: false, down: false, left: false, right: false };
}
