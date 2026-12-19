import type { Vec3 } from '../pocket-ace.types';

/** Small vector helpers; they never change their arguments. */
export const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
export const add = (a: Vec3, b: Vec3): Vec3 => vec(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a: Vec3, b: Vec3): Vec3 => vec(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a: Vec3, k: number): Vec3 => vec(a.x * k, a.y * k, a.z * k);
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const length = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const distance = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const cross = (a: Vec3, b: Vec3): Vec3 => vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const copy = (a: Vec3): Vec3 => vec(a.x, a.y, a.z);

/** Unit vector, or straight ahead (-Z) when `a` has no length. */
export function normalize(a: Vec3): Vec3 {
  const len = length(a);
  return len > 1e-9 ? scale(a, 1 / len) : vec(0, 0, -1);
}

/** Moves `from` towards `to` by the fraction `t`. */
export function lerp(from: Vec3, to: Vec3, t: number): Vec3 {
  return add(from, scale(sub(to, from), t));
}

/** Rotates `v` by `angle` radians around the unit vector `axis` (Rodrigues' formula). */
export function rotateAround(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return add(add(scale(v, cos), scale(cross(axis, v), sin)), scale(axis, dot(axis, v) * (1 - cos)));
}

/** Right and up vectors for someone looking along the unit vector `forward`. */
export function basis(forward: Vec3): { right: Vec3; up: Vec3 } {
  const worldUp = Math.abs(forward.y) > 0.98 ? vec(0, 0, -1) : vec(0, 1, 0);
  const right = normalize(cross(forward, worldUp));
  return { right, up: cross(right, forward) };
}
