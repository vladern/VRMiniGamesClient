import { isBossType } from '../ablast-bosses';
import type { AblastEnemy, AblastEvent } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { updateBoss } from './boss-fight';
import { flyDiver, startDive } from './divers';
import { fireAimedShot } from './enemy-fire';
import { moveEnemy } from './enemy-motion';
import { isSpider, steerSpider, updateSpider } from './spiders';

/** Moves every enemy and lets it attack. */
export function updateEnemies(world: AblastWorld, dt: number, events: AblastEvent[]): void {
  let enemyShots = world.state.bullets.reduce((n, b) => n + (b.fromPlayer || b.pattern ? 0 : 1), 0);
  let pendingBoss: AblastEnemy | null = null;
  for (const enemy of world.state.enemies) {
    enemy.phase += dt * 1.4;
    if (isSpider(enemy.type) && enemy.dive) steerSpider(world, enemy, dt, events);
    if (enemy.dive) {
      flyDiver(enemy, dt);
      continue;
    }
    moveEnemy(world, enemy, dt);
    if (enemy.type === 'warden') {
      enemy.invulnerable = world.state.enemies.some((e) => e.orbitOf === enemy.id);
    }
    if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);

    // Enemies rising from below the arena do not fire until they reach their lane.
    if (enemy.y < enemy.baseY - 0.6) {
      enemy.isCharging = false;
      continue;
    }
    enemy.shootTimer -= dt;
    enemy.isCharging = enemy.shootTimer <= 0.65 && enemy.shootTimer > 0;
    if (isBossType(enemy.type)) {
      pendingBoss = enemy;
    } else if (isSpider(enemy.type)) {
      updateSpider(world, enemy, dt, events);
    } else if (enemy.type === 'diver') {
      if (enemy.shootTimer <= 0) startDive(world, enemy, events);
    } else if (enemy.shootTimer <= 0 && enemyShots >= world.wave.maxShots) {
      // Fire budget full: keep charging and retry shortly, so the tell stays honest.
      enemy.shootTimer = 0.4;
      enemy.isCharging = true;
    } else if (enemy.shootTimer <= 0) {
      enemyShots++;
      fireAimedShot(world, enemy, events);
    }
  }
  // After the loop because summons add enemies.
  if (pendingBoss) updateBoss(world, pendingBoss, dt, events);
}
