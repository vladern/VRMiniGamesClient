import type { PieceType } from '../../domain/tetris.types';

export interface TetrisModelAsset {
  type: PieceType;
  id: string;
  src: string;
  /** Number of grid cells spanned along the model's X axis (width ~2.0 in GLB space). */
  spanX: number;
}

export interface VrPieceTransform {
  assetRef: string;
  color: string;
  position: string;
  rotationZ: string;
  scale: string;
}
