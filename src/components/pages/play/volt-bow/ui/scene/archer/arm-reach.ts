import { add, cross, dot, length, scale, sub, unit } from '../../../domain/engine/vec';
import type { Vec3 } from '../../../domain/volt-bow.types';

/** The two halves of an arm. They match UPPER_M and FORE_M in scripts/blender/archer_parts.py. */
const UPPER_M = 0.29;
const FORE_M = 0.27;
export const ARM_M = UPPER_M + FORE_M - 0.01;

/** Where the elbow goes for the hand to be at a place; it bends towards `bend`. The hand must be within `ARM_M`. */
export function elbowAt(shoulder: Vec3, hand: Vec3, bend: Vec3): Vec3 {
  const way = sub(hand, shoulder);
  const far = Math.min(ARM_M, Math.max(0.05, length(way)));
  const ahead = unit(way);
  /** From the shoulder to the point of the straight line that is closest to the elbow. */
  const along = (far * far + UPPER_M ** 2 - FORE_M ** 2) / (2 * far);
  const out = Math.sqrt(Math.max(0, UPPER_M ** 2 - along ** 2));
  const side = sub(bend, scale(ahead, dot(bend, ahead)));
  const across = length(side) > 1e-4 ? unit(side) : unit(cross(ahead, { x: 0, y: 1, z: 0.01 }));
  return add(add(shoulder, scale(ahead, along)), scale(across, out));
}

/** The same place, or the closest one to it that the hand can reach. */
export function withinReach(shoulder: Vec3, hand: Vec3): Vec3 {
  const way = sub(hand, shoulder);
  return length(way) > ARM_M ? add(shoulder, scale(unit(way), ARM_M)) : hand;
}
