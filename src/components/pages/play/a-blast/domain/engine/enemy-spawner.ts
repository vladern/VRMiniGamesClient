import { bossSpec, isBossType } from '../ablast-bosses';
import { waveSpecFor } from '../ablast-waves';
import { ENEMY_CFG, LANES, SUPPLY_EVERY_S } from '../ablast.constants';
import type { AblastEnemy, AblastEnemyType, AblastEvent } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { dropCore } from './pickups';

export function setupWave(world: AblastWorld, wave: number, delay: number): void {
  world.wave = waveSpecFor(wave, world.state.maxWaves);
  world.spawnQueue = [...world.wave.roster];
  world.spawnIndex = 0;
  world.waveKills = 0;
  world.state.waveEnemiesLeft = world.spawnQueue.length;
  world.supplyTimer = 5;
  world.spawnTimer = delay;
  if (delay <= 0) spawnSquad(world, []);
}

export function updateSpawns(world: AblastWorld, dt: number, events: AblastEvent[]): void {
  world.spawnTimer -= dt;
  const alive = world.state.enemies.length;
  // Nearly empty field mid-wave: bring the next squad forward so the action never stops.
  if (alive <= 1 && world.spawnIndex > 0 && world.spawnTimer > 0.35) world.spawnTimer = 0.35;
  if (world.spawnQueue.length > 0 && world.spawnTimer <= 0 && alive < world.wave.field) {
    spawnSquad(world, events);
  }
  // Boss fights have few kills, so cores also arrive on a timer.
  if (world.wave.kind === 'boss' && world.spawnQueue.length === 0) {
    world.supplyTimer -= dt;
    if (world.supplyTimer <= 0) {
      world.supplyTimer = SUPPLY_EVERY_S;
      dropCore(world, { x: world.dropIndex % 2 === 0 ? -5 : 5, y: 2.4, z: -6 });
    }
  }
}

export function spawnSquad(world: AblastWorld, events: AblastEvent[]): void {
  const room = world.wave.field - world.state.enemies.length;
  const n = Math.min(world.wave.squad, room, world.spawnQueue.length);
  for (let k = 0; k < n; k++) {
    const enemy = spawnEnemy(world, world.spawnQueue.shift()!);
    if (isBossType(enemy.type)) events.push({ type: 'boss-intro', enemyType: enemy.type });
  }
  world.spawnTimer = world.wave.squadGap;
}

export function spawnEnemy(world: AblastWorld, type: AblastEnemyType): AblastEnemy {
  const i = world.spawnIndex++;
  const spread = Math.PI * 0.85;
  const angle = -Math.PI / 2 - spread / 2 + LANES[i % LANES.length] * spread;
  const cfg = ENEMY_CFG[type];
  const boss = isBossType(type);
  const dist = boss ? (type === 'hive' ? 9.5 : type === 'brute' ? 8 : 8.5) : 7.5 + (i % 3) * 1.8;
  const x = boss ? 0 : Math.cos(angle) * dist;
  const z = boss ? -dist : Math.sin(angle) * dist;
  const y = boss ? (type === 'hive' ? 2.7 : 2.4) : 1.7 + (i % 3) * 0.75;

  // The first shot comes soon after arriving, staggered inside the squad.
  const interval = cfg.interval / world.wave.fireRate;
  const enemy: AblastEnemy = {
    id: world.newId(),
    type,
    x,
    y: -2.5,
    z,
    vx: 0,
    vy: 0,
    hp: cfg.hp,
    maxHp: cfg.hp,
    radius: cfg.radius,
    points: cfg.points,
    color: cfg.color,
    shootTimer: boss ? 2.2 : interval * (0.35 + (i % 4) * 0.17),
    shootInterval: cfg.interval,
    isCharging: false,
    hitFlash: 0,
    phase: i * 1.1,
    baseX: x,
    baseY: y,
  };
  world.state.enemies.push(enemy);
  if (boss) enemy.invulnerable = true;
  const nodes = bossSpec(type)?.nodes;
  if (nodes) spawnShieldNodes(world, enemy, nodes);
  return enemy;
}

/** Shield nodes orbit the Warden; while any lives the Warden is invulnerable. */
export function spawnShieldNodes(world: AblastWorld, warden: AblastEnemy, count: number): void {
  for (let k = 0; k < count; k++) {
    const cfg = ENEMY_CFG.node;
    const a = (k / count) * Math.PI * 2;
    world.state.enemies.push({
      id: world.newId(),
      type: 'node',
      x: warden.x + Math.cos(a) * 1.9,
      y: warden.y + Math.sin(a) * 1.3,
      z: warden.z + 0.6,
      vx: 0,
      vy: 0,
      hp: cfg.hp,
      maxHp: cfg.hp,
      radius: cfg.radius,
      points: cfg.points,
      color: cfg.color,
      shootTimer: 99,
      shootInterval: 99,
      isCharging: false,
      hitFlash: 0,
      phase: 0,
      baseX: warden.x,
      baseY: warden.y,
      orbitOf: warden.id,
      orbitAngle: a,
    });
    world.state.waveEnemiesLeft++;
  }
}
