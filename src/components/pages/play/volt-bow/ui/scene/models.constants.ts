import type { RaiderKind } from '../../domain/volt-bow.types';

const FOLDER = '/models/volt-bow';

/** Made with scripts/blender/build_bow_*.py. */
export const MODELS = {
  bow: `${FOLDER}/bow.glb`,
  arrow: `${FOLDER}/arrow.glb`,
  gong: `${FOLDER}/gong.glb`,
  yard: `${FOLDER}/yard.glb`,
  yardParts: `${FOLDER}/yard-parts.glb`,
  yardPlants: `${FOLDER}/yard-plants.glb`,
  battery: `${FOLDER}/battery.glb`,
  lantern: `${FOLDER}/lantern.glb`,
  /** Only for two players. */
  archer: `${FOLDER}/archer.glb`,
  brazier: `${FOLDER}/brazier.glb`,
} as const;

export const RAIDER_MODELS: Record<RaiderKind, string> = {
  grunt: `${FOLDER}/grunt.glb`,
  guard: `${FOLDER}/guard.glb`,
  brute: `${FOLDER}/brute.glb`,
};
