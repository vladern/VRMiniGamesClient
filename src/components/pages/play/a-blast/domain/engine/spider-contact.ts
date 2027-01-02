import type { AblastEnemy, AblastEvent, Vec3 } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { glueGun } from './glued-guns';
import { partnerOf } from './spiders';

const THREAD_REACH = 0.25;
const BOMB_CONTACT = 1;
const NET_CONTACT = 0.8;

/** Spiders and nets that reach the player, and the ones that went past. They leave without points. */
export function resolveSpiders(world: AblastWorld, events: AblastEvent[]): void {
  for (const enemy of [...world.state.enemies]) {
    if (!enemy.dive || !world.state.enemies.includes(enemy)) continue;
    const hasLeft = enemy.shootTimer <= 0;
    if (enemy.type === 'weaver') {
      const partner = partnerOf(world, enemy);
      // A lone one is leaping, which hurts like any other dive.
      if (partner ? cutsHead(world, enemy, partner) : isAtHead(world, enemy, NET_CONTACT)) {
        hurt(world, enemy, events);
        if (partner) leave(world, partner);
      } else if (hasLeft) {
        leave(world, enemy);
        if (partner) leave(world, partner);
      }
    } else if (enemy.type === 'bomb') {
      if (isAtHead(world, enemy, BOMB_CONTACT)) {
        events.push({ type: 'bomb-blast', enemyType: 'bomb' });
        hurt(world, enemy, events);
      } else if (hasLeft) leave(world, enemy);
    } else if (enemy.type === 'web') {
      if (isAtHead(world, enemy, NET_CONTACT)) {
        glueGun(world, enemy, events);
        leave(world, enemy);
      } else if (hasLeft) leave(world, enemy);
    }
    if (world.state.health <= 0) return;
  }
}

function hurt(world: AblastWorld, enemy: AblastEnemy, events: AblastEvent[]): void {
  const { x, y, z } = enemy.dive!;
  leave(world, enemy);
  // Small: it goes off in the face of the player.
  world.explode(enemy, enemy.color, 0.4, 0.4);
  world.hurtPlayer({ x: enemy.x - x * 0.25, y: enemy.y - y * 0.25, z: enemy.z - z * 0.25 }, events);
}

function leave(world: AblastWorld, enemy: AblastEnemy): void {
  const index = world.state.enemies.indexOf(enemy);
  if (index < 0) return;
  world.state.enemies.splice(index, 1);
  world.state.waveEnemiesLeft = Math.max(0, world.state.waveEnemiesLeft - 1);
}

function isAtHead(world: AblastWorld, at: Vec3, reach: number): boolean {
  const head = world.headPoint();
  return Math.hypot(at.x - head.x, at.y - head.y, at.z - head.z) <= reach;
}

/** Whether the thread between both touches the head. */
function cutsHead(world: AblastWorld, a: Vec3, b: Vec3): boolean {
  const head = world.headPoint();
  const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const along = (head.x - a.x) * ab.x + (head.y - a.y) * ab.y + (head.z - a.z) * ab.z;
  const t = Math.min(1, Math.max(0, along / (ab.x ** 2 + ab.y ** 2 + ab.z ** 2 || 1)));
  return isAtHead(world, { x: a.x + ab.x * t, y: a.y + ab.y * t, z: a.z + ab.z * t }, THREAD_REACH);
}
