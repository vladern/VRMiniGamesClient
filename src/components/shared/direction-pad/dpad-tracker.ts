import type { DirectionState, GameboyDirection, GameboyDpadEvent } from './dpad-tracker.types';
import { ALL_DIRS, createInitialDirectionState } from './direction-state';

/** Which arms of the pad are down, so a held arm never tells the same twice. */
export class DpadStateTracker {
  private state: DirectionState = createInitialDirectionState();

  snapshot(): DirectionState {
    return { ...this.state };
  }

  /** Leaves exactly these directions down; returns the ones that changed. */
  hold(directions: readonly GameboyDirection[]): GameboyDpadEvent[] {
    const changes: GameboyDpadEvent[] = [];
    for (const direction of ALL_DIRS) {
      const active = directions.includes(direction);
      if (this.state[direction] === active) continue;
      this.state[direction] = active;
      changes.push({ direction, active });
    }
    return changes;
  }
}
