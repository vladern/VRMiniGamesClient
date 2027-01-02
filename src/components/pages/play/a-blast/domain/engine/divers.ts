import { DIVE_SPEED } from '../ablast.constants';
import type { AblastEnemy, AblastEnemyType, AblastEvent } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { aimFrame } from './enemy-fire';
import { isSpider } from './spiders';

const CONTACTS: ReadonlySet<AblastEnemyType> = new Set(['weaver', 'bomb', 'web']);

export function startDive(world: AblastWorld, diver: AblastEnemy, events: AblastEvent[]): void {
  const { f } = aimFrame(world, diver);
  const speed = DIVE_SPEED * world.wave.shotSpeed;
  diver.dive = { x: f.x * speed, y: f.y * speed, z: f.z * speed };
  diver.isCharging = true;
  diver.shootTimer = 2.4;
  events.push({ type: 'dive', enemyType: 'diver' });
}

export function flyDiver(diver: AblastEnemy, dt: number): void {
  const v = diver.dive!;
  v.y -= (diver.fall ?? 0) * dt;
  diver.x += v.x * dt;
  diver.y += v.y * dt;
  diver.z += v.z * dt;
  diver.vx = v.x;
  diver.vy = v.y;
  diver.shootTimer -= dt;
  if (diver.hitFlash > 0) diver.hitFlash = Math.max(0, diver.hitFlash - dt);
}

/** Divers that reach the head hurt it; the ones that flew past leave the wave without points. */
export function resolveDivers(world: AblastWorld, events: AblastEvent[]): void {
  const head = world.headPoint();
  for (let i = world.state.enemies.length - 1; i >= 0; i--) {
    const e = world.state.enemies[i];
    // The spiders below have their own rules, in ./spider-contact.
    if (!e.dive || CONTACTS.has(e.type)) continue;
    const hit = Math.hypot(e.x - head.x, e.y - head.y, e.z - head.z) <= 0.75;
    if (!hit && e.shootTimer > 0) continue;
    world.state.enemies.splice(i, 1);
    world.state.waveEnemiesLeft = Math.max(0, world.state.waveEnemiesLeft - 1);
    if (!hit) continue;
    world.explode(e, e.color, 0.4, isSpider(e.type) ? 0.4 : 0.8);
    world.hurtPlayer({ x: e.x - e.dive.x * 0.25, y: e.y - e.dive.y * 0.25, z: e.z - e.dive.z * 0.25 }, events);
  }
}
