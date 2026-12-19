import type { Vec3 } from './ablast.engine';

export type AblastWeaponId = 'pulse' | 'spread' | 'rapid' | 'rail';

export interface AblastWeaponSpec {
  id: AblastWeaponId;
  label: string;
  cooldown: number;
  bolts: number;
  fanDeg: number;
  damage: number;
  speed: number;
  radius: number;
  pierce: boolean;
  color: string;
  ttl: number;
}

export const WEAPONS: Record<AblastWeaponId, AblastWeaponSpec> = {
  pulse: { id: 'pulse', label: 'PULSE', cooldown: 0.16, bolts: 1, fanDeg: 0, damage: 1, speed: 32, radius: 0.26, pierce: false, color: '#24caff', ttl: 1.6 },
  spread: { id: 'spread', label: 'SPREAD', cooldown: 0.30, bolts: 3, fanDeg: 16, damage: 1, speed: 30, radius: 0.24, pierce: false, color: '#ffb703', ttl: 1.4 },
  rapid: { id: 'rapid', label: 'RAPID', cooldown: 0.08, bolts: 1, fanDeg: 0, damage: 1, speed: 36, radius: 0.2, pierce: false, color: '#ff2e97', ttl: 1.4 },
  rail: { id: 'rail', label: 'RAIL', cooldown: 0.50, bolts: 1, fanDeg: 0, damage: 4, speed: 60, radius: 0.3, pierce: true, color: '#e9e3ff', ttl: 0.9 }
};

export const WEAPON_DURATION_S = 12;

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
