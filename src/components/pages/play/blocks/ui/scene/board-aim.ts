import type { Vec3 } from '../../../../../../shared/utils/vr-controller.types';
import { intersectRayWithZPlane } from '../../../../../../shared/utils/vr-controller.helper';
import type { BoardAim } from '../input/beam-grab.types';
import { VR_CELL, WELL_HEIGHT, WELL_WIDTH, WELL_Y, WELL_Z } from './tetris-scene.constants';

/** Where a line in the scene meets the board, in cells. Null when it misses its plane. */
export function boardAim(origin: Vec3, direction: Vec3): BoardAim | null {
  const hit = intersectRayWithZPlane(origin, direction, WELL_Z);
  if (!hit) return null;
  return { x: (hit.x + WELL_WIDTH / 2) / VR_CELL, y: (WELL_Y + WELL_HEIGHT / 2 - hit.y) / VR_CELL };
}
