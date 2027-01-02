import { bossPhase, bossSpec, isBossType } from '../ablast-bosses';
import type { AblastBossSpec } from '../ablast-bosses.types';
import { BOMB_BOSS_DAMAGE, BOMB_OPEN_S, BOMB_REACH, FINALE_S } from '../ablast.constants';
import type { AblastBullet, AblastEnemy, AblastEvent } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { closeArmor, isOpen, openArmor } from './boss-armor';
import { endBossFight } from './boss-fight';
import { maybeDropPickup } from './pickups';
import { isSpider } from './spiders';
import { sweptDistance } from './swept-distance';

/** Player bullets against enemies. Returns true when the last boss died and the finale starts. */
export function hitEnemies(world: AblastWorld, dt: number, events: AblastEvent[]): boolean {
  const { bullets, enemies } = world.state;
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    if (!bullet || !bullet.fromPlayer) continue;
    for (let k = enemies.length - 1; k >= 0; k--) {
      const enemy = enemies[k];
      // A bomb may have taken several at once.
      if (!enemy) continue;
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
      world.state.shotsHit++;
      if (damage(world, enemy, bullet.damage ?? 1, events)) return true;
      if (enemy.hp > 0) events.push({ type: 'enemy-hit' });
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

/** Takes life away, and the enemy out of the game when none is left. Returns true when it was the last boss of the run. */
export function damage(world: AblastWorld, enemy: AblastEnemy, amount: number, events: AblastEvent[]): boolean {
  enemy.hp -= amount;
  enemy.hitFlash = 0.15;
  if (enemy.hp <= 0) return kill(world, enemy, events);
  const boss = bossSpec(enemy.type);
  if (boss) angerBoss(world, enemy, boss, events);
  if (isOpen(enemy) && enemy.hp <= enemy.closeAt!) closeArmor(world, enemy, events);
  return false;
}

/** A boss that lost enough life starts its next phase. */
function angerBoss(world: AblastWorld, enemy: AblastEnemy, boss: AblastBossSpec, events: AblastEvent[]): void {
  const phase = bossPhase(boss, enemy.hp / enemy.maxHp);
  if (phase <= (enemy.bossPhase ?? 0)) return;
  enemy.bossPhase = phase;
  enemy.attackIndex = 0;
  closeArmor(world, enemy, events);
  events.push({ type: 'boss-phase', enemyType: enemy.type });
}

/** Takes the spiders around it along, and some life from their mother, whose armor it opens. Other bombs go off too. */
function burstBomb(world: AblastWorld, bomb: AblastEnemy, events: AblastEvent[]): boolean {
  world.explode(bomb, '#ffb703', 0.6, BOMB_REACH * 0.8);
  events.push({ type: 'bomb-blast', enemyType: bomb.type });
  for (const near of [...world.state.enemies]) {
    if (!world.state.enemies.includes(near)) continue;
    if (Math.hypot(near.x - bomb.x, near.y - bomb.y, near.z - bomb.z) > BOMB_REACH + near.radius) continue;
    const isMother = isBossType(near.type);
    if (damage(world, near, isMother ? BOMB_BOSS_DAMAGE : near.hp, events)) return true;
    if (isMother && !isOpen(near) && near.hp > 0) openArmor(near, events, BOMB_OPEN_S);
  }
  return false;
}

/** Removes the enemy and scores it. Returns true when it was the last boss of the run. */
export function kill(world: AblastWorld, enemy: AblastEnemy, events: AblastEvent[]): boolean {
  const { state } = world;
  const isBoss = isBossType(enemy.type);
  state.enemies.splice(state.enemies.indexOf(enemy), 1);
  state.enemiesKilled++;
  state.waveEnemiesLeft = Math.max(0, state.waveEnemiesLeft - 1);
  world.waveKills++;
  maybeDropPickup(world, enemy);
  state.combo++;
  const mult = 1 + Math.min(state.combo - 1, 4) * 0.25;
  state.score += Math.round(enemy.points * mult);
  const isSmall = enemy.type === 'node' || enemy.type === 'web' || isSpider(enemy.type);
  world.explode(enemy, enemy.color, 0.55, isBoss ? 2.6 : isSmall ? 0.7 : 1.15);
  events.push({ type: 'enemy-kill', enemyType: enemy.type });
  if (enemy.type === 'bomb') return burstBomb(world, enemy, events);
  if (!isBoss) return false;
  endBossFight(world, enemy);
  events.push({ type: 'boss-kill', enemyType: enemy.type });
  if (state.wave < state.maxWaves) return false;
  world.finaleTimer = FINALE_S;
  state.pickups = [];
  events.push({ type: 'finale' });
  return true;
}
