import { weaponSpec } from '../ablast-weapons';
import { PICKUP_HOVER_DIST, PICKUP_SPEED, PICKUP_TTL_S } from '../ablast.constants';
import type { AblastEnemy, AblastEvent, Vec3 } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { sweptDistance } from './swept-distance';

export function updatePickups(world: AblastWorld, dt: number, events: AblastEvent[]): void {
  const head = world.headPoint();
  for (let i = world.state.pickups.length - 1; i >= 0; i--) {
    const p = world.state.pickups[i];
    p.ttl -= dt;
    // Drift toward a spot in front of the player so it is easy to shoot, then hover.
    const dx = head.x - p.x;
    const dy = head.y + 0.2 - p.y;
    const dz = head.z - p.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > PICKUP_HOVER_DIST) {
      const k = Math.min(1, (PICKUP_SPEED * dt) / dist);
      p.x += dx * k;
      p.y += dy * k;
      p.z += dz * k;
    }
    let taken = false;
    for (let j = world.state.bullets.length - 1; j >= 0; j--) {
      const b = world.state.bullets[j];
      if (!b.fromPlayer) continue;
      if (sweptDistance(b, p, dt) <= b.radius + p.radius) {
        if (!b.pierce) world.state.bullets.splice(j, 1);
        taken = true;
        break;
      }
    }
    if (taken) {
      world.state.pickups.splice(i, 1);
      world.equipWeapon(p.weapon);
      world.explode(p, weaponSpec(p.weapon).color, 0.45, 0.8);
      events.push({ type: 'pickup', weapon: p.weapon });
    } else if (p.ttl <= 0) {
      world.state.pickups.splice(i, 1);
    }
  }
}

export function maybeDropPickup(world: AblastWorld, enemy: AblastEnemy): void {
  if (world.waveKills % world.wave.dropEvery === 0) dropCore(world, enemy);
}

export function dropCore(world: AblastWorld, at: Vec3): void {
  const drops = world.wave.drops;
  if (drops.length === 0 || world.state.pickups.length > 0) return;
  world.state.pickups.push({
    id: world.newId(),
    weapon: drops[world.dropIndex++ % drops.length],
    x: at.x,
    y: Math.max(1.2, at.y),
    z: at.z,
    radius: 0.45,
    ttl: PICKUP_TTL_S,
  });
}
