import { bossSpec } from '../ablast-bosses';
import type { AblastBossStep } from '../ablast-bosses.types';
import type { AblastEnemy, AblastEnemyType, AblastEvent } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { hasEscort, isOpen, openArmor } from './boss-armor';
import { fireAimedFan, fireRing, fireWall } from './enemy-fire';
import { spawnEnemy } from './enemy-spawner';
import { hatch, throwNet } from './spider-brood';

const WAITING: AblastBossStep = { attack: 'burst', n: 2, gap: 2 };

export function updateBoss(world: AblastWorld, boss: AblastEnemy, dt: number, events: AblastEvent[]): void {
  if ((boss.volley ?? 0) > 0) {
    boss.volleyTimer = (boss.volleyTimer ?? 0) - dt;
    if (boss.volleyTimer <= 0) {
      boss.volleyTimer = 0.2;
      boss.volley = (boss.volley ?? 1) - 1;
      fireAimedFan(world, boss, 1, 0, 7.6);
      events.push({ type: 'enemy-shoot', enemyType: boss.type });
    }
  }
  if (boss.shootTimer > 0) return;
  const spec = bossSpec(boss.type)!;
  const cycle = spec.phases[boss.bossPhase ?? 0];
  const next = cycle[(boss.attackIndex ?? 0) % cycle.length];
  if (!isOpen(boss) && next.attack === 'open' && !(spec.guard === 'brood' && hasEscort(world, boss))) {
    boss.attackIndex = (boss.attackIndex ?? 0) + 1;
    return openArmor(boss, events);
  }
  // Her spiders are still around: she shoots until they are gone.
  const step = isOpen(boss) ? spec.openAttack! : next.attack === 'open' ? WAITING : next;
  if (step === next) boss.attackIndex = (boss.attackIndex ?? 0) + 1;
  boss.shootTimer = step.gap / world.wave.fireRate;
  boss.isCharging = false;
  bossAttack(world, boss, step);
  events.push({ type: 'boss-attack', enemyType: boss.type, attack: step.attack });
  if (step.attack !== 'burst') events.push({ type: 'enemy-shoot', enemyType: boss.type });
}

export function bossAttack(world: AblastWorld, boss: AblastEnemy, step: AblastBossStep): void {
  switch (step.attack) {
    case 'burst':
      boss.volley = step.n;
      boss.volleyTimer = 0;
      break;
    case 'fan':
      fireAimedFan(world, boss, step.n, step.n * 7, 6.4);
      break;
    case 'wall':
      fireWall(world, boss, step.n);
      break;
    case 'ring':
      fireRing(world, boss, step.n);
      break;
    case 'scouts':
      summon(world, boss, 'scout', step.n);
      break;
    case 'divers':
      summon(world, boss, 'diver', step.n);
      break;
    case 'open':
      break;
    case 'net':
      throwNet(world, boss);
      break;
    default:
      // No room for more spiders: she shoots instead of wasting her turn.
      if (!hatch(world, boss, step.attack, step.n)) boss.volley = 3;
  }
}

/** Boss minions: capped so they never bury the fight. */
export function summon(world: AblastWorld, boss: AblastEnemy, type: AblastEnemyType, n: number): void {
  const alive = world.state.enemies.filter((e) => e.orbitOf === boss.id).length;
  for (let k = 0; k < n && alive + k < 4; k++) {
    const side = k % 2 === 0 ? -1 : 1;
    const m = spawnEnemy(world, type);
    m.orbitOf = boss.id;
    m.x = boss.x + side;
    m.y = boss.y;
    m.z = boss.z + 1;
    m.baseX = boss.x * 0.4 + side * (2.6 + k * 0.7);
    m.baseY = 1.7 + (k % 3) * 0.7;
    m.shootTimer = 1.6 + k * 0.5;
    world.state.waveEnemiesLeft++;
  }
}

/** The boss takes everything with it: escort, shots in flight and the rest of the queue. */
export function endBossFight(world: AblastWorld, boss: AblastEnemy): void {
  for (const e of world.state.enemies) world.explode(e, e.color, 0.55, 1);
  world.state.enemies.length = 0;
  world.state.bullets.length = 0;
  world.spawnQueue.length = 0;
  world.state.waveEnemiesLeft = 0;
  world.state.webbed = { left: 0, right: 0, desktop: 0 };
  world.slowTimer = 1.3;
  world.finaleAt = { x: boss.x, y: boss.y, z: boss.z };
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const at = { x: boss.x + Math.cos(a), y: boss.y + Math.sin(a) * 0.8, z: boss.z + 0.4 };
    world.explode(at, k % 2 ? '#ffe66d' : boss.color, 0.7 + k * 0.08, 1.6);
  }
}
