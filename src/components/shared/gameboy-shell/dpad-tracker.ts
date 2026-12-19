import type { DirectionState, GameboyDirection } from './dpad-tracker.types';
import { ALL_DIRS, createInitialDirectionState } from './direction-state';

/**
 * Pure state helper for handheld D-Pad press/release lifecycle so continuous hold
 * controls never emit duplicate transitions or get stuck on pointer cancellation.
 */
export class DpadStateTracker {
  private state: DirectionState = createInitialDirectionState();

  snapshot(): DirectionState {
    return { ...this.state };
  }

  press(dir: GameboyDirection): { changed: boolean; state: DirectionState } {
    if (this.state[dir]) {
      return { changed: false, state: this.snapshot() };
    }
    this.state[dir] = true;
    return { changed: true, state: this.snapshot() };
  }

  release(dir: GameboyDirection): { changed: boolean; state: DirectionState } {
    if (!this.state[dir]) {
      return { changed: false, state: this.snapshot() };
    }
    this.state[dir] = false;
    return { changed: true, state: this.snapshot() };
  }

  releaseAll(): GameboyDirection[] {
    const released: GameboyDirection[] = [];
    for (const dir of ALL_DIRS) {
      if (this.state[dir]) {
        this.state[dir] = false;
        released.push(dir);
      }
    }
    return released;
  }
}
