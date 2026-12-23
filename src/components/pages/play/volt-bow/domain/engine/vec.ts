import type { Vec3 } from '../volt-bow.types';

export const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const length = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b));
export const along = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));

/** The same direction one meter long; -Z when there is none. */
export function unit(a: Vec3): Vec3 {
  const size = length(a);
  return size > 1e-6 ? scale(a, 1 / size) : { x: 0, y: 0, z: -1 };
}

/** Turned around the vertical: +Z goes towards +X. */
export function turned({ x, y, z }: Vec3, yaw: number): Vec3 {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return { x: x * cos + z * sin, y, z: z * cos - x * sin };
}
