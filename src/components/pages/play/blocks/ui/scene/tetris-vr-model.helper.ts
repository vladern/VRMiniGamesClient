import type { ActivePiece, PieceType } from '../../domain/tetris.types';
import type { TetrisModelAsset, VrPieceTransform } from './tetris-vr-model.types';
import { PIECE_COLORS } from '../../domain/tetris.constants';
import { MODEL_BY_TYPE } from './tetris-vr-model.constants';

export function getOccupiedBounds(matrix: number[][]): {
  minRow: number;
  maxRow: number;
  minCol: number;
  maxCol: number;
} {
  let minRow = matrix.length;
  let maxRow = -1;
  let minCol = matrix[0]?.length ?? 0;
  let maxCol = -1;

  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (matrix[r][c]) {
        if (r < minRow) minRow = r;
        if (r > maxRow) maxRow = r;
        if (c < minCol) minCol = c;
        if (c > maxCol) maxCol = c;
      }
    }
  }

  if (maxRow === -1) {
    return { minRow: 0, maxRow: 0, minCol: 0, maxCol: 0 };
  }
  return { minRow, maxRow, minCol, maxCol };
}

function formatScale(spec: TetrisModelAsset, cellSize: number): string {
  // All GLB meshes span [-1, +1] (~2.0 units) along their X axis.
  const s = ((spec.spanX * cellSize) / 2).toFixed(4);
  return `${s} ${s} ${s}`;
}

export function buildActivePieceModel(
  piece: ActivePiece,
  cellSize: number,
  boardCols: number,
  boardRows: number,
  z = 0.08
): VrPieceTransform {
  const spec = MODEL_BY_TYPE[piece.type];
  const { minRow, maxRow, minCol, maxCol } = getOccupiedBounds(piece.matrix);
  const centerCol = piece.x + (minCol + maxCol) / 2;
  const centerRow = piece.y + (minRow + maxRow) / 2;

  const x = (centerCol - (boardCols - 1) / 2) * cellSize;
  const y = ((boardRows - 1) / 2 - centerRow) * cellSize;
  const rotZDeg = -(piece.rotation * 90);

  return {
    assetRef: `#${spec.id}`,
    color: piece.color,
    position: `${x.toFixed(3)} ${y.toFixed(3)} ${z}`,
    rotationZ: `0 0 ${rotZDeg}`,
    flipRotation: spec.flipY ? '0 180 0' : '0 0 0',
    scale: formatScale(spec, cellSize),
  };
}

export function buildNextPieceModel(type: PieceType, cellSize = 0.185): VrPieceTransform {
  const spec = MODEL_BY_TYPE[type];
  return {
    assetRef: `#${spec.id}`,
    color: PIECE_COLORS[type],
    position: '0 0 0',
    rotationZ: '0 0 0',
    flipRotation: spec.flipY ? '0 180 0' : '0 0 0',
    scale: formatScale(spec, cellSize),
  };
}
