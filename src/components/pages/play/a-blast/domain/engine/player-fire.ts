import { fanDirections, weaponSpec } from '../ablast-weapons';
import type { AblastEvent, Vec3 } from '../ablast.types';
import type { AblastWorld } from './ablast-world';

/** One trigger pull: every bolt of the equipped weapon, or nothing when the direction is null. */
export function firePlayerShot(world: AblastWorld, origin: Vec3, dir: Vec3): AblastEvent[] {
  if (Math.hypot(dir.x, dir.y, dir.z) < 1e-6) return [];
  const w = weaponSpec(world.state.weapon);
  for (const d of fanDirections(dir, w.bolts, w.fanDeg)) {
    world.state.shotsFired++;
    world.state.bullets.push({
      id: world.newId(),
      fromPlayer: true,
      x: origin.x,
      y: origin.y,
      z: origin.z,
      vx: d.x * w.speed,
      vy: d.y * w.speed,
      vz: d.z * w.speed,
      radius: w.radius,
      color: w.color,
      ttl: w.ttl,
      damage: w.damage,
      pierce: w.pierce,
    });
  }
  return [{ type: 'shoot', weapon: w.id }];
}
