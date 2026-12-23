import type { RaiderKind } from '../../domain/volt-bow.types';

const FOLDER = '/models/volt-bow';

/** Made with scripts/blender/build_bow_*.py. */
export const MODELS = {
  bow: `${FOLDER}/bow.glb`,
  arrow: `${FOLDER}/arrow.glb`,
  gong: `${FOLDER}/gong.glb`,
  street: `${FOLDER}/street.glb`,
  battery: `${FOLDER}/battery.glb`,
  lantern: `${FOLDER}/lantern.glb`,
  city: '/models/shared/city.glb',
} as const;

export const RAIDER_MODELS: Record<RaiderKind, string> = {
  gacha: `${FOLDER}/gacha.glb`,
  guard: `${FOLDER}/guard.glb`,
  brute: `${FOLDER}/brute.glb`,
};
