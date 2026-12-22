import { signal } from '@angular/core';
import type { TetrisState } from '../domain/tetris.types';

/** The numbers and flags of the local game, as signals for the templates. */
export class TetrisStats {
  readonly score = signal(0);
  readonly lines = signal(0);
  readonly level = signal(1);
  readonly gameOver = signal(false);
  readonly paused = signal(false);

  sync(state: TetrisState): void {
    this.score.set(state.score);
    this.lines.set(state.lines);
    this.level.set(state.level);
    this.gameOver.set(state.gameOver);
    this.paused.set(state.paused);
  }
}
