import { BOWL } from '../volt-bow.constants';
import type { Vec3 } from '../volt-bow.types';

/** Where each player stands on the corner of the wall: the first one in the middle, the second one to their left. */
export const STANDS: readonly Vec3[] = [
  { x: 0, y: 0, z: 0 },
  { x: -1.35, y: 0, z: 0 },
];

/** Each player has a brazier at hand. */
export const BOWLS: readonly Vec3[] = STANDS.map(({ x }) => ({ ...BOWL, x: BOWL.x + x }));
