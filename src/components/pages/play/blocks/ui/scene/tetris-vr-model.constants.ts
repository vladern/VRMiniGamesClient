import type { PieceType } from '../../domain/tetris.types';
import type { TetrisModelAsset } from './tetris-vr-model.types';

export const TETRIS_GLB_ASSETS: readonly TetrisModelAsset[] = [
  { type: 'I', id: 'tetris-model-I', src: '/models/tetris/pieza-I.glb', spanX: 4, flipY: false },
  { type: 'O', id: 'tetris-model-O', src: '/models/tetris/pieza-o.glb', spanX: 2, flipY: false },
  { type: 'T', id: 'tetris-model-T', src: '/models/tetris/pieza-t.glb', spanX: 3, flipY: false },
  { type: 'S', id: 'tetris-model-S', src: '/models/tetris/pieza-s.glb', spanX: 3, flipY: false },
  { type: 'Z', id: 'tetris-model-Z', src: '/models/tetris/pieza-z.glb', spanX: 3, flipY: true },
  { type: 'J', id: 'tetris-model-J', src: '/models/tetris/pieza-j.glb', spanX: 3, flipY: true },
  { type: 'L', id: 'tetris-model-L', src: '/models/tetris/pieza-L.glb', spanX: 3, flipY: false },
];

export const MODEL_BY_TYPE: Record<PieceType, TetrisModelAsset> = Object.fromEntries(
  TETRIS_GLB_ASSETS.map((asset) => [asset.type, asset])
) as Record<PieceType, TetrisModelAsset>;
