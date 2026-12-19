import type { AblastWeaponId, AblastWeaponSpec } from './ablast-weapons.types';
import type { Vec3 } from './ablast.types';
import { WEAPONS } from './ablast-weapons.constants';

export function weaponSpec(id: AblastWeaponId): AblastWeaponSpec {
  return WEAPONS[id] ?? WEAPONS.pulse;
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function normalize(v: Vec3): Vec3 {
  const lenSq = v.x * v.x + v.y * v.y + v.z * v.z;
  if (lenSq < 1e-18) return { x: 0, y: 0, z: -1 };
  const len = Math.sqrt(lenSq);
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

/** `count` unit directions spread evenly over `fanDeg` degrees, in the plane of `dir` and its horizontal right axis. */
export function fanDirections(dir: Vec3, count: number, fanDeg: number): Vec3[] {
  const d = normalize(dir);
  if (count <= 1 || fanDeg <= 0) return [d];
  const c = cross(d, { x: 0, y: 1, z: 0 });
  const right = Math.hypot(c.x, c.y, c.z) < 1e-6 ? { x: 1, y: 0, z: 0 } : normalize(c);
  // Rotate around the local up axis; it is perpendicular to d, so Rodrigues' dot term vanishes.
  const axis = normalize(cross(right, d));
  const axd = cross(axis, d);
  const out: Vec3[] = [];
  for (let i = 0; i < count; i++) {
    const a = ((-fanDeg / 2 + (fanDeg * i) / (count - 1)) * Math.PI) / 180;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const k = dot(axis, d) * (1 - cosA);
    out.push(
      normalize({
        x: d.x * cosA + axd.x * sinA + axis.x * k,
        y: d.y * cosA + axd.y * sinA + axis.y * k,
        z: d.z * cosA + axd.z * sinA + axis.z * k,
      })
    );
  }
  return out;
}
