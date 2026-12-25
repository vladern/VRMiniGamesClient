import type { Vec3 } from '../volt-bow.types';
import { slopeY } from './ground';
import type { Slope, Solid, SolidHit } from './hit-tests.types';
import { add, along, dot, scale, sub, unit } from './vec';

/* How far along the way from `a` to `b`, from 0 to 1, something is hit; null if it is not. */

export function hitSphere(a: Vec3, b: Vec3, center: Vec3, r: number): number | null {
  const way = sub(b, a);
  const from = sub(a, center);
  const inside = dot(from, from) - r * r;
  if (inside <= 0) return 0;
  const long = dot(way, way);
  if (long === 0) return null;
  const half = dot(from, way);
  const root = half * half - long * inside;
  if (root < 0) return null;
  const t = (-half - Math.sqrt(root)) / long;
  return t >= 0 && t <= 1 ? t : null;
}

/** Upright cylinder that stands on `foot`. */
export function hitPost(a: Vec3, b: Vec3, foot: Vec3, r: number, height: number): number | null {
  const flat = (p: Vec3): Vec3 => ({ x: p.x, y: 0, z: p.z });
  const wall = hitSphere(flat(a), flat(b), flat(foot), r);
  const isInHeight = (t: number): boolean => {
    const { y } = along(a, b, t);
    return y >= foot.y && y <= foot.y + height;
  };
  if (wall !== null && isInHeight(wall)) return wall;
  // It can also come in through the top.
  const top = foot.y + height;
  if (a.y <= top || b.y >= top) return null;
  const t = (top - a.y) / (b.y - a.y);
  const at = along(a, b, t);
  return Math.hypot(at.x - foot.x, at.z - foot.z) <= r ? t : null;
}

/** Upright plate that faces +Z, hit from its front only. */
export function hitPlate(a: Vec3, b: Vec3, middle: Vec3, halfWidth: number, halfHeight: number): number | null {
  if (a.z < middle.z || b.z >= middle.z) return null;
  const t = (a.z - middle.z) / (a.z - b.z);
  const at = add(a, scale(sub(b, a), t));
  return Math.abs(at.x - middle.x) <= halfWidth && Math.abs(at.y - middle.y) <= halfHeight ? t : null;
}

/** The side of a box that the way from `a` to `b` goes in through. */
export function hitSolid(a: Vec3, b: Vec3, { min, max }: Solid): SolidHit | null {
  // Most boxes are nowhere near.
  if ((a.x < min.x && b.x < min.x) || (a.x > max.x && b.x > max.x) || (a.z < min.z && b.z < min.z) || (a.z > max.z && b.z > max.z) || (a.y > max.y && b.y > max.y)) return null;
  let enter = -1;
  let leave = 1;
  const normal = { x: 0, y: 0, z: 0 };
  for (const axis of ['x', 'y', 'z'] as const) {
    const way = b[axis] - a[axis];
    if (Math.abs(way) < 1e-9) {
      if (a[axis] < min[axis] || a[axis] > max[axis]) return null;
      continue;
    }
    const near = ((way > 0 ? min : max)[axis] - a[axis]) / way;
    const far = ((way > 0 ? max : min)[axis] - a[axis]) / way;
    leave = Math.min(leave, far);
    if (near <= enter) continue;
    enter = near;
    Object.assign(normal, { x: 0, y: 0, z: 0, [axis]: -Math.sign(way) });
  }
  return enter >= 0 && enter <= leave ? { t: enter, normal } : null;
}

/** The top of a slope, that is thin: under it there is air. */
export function hitSlope(a: Vec3, b: Vec3, slope: Slope): SolidHit | null {
  const over = slopeY(slope, a);
  const under = slopeY(slope, b);
  if (over === null || under === null || a.y < over || b.y >= under) return null;
  const { from, to } = slope;
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  const rise = (to.y - from.y) / long;
  const normal = unit({ x: (-rise * (to.x - from.x)) / long, y: 1, z: (-rise * (to.z - from.z)) / long });
  return { t: (a.y - over) / (a.y - over + under - b.y), normal };
}
