import type { Stance } from '../../domain/room/seat-transform.types';

/** Where the head is and which way it looks, leaving out how much it tilts. */
export function headStance({ position, matrix }: XRRigidTransform): Stance {
  // The third column of the matrix points to the back of the head.
  return { x: position.x, y: position.y, z: position.z, turn: Math.atan2(matrix[8], matrix[10]) };
}
