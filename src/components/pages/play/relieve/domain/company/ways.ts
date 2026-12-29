import type { Point } from '../snacks/snacks.types';
import type { Pose } from './company.types';

const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y + a.z * b.z;

export const angleBetween = (a: Point, b: Point): number => Math.acos(Math.min(1, Math.max(-1, dot(a, b))));

export function unit({ x, y, z }: Point): Point {
  const size = Math.hypot(x, y, z) || 1;
  return { x: x / size, y: y / size, z: z / size };
}

/** The way that is `angle` from `a`, going to `b`. */
export function towards(a: Point, b: Point, angle: number): Point {
  const whole = angleBetween(a, b);
  // Between opposite ways there is no way to choose.
  if (angle <= 0 || Math.sin(whole) < 1e-5) return a;
  const [from, to] = [Math.sin(whole - angle) / Math.sin(whole), Math.sin(angle) / Math.sin(whole)];
  return unit({ x: a.x * from + b.x * to, y: a.y * from + b.y * to, z: a.z * from + b.z * to });
}

/** `turn`, and then the shortest turn that takes `from` to `to`. */
export function tipped(from: Point, to: Point, [a, b, c, d]: Pose['turn']): Pose['turn'] {
  const x = from.y * to.z - from.z * to.y;
  const y = from.z * to.x - from.x * to.z;
  const z = from.x * to.y - from.y * to.x;
  const w = 1 + dot(from, to);
  const size = Math.hypot(x, y, z, w) || 1;
  return [
    (w * a + x * d + y * c - z * b) / size,
    (w * b - x * c + y * d + z * a) / size,
    (w * c + x * b - y * a + z * d) / size,
    (w * d - x * a - y * b - z * c) / size,
  ];
}
