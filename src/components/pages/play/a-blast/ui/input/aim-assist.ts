import type { AblastState, Vec3 } from '../../domain/ablast.types';
import type { AimRay } from './aim.types';

type Targets = Pick<AblastState, 'enemies' | 'pickups' | 'bullets'>;

const MIN_DISTANCE = 0.5;
/** How far from its edge a target still attracts the shot, as a factor of its radius. */
const ENEMY_REACH = 1.45;
const PICKUP_REACH = 1.6;
const BULLET_REACH = 1.8;
/** Below this cosine the aim was bent, so there is a target. */
const LOCKED_DOT = 0.99995;

/** Bends the aim to the closest enemy or pickup near the line of fire; enemy shots only when nothing else is there. */
export function assistAim(ray: AimRay, { enemies, pickups, bullets }: Targets): Vec3 {
  const dir = unit(ray.dir);
  const target =
    closestOnLine(ray.origin, dir, [
      ...enemies.map((enemy) => ({ at: enemy, reach: enemy.radius * ENEMY_REACH })),
      ...pickups.map((pickup) => ({ at: pickup, reach: pickup.radius * PICKUP_REACH })),
    ]) ??
    closestOnLine(
      ray.origin,
      dir,
      bullets.filter((b) => !b.fromPlayer).map((b) => ({ at: b, reach: b.radius * BULLET_REACH }))
    );
  return target ? unit(subtract(target, ray.origin)) : dir;
}

export function isOnTarget(ray: AimRay, targets: Targets): boolean {
  return dot(unit(ray.dir), assistAim(ray, targets)) < LOCKED_DOT;
}

function closestOnLine(origin: Vec3, dir: Vec3, targets: { at: Vec3; reach: number }[]): Vec3 | null {
  let best: Vec3 | null = null;
  let bestDistance = Infinity;
  for (const { at, reach } of targets) {
    const toTarget = subtract(at, origin);
    const along = dot(toTarget, dir);
    if (along <= MIN_DISTANCE || along >= bestDistance) continue;
    const aside = Math.hypot(toTarget.x - dir.x * along, toTarget.y - dir.y * along, toTarget.z - dir.z * along);
    if (aside > reach) continue;
    best = at;
    bestDistance = along;
  }
  return best;
}

function subtract(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function unit(v: Vec3): Vec3 {
  const length = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / length, y: v.y / length, z: v.z / length };
}
