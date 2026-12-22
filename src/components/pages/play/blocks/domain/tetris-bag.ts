import { BAG } from './tetris.constants';
import type { PieceType } from './tetris.types';

/** Deals a whole bag in random order before filling it again. */
export class TetrisBag {
  private pieces: PieceType[] = [];

  clear(): void {
    this.pieces = [];
  }

  draw(): PieceType {
    if (this.pieces.length === 0) {
      this.pieces = [...BAG];
      for (let i = this.pieces.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.pieces[i], this.pieces[j]] = [this.pieces[j], this.pieces[i]];
      }
    }
    return this.pieces.pop()!;
  }
}
