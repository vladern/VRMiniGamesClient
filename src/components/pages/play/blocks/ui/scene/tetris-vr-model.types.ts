import type { PieceType } from '../../domain/tetris.types';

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
