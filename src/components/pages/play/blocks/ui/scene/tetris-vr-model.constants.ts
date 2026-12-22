import type { PieceType } from '../../domain/tetris.types';
import type { TetrisModelAsset } from './tetris-vr-model.types';

export const TETRIS_GLB_ASSETS: readonly TetrisModelAsset[] = [
  { type: 'bar', id: 'blocks-model-bar', src: '/models/blocks/bar.glb', spanX: 3 },
  { type: 'corner', id: 'blocks-model-corner', src: '/models/blocks/corner.glb', spanX: 2 },
  { type: 'cross', id: 'blocks-model-cross', src: '/models/blocks/cross.glb', spanX: 3 },
  { type: 'cup', id: 'blocks-model-cup', src: '/models/blocks/cup.glb', spanX: 3 },
  { type: 'stair', id: 'blocks-model-stair', src: '/models/blocks/stair.glb', spanX: 3 },
  { type: 'flagLeft', id: 'blocks-model-flag-left', src: '/models/blocks/flag-left.glb', spanX: 3 },
  { type: 'flagRight', id: 'blocks-model-flag-right', src: '/models/blocks/flag-right.glb', spanX: 3 },
];

export const MODEL_BY_TYPE: Record<PieceType, TetrisModelAsset> = Object.fromEntries(
  TETRIS_GLB_ASSETS.map((asset) => [asset.type, asset])
) as Record<PieceType, TetrisModelAsset>;
