import type { Pose } from '../company/company.types';
import type { Point } from './snacks.types';

export const plus = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const times = (a: Point, by: number): Point => ({ x: a.x * by, y: a.y * by, z: a.z * by });
/** Turned by a quaternion. */
export function turned({ x, y, z }: Point, [a, b, c, w]: Pose['turn']): Point {
  const [i, j, k] = [2 * (b * z - c * y), 2 * (c * x - a * z), 2 * (a * y - b * x)];
  return { x: x + w * i + b * k - c * j, y: y + w * j + c * i - a * k, z: z + w * k + a * j - b * i };
}
export const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
