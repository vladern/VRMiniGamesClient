import type { AblastEvent } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { glueGun } from './glued-guns';
import { sweptDistance } from './swept-distance';

export function moveBullets(world: AblastWorld, dt: number): void {
  const { bullets } = world.state;
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.z += bullet.vz * dt;
    bullet.ttl -= dt;
    if (bullet.ttl <= 0) bullets.splice(i, 1);
  }
}

/** Player bullets shoot enemy bullets down, except those of a boss. */
export function interceptBullets(world: AblastWorld, dt: number, events: AblastEvent[]): void {
  const { bullets } = world.state;
  for (let i = bullets.length - 1; i >= 0; i--) {
    const pb = bullets[i];
    if (!pb || !pb.fromPlayer) continue;
    for (let j = bullets.length - 1; j >= 0; j--) {
      if (i === j) continue;
      const eb = bullets[j];
      if (!eb || eb.fromPlayer || eb.solid) continue;
      if (sweptDistance(pb, eb, dt) > pb.radius + eb.radius) continue;
      world.explode(eb, '#ffe66d', 0.35, 0.65);
      world.state.score += 25;
      events.push({ type: 'bullet-intercept' });
      if (pb.pierce) {
        bullets.splice(j, 1);
        if (j < i) i--;
        continue;
      }
      bullets.splice(Math.max(i, j), 1);
      bullets.splice(Math.min(i, j), 1);
      if (i > j) i--;
      break;
    }
  }
}

/** Enemy bullets that reach the player's head. */
export function hitPlayer(world: AblastWorld, events: AblastEvent[]): void {
  const { bullets } = world.state;
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    if (!bullet || bullet.fromPlayer) continue;
    const head = world.headPoint();
    const dist = Math.hypot(bullet.x - head.x, bullet.y - head.y, bullet.z - head.z);
    if (dist > bullet.radius + 0.45) continue;
    bullets.splice(i, 1);
    const from = { x: bullet.x - bullet.vx * 0.25, y: bullet.y - bullet.vy * 0.25, z: bullet.z - bullet.vz * 0.25 };
    if (bullet.web) glueGun(world, bullet, events);
    else world.hurtPlayer(from, events);
    if (world.state.health <= 0) break;
  }
}
