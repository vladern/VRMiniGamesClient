import { bossSpec } from '../ablast-bosses';
import type { AblastEnemy, AblastEnemyType, AblastEvent, Vec3 } from '../ablast.types';
import type { AblastWorld } from './ablast-world';
import { aimFrame, pushEnemyBullet } from './enemy-fire';

const SPIDERS: ReadonlySet<AblastEnemyType> = new Set(['hopper', 'weaver', 'bomb', 'spitter', 'nurse']);
const LEAP_SPEED = 5;
const LEAP_FALL = 5;
const MARCH_SPEED = 2.3;
/** How far behind the head a pair of weavers goes before it leaves. */
const MARCH_PAST = 1.5;
const BOMB_SPEED = 2.3;
const SPIT_SPEED = 4.8;
/** Then it leaps, so that they never fill the field. */
const MAX_SPITS = 3;
const HEAL_PER_S = 1.6;
const NURSE_REACH = 2.2;

export function isSpider(type: AblastEnemyType): boolean {
  return SPIDERS.has(type);
}

/** What a spider does before its attack run: wait on its thread, spit or heal. A nurse out of medicine leaps. */
export function updateSpider(world: AblastWorld, spider: AblastEnemy, dt: number, events: AblastEvent[]): void {
  if (spider.type === 'nurse' && spider.shootTimer > 0) return heal(world, spider, dt);
  if (spider.type === 'weaver' && !partnerOf(world, spider)) spider.linkTo = undefined;
  if (spider.shootTimer > 0) return;
  if (spider.type === 'spitter' && (spider.spits ?? 0) < MAX_SPITS) spit(world, spider, events);
  else if (spider.type === 'bomb') startRun(world, spider, events);
  else startAttack(world, spider, events);
}

/** What changes during the run: bombs follow the head, and a weaver that lost its partner leaps. */
export function steerSpider(world: AblastWorld, spider: AblastEnemy, dt: number, events: AblastEvent[]): void {
  if (spider.type === 'bomb') {
    const { f } = aimFrame(world, spider);
    const turn = Math.min(1, dt * 2.5);
    const speed = BOMB_SPEED * world.wave.shotSpeed;
    const v = spider.dive!;
    for (const axis of ['x', 'y', 'z'] as const) v[axis] += (f[axis] * speed - v[axis]) * turn;
  } else if (spider.type === 'weaver' && spider.linkTo !== undefined && !partnerOf(world, spider)) {
    spider.linkTo = undefined;
    leap(world, spider, events);
  }
}

export function partnerOf(world: AblastWorld, { linkTo }: AblastEnemy): AblastEnemy | undefined {
  return linkTo === undefined ? undefined : world.state.enemies.find(({ id }) => id === linkTo);
}

function startAttack(world: AblastWorld, spider: AblastEnemy, events: AblastEvent[]): void {
  const partner = partnerOf(world, spider);
  if (partner) march(world, spider, partner);
  else leap(world, spider, events);
}

/** An arc that comes down on the head. */
function leap(world: AblastWorld, spider: AblastEnemy, events: AblastEvent[]): void {
  const { f, len } = aimFrame(world, spider);
  const speed = LEAP_SPEED * world.wave.shotSpeed;
  spider.fall = LEAP_FALL;
  spider.shootTimer = len / speed + 0.5;
  run(spider, { x: f.x * speed, y: f.y * speed + (LEAP_FALL * len) / speed / 2, z: f.z * speed });
  events.push({ type: 'dive', enemyType: spider.type });
}

/** Side by side with the thread between them, at the height the head has now: ducking under it works. */
function march(world: AblastWorld, a: AblastEnemy, b: AblastEnemy): void {
  const head = world.headPoint();
  const to = { x: head.x - (a.x + b.x) / 2, z: head.z - (a.z + b.z) / 2 };
  const far = Math.hypot(to.x, to.z) || 1;
  const speed = MARCH_SPEED * world.wave.shotSpeed;
  for (const spider of [a, b]) {
    spider.shootTimer = (far + MARCH_PAST) / speed;
    run(spider, { x: (to.x / far) * speed, y: ((head.y - spider.y) * speed) / far, z: (to.z / far) * speed });
  }
}

function startRun(world: AblastWorld, bomb: AblastEnemy, events: AblastEvent[]): void {
  const { f, len } = aimFrame(world, bomb);
  const speed = BOMB_SPEED * world.wave.shotSpeed;
  bomb.shootTimer = len / speed + 3;
  run(bomb, { x: f.x * speed, y: f.y * speed, z: f.z * speed });
  events.push({ type: 'dive', enemyType: bomb.type });
}

function run(spider: AblastEnemy, velocity: Vec3): void {
  spider.dive = velocity;
  spider.isCharging = true;
}

function spit(world: AblastWorld, spider: AblastEnemy, events: AblastEvent[]): void {
  const { f } = aimFrame(world, spider);
  pushEnemyBullet(world, spider, f, SPIT_SPEED * world.wave.shotSpeed, { color: '#dff4ff', web: true, pattern: true });
  spider.spits = (spider.spits ?? 0) + 1;
  spider.shootTimer = spider.shootInterval;
  spider.isCharging = false;
  events.push({ type: 'enemy-shoot', enemyType: spider.type });
}

/** Gives life back to the mother, but never enough to return to an earlier phase. */
function heal(world: AblastWorld, nurse: AblastEnemy, dt: number): void {
  const mother = world.state.enemies.find(({ id }) => id === nurse.orbitOf);
  const spec = mother && bossSpec(mother.type);
  if (!mother || !spec) return;
  if (Math.hypot(mother.x - nurse.x, mother.y - nurse.y, mother.z - nurse.z) > NURSE_REACH) return;
  const phase = mother.bossPhase ?? 0;
  const ceiling = mother.maxHp * (phase > 0 ? spec.thresholds[phase - 1] : 1);
  if (mother.hp < ceiling) mother.hp = Math.min(ceiling, mother.hp + HEAL_PER_S * dt);
}
