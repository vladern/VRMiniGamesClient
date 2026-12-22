import { BOARD_COLS, BOARD_ROWS, CRYSTAL_COLOR } from '../../domain/tetris.constants';
import type { ActivePiece } from '../../domain/tetris.types';
import { VR_CELL } from './tetris-scene.constants';
import type { LandingMark, VrCube } from './tetris-scene.types';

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

/** The rows of `clearing`, about to burst, shine white. */
export function boardCubes(board: (string | null)[][], keyPrefix: string, clearing: readonly number[] = []): VrCube[] {
  return board.flatMap((row, r) =>
    row.flatMap((cell, c) => {
      if (!cell) return [];
      const color = clearing.includes(r) ? '#ffffff' : cell;
      return [
        { key: `${keyPrefix}-${r}-${c}`, position: cellPosition(c, r, 0), color, crystal: color === CRYSTAL_COLOR },
      ];
    })
  );
}

/** One mark per column of the piece, on the surface where that column will land. */
export function landingMarks(active: ActivePiece, landingY: number): LandingMark[] {
  return active.matrix[0].flatMap((_, c) => {
    const lowest = active.matrix.map((row) => row[c]).lastIndexOf(1);
    if (lowest === -1) return [];
    const top = rowY(active.y + lowest) - VR_CELL / 2;
    const bottom = rowY(landingY + lowest) - VR_CELL / 2;
    return [
      {
        x: round(columnX(active.x + c)),
        y: round(bottom),
        height: round(Math.max(0.01, top - bottom)),
        color: active.color,
      },
    ];
  });
}

const round = (n: number): number => Number(n.toFixed(3));

export function isInDanger(board: (string | null)[][]): boolean {
  return board.slice(0, DANGER_ROWS).some((row) => row.some(Boolean));
}
