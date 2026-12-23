import type { ActivePiece } from '../../../domain/tetris.types';

const FOLLOW = 26;
const TURN = 20;

/** Smooths the jumps of the falling piece: it slides between cells and turns instead of changing at once. */
export class PieceGlide {
  x = 0;
  y = 0;
  /** Radians that are left of the last turn. */
  turn = 0;
  private piece: ActivePiece | null = null;
  private rotation = 0;

  constructor(private readonly isStill: boolean) {}

  follow(piece: ActivePiece, dt: number): void {
    if (piece !== this.piece || this.isStill) {
      this.piece = piece;
      this.x = piece.x;
      this.y = piece.y;
      this.turn = 0;
      this.rotation = piece.rotation;
      return;
    }
    if (piece.rotation !== this.rotation) {
      const steps = ((piece.rotation - this.rotation + 6) % 4) - 2;
      this.turn += (steps * Math.PI) / 2;
      this.rotation = piece.rotation;
    }
    const pull = 1 - Math.exp(-FOLLOW * dt);
    this.x += (piece.x - this.x) * pull;
    this.y += (piece.y - this.y) * pull;
    this.turn *= Math.exp(-TURN * dt);
  }
}
