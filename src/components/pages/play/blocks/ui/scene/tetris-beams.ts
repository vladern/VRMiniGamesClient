import type { ActivePiece } from '../../domain/tetris.types';
import { VR_CELL } from './tetris-scene.constants';
import type { GuideBeam, HardDropBeam } from './tetris-scene.types';
import { getOccupiedBounds } from './tetris-vr-model.helper';
import { columnX, rowY } from './tetris-vr-cubes';

const round = (n: number): number => Number(n.toFixed(3));

/** Column between the falling piece and the place where it will land. */
export function guideBeam(active: ActivePiece, ghostY: number, gameOver: boolean): GuideBeam {
  const { minCol, maxCol, minRow, maxRow } = getOccupiedBounds(active.matrix);
  const top = rowY(active.y + maxRow) - VR_CELL / 2;
  const bottom = rowY(ghostY + minRow) + VR_CELL / 2;
  return {
    visible: !gameOver && top - bottom > 0.01,
    x: round(columnX(active.x + (minCol + maxCol) / 2)),
    centerY: round((top + bottom) / 2),
    height: round(Math.max(0.01, top - bottom)),
    color: active.color,
  };
}

/** Beam from where the piece was to where the hard drop leaves it. */
export function hardDropBeam(active: ActivePiece, ghostY: number): HardDropBeam {
  const top = rowY(active.y);
  const bottom = rowY(ghostY + 1);
  return {
    x: round(columnX(active.x + active.matrix[0].length / 2 - 0.5)),
    centerY: round((top + bottom) / 2),
    height: round(Math.max(VR_CELL, top - bottom)),
    bottomY: round(bottom),
    color: active.color,
  };
}
