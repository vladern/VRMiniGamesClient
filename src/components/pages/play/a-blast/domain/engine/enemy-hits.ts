import { bossPhase, bossSpec, isBossType } from '../ablast-bosses';
import { FINALE_S } from '../ablast.constants';
import type { AblastBullet, AblastEnemy, AblastEvent } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { endBossFight } from './boss-fight';
import { spawnShieldNodes } from './enemy-spawner';
import { maybeDropPickup } from './pickups';
import { sweptDistance } from './swept-distance';

/** Player bullets against enemies. Returns true when the last boss died and the finale starts. */
export function hitEnemies(world: AblastWorld, dt: number, events: AblastEvent[]): boolean {
  const { bullets, enemies } = world.state;
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    if (!bullet || !bullet.fromPlayer) continue;
    for (let k = enemies.length - 1; k >= 0; k--) {
      const enemy = enemies[k];
      if (sweptDistance(bullet, enemy, dt) > bullet.radius + enemy.radius) continue;
      if (bullet.pierce) {
        if (bullet.pierced?.includes(enemy.id)) continue;
        (bullet.pierced ??= []).push(enemy.id);
      } else {
        bullets.splice(i, 1);
      }
      if (enemy.invulnerable) {
        deflect(world, bullet, enemy, events);
        break;
      }
      damage(world, bullet, enemy, events);
      if (enemy.hp > 0) {
        events.push({ type: 'enemy-hit' });
      } else if (kill(world, enemy, k, events)) {
        return true;
      }
      if (!bullet.pierce || isBossType(enemy.type)) break;
    }
  }
  return false;
}

/** Shield up: the bolt splashes on the hull, whatever weapon fired it. */
function deflect(world: AblastWorld, bullet: AblastBullet, enemy: AblastEnemy, events: AblastEvent[]): void {
  const index = world.state.bullets.indexOf(bullet);
  if (index >= 0) world.state.bullets.splice(index, 1);
  world.explode(bullet, '#9b5de5', 0.25, 0.35);
  events.push({ type: 'boss-deflect', enemyType: enemy.type });
}

function damage(world: AblastWorld, bullet: AblastBullet, enemy: AblastEnemy, events: AblastEvent[]): void {
  world.state.shotsHit++;
  enemy.hp -= bullet.damage ?? 1;
  enemy.hitFlash = 0.15;
  const boss = bossSpec(enemy.type);
  if (!boss || enemy.hp <= 0) return;
  const phase = bossPhase(boss, enemy.hp / enemy.maxHp);
  if (phase <= (enemy.bossPhase ?? 0)) return;
  enemy.bossPhase = phase;
  enemy.attackIndex = 0;
  enemy.volley = 0;
  enemy.shootTimer = 1.4;
  if (boss.nodes) spawnShieldNodes(world, enemy, boss.nodes);
  events.push({ type: 'boss-phase', enemyType: enemy.type });
}

/** Removes the enemy and scores it. Returns true when it was the last boss of the run. */
function kill(world: AblastWorld, enemy: AblastEnemy, index: number, events: AblastEvent[]): boolean {
  const { state } = world;
  const isBoss = isBossType(enemy.type);
  state.enemies.splice(index, 1);
  state.enemiesKilled++;
  state.waveEnemiesLeft = Math.max(0, state.waveEnemiesLeft - 1);
  world.waveKills++;
  maybeDropPickup(world, enemy);
  state.combo++;
  const mult = 1 + Math.min(state.combo - 1, 4) * 0.25;
  state.score += Math.round(enemy.points * mult);
  world.explode(enemy, enemy.color, 0.55, isBoss ? 2.6 : enemy.type === 'node' ? 0.7 : 1.15);
  events.push({ type: 'enemy-kill', enemyType: enemy.type });
  if (!isBoss) return false;
  endBossFight(world, enemy);
  events.push({ type: 'boss-kill', enemyType: enemy.type });
  if (state.wave < state.maxWaves) return false;
  world.finaleTimer = FINALE_S;
  state.pickups = [];
  events.push({ type: 'finale' });
  return true;
}
