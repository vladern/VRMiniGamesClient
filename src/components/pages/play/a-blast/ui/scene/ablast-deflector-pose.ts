import type { AblastDeflectorPose } from '../../domain/ablast.types';
import type { DeflectorHand } from '../input/ablast-controls.types';
import type { AimRay } from '../input/aim.types';
import { DEFLECTOR_GRIP } from './ablast-deflector.constants';

/** The disc faces where the hand or the pointer aims. */
export function deflectorPose({ origin, dir }: AimRay, hand: DeflectorHand): AblastDeflectorPose {
  const { radius, ahead } = DEFLECTOR_GRIP[hand === 'desktop' ? 'desktop' : 'hand'];
  const length = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const normal = { x: dir.x / length, y: dir.y / length, z: dir.z / length };
  const center = { x: origin.x + normal.x * ahead, y: origin.y + normal.y * ahead, z: origin.z + normal.z * ahead };
  return { center, normal, radius };
}
