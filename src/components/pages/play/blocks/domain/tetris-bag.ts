import { ALL_TYPES } from './tetris.constants';
import type { PieceType } from './tetris.types';

/** Deals the seven pieces in random order before repeating any. */
export class TetrisBag {
  private pieces: PieceType[] = [];

  clear(): void {
    this.pieces = [];
  }

  draw(): PieceType {
    if (this.pieces.length === 0) {
      this.pieces = [...ALL_TYPES];
      for (let i = this.pieces.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.pieces[i], this.pieces[j]] = [this.pieces[j], this.pieces[i]];
      }
    }
    return this.pieces.pop()!;
  }
}
