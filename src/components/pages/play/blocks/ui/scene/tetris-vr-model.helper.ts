import { PIECE_COLORS, type ActivePiece, type PieceType } from '../../domain/tetris.engine';

export interface TetrisModelAsset {
  type: PieceType;
  id: string;
  src: string;
  /** Number of grid cells spanned along the model's X axis (width ~2.0 in GLB space). */
  spanX: number;
  /** True when the GLB silhouette is X-mirrored relative to SHAPES[type]. */
  flipY: boolean;
}

export interface VrPieceTransform {
  assetRef: string;
  color: string;
  position: string;
  rotationZ: string;
  flipRotation: string;
  scale: string;
}

export const TETRIS_GLB_ASSETS: readonly TetrisModelAsset[] = [
  { type: 'I', id: 'tetris-model-I', src: '/models/tetris/pieza-I.glb', spanX: 4, flipY: false },
  { type: 'O', id: 'tetris-model-O', src: '/models/tetris/pieza-o.glb', spanX: 2, flipY: false },
  { type: 'T', id: 'tetris-model-T', src: '/models/tetris/pieza-t.glb', spanX: 3, flipY: false },
  { type: 'S', id: 'tetris-model-S', src: '/models/tetris/pieza-s.glb', spanX: 3, flipY: false },
  { type: 'Z', id: 'tetris-model-Z', src: '/models/tetris/pieza-z.glb', spanX: 3, flipY: true },
  { type: 'J', id: 'tetris-model-J', src: '/models/tetris/pieza-j.glb', spanX: 3, flipY: true },
  { type: 'L', id: 'tetris-model-L', src: '/models/tetris/pieza-L.glb', spanX: 3, flipY: false },
];

const MODEL_BY_TYPE: Record<PieceType, TetrisModelAsset> = Object.fromEntries(
  TETRIS_GLB_ASSETS.map((asset) => [asset.type, asset])
) as Record<PieceType, TetrisModelAsset>;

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
