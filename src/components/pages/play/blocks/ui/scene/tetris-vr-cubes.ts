import { BOARD_COLS, BOARD_ROWS } from '../../domain/tetris.constants';
import type { ActivePiece } from '../../domain/tetris.types';
import { VR_CELL } from './tetris-scene.constants';
import type { VrCube } from './tetris-scene.types';

/** Rows this close to the top mean the player is about to lose. */
const DANGER_ROWS = 5;

/** Scene x of a column; the board is centred on 0. */
export function columnX(col: number): number {
  return (col - (BOARD_COLS - 1) / 2) * VR_CELL;
}

/** Scene y of a row; row 0 is at the top. */
export function rowY(row: number): number {
  return ((BOARD_ROWS - 1) / 2 - row) * VR_CELL;
}

const cellPosition = (col: number, row: number, z: number): string =>
  `${columnX(col).toFixed(3)} ${rowY(row).toFixed(3)} ${z}`;

export function boardCubes(board: (string | null)[][], keyPrefix: string): VrCube[] {
  return board.flatMap((row, r) =>
    row.flatMap((color, c) => (color ? [{ key: `${keyPrefix}-${r}-${c}`, position: cellPosition(c, r, 0), color }] : []))
  );
}

export function ghostCubes(active: ActivePiece, ghostY: number): VrCube[] {
  return active.matrix.flatMap((row, r) =>
    row.flatMap((filled, c) =>
      filled
        ? [{ key: `g-${r}-${c}`, position: cellPosition(active.x + c, ghostY + r, -0.05), color: active.color }]
        : []
    )
  );
}

export function isInDanger(board: (string | null)[][]): boolean {
  return board.slice(0, DANGER_ROWS).some((row) => row.some(Boolean));
}
