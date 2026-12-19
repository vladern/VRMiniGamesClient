import type { YZ } from './volley-robot-arm.types';

export const angleOf = (v: YZ): number => Math.atan2(v.y, v.z);
export const sub = (a: YZ, b: YZ): YZ => ({ y: a.y - b.y, z: a.z - b.z });
export const len = (v: YZ): number => Math.hypot(v.y, v.z);

export function clampTowards(target: YZ, from: YZ, maxLen: number): YZ {
  const d = sub(target, from);
  const l = len(d);
  if (l <= maxLen || l === 0) return target;
  return { y: from.y + (d.y / l) * maxLen, z: from.z + (d.z / l) * maxLen };
}

export function normalize(a: number): number {
  let x = a;
  while (x > Math.PI) x -= 2 * Math.PI;
  while (x < -Math.PI) x += 2 * Math.PI;
  return x;
}
