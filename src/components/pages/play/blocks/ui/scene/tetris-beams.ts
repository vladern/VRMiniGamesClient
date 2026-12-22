import type { ActivePiece } from '../../domain/tetris.types';
import { VR_CELL } from './tetris-scene.constants';
import type { GuideBeam, HardDropBeam } from './tetris-scene.types';
import { getOccupiedBounds } from './tetris-vr-model.helper';
import { columnX, rowY } from './tetris-vr-cubes';

const round = (n: number): number => Number(n.toFixed(3));

/** Beam from under the middle of the falling piece to the surface where it will land. */
export function guideBeam(active: ActivePiece, landingY: number, gameOver: boolean): GuideBeam {
  const { minCol, maxCol } = getOccupiedBounds(active.matrix);
  const middle = Math.floor((minCol + maxCol) / 2);
  const lowest = active.matrix.map((row) => row[middle]).lastIndexOf(1);
  const top = rowY(active.y + lowest) - VR_CELL / 2;
  const bottom = rowY(landingY + lowest) - VR_CELL / 2;
  return {
    visible: !gameOver && top - bottom > 0.01,
    x: round(columnX(active.x + (minCol + maxCol) / 2)),
    centerY: round((top + bottom) / 2),
    height: round(Math.max(0.01, top - bottom)),
    color: active.color,
  };
}

/** Beam from where the piece was to where the hard drop leaves it. */
export function hardDropBeam(active: ActivePiece, landingY: number): HardDropBeam {
  const top = rowY(active.y);
  const bottom = rowY(landingY + 1);
  return {
    x: round(columnX(active.x + active.matrix[0].length / 2 - 0.5)),
    centerY: round((top + bottom) / 2),
    height: round(Math.max(VR_CELL, top - bottom)),
    bottomY: round(bottom),
    color: active.color,
  };
}

/** Middle of the piece, in meters from the middle of the board. */
export function pieceMiddle({ matrix, x, y }: ActivePiece): { x: number; y: number } {
  const { minRow, maxRow, minCol, maxCol } = getOccupiedBounds(matrix);
  return { x: columnX(x + (minCol + maxCol) / 2), y: rowY(y + (minRow + maxRow) / 2) };
}
