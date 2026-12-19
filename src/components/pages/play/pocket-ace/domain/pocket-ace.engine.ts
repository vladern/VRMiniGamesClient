import {
  BANNER_S,
  BULLET_HIT_SCALE,
  BULLET_LIFE_S,
  DEFAULT_HEAD,
  DEFAULT_SHIP,
  ENEMY_STATS,
  GRAZE_R,
  HEAD_CLEAR_R,
  HITBOX_R,
  HIT_CLEAR_R,
  HIT_FLASH_S,
  INVULNERABLE_S,
  ARENA_R,
  OVERDRIVE_CHARGES,
  OVERDRIVE_DPS,
  OVERDRIVE_LENGTH,
  OVERDRIVE_S,
  OVERDRIVE_WIDTH,
  PICKUP_CHANCE,
  PICKUP_COLLECT_R,
  PICKUP_LIFE_S,
  PICKUP_MAGNET_R,
  PICKUP_STOP_R,
  POINTS_BOSS,
  POINTS_CLEAN_WAVE,
  POINTS_GRAZE,
  SHOT_DAMAGE,
  SHOT_EVERY_S,
  SHOT_LIFE_S,
  SHOT_SPEED,
  START_SHIELDS,
  TELEGRAPH_S,
} from './pocket-ace.constants';
import { SECTOR_ONE } from './pocket-ace-waves.constants';
import type {
  EnemyKind,
  PocketAceEnemy,
  PocketAceEvent,
  PocketAceState,
  Vec3,
  WaveSpec,
} from './pocket-ace.types';
import type { BulletLaunch } from './engine/bullet-patterns.types';
import { distanceToSegment, sweptDistance } from './engine/collisions';
import { stepEnemy } from './engine/enemy-brains';
import { seededRandom } from './engine/rng';
import { BOSS_ANCHOR, anchorPoint, spawnPoint } from './engine/spawn-points';
import { add, copy, distance, normalize, scale, sub } from './engine/vec';
import { waveQueue } from './engine/wave-queue';
import type { QueuedSpawn } from './engine/wave-queue.types';

/** Pocket Ace rules: a ship in the hand that fires by itself, waves of enemies and a boss. Pure TypeScript. */
export class PocketAceEngine {
  private state: PocketAceState;
  private readonly rng: () => number;
  private nextId = 1;
  private clockS = 0;
  private shotS = 0;
  private queue: QueuedSpawn[] = [];
  /** Where the ship's core was one step ago, to catch bullets it swept through. */
  private lastShip: Vec3 = copy(DEFAULT_SHIP);

  constructor(
    seed = 1,
    private readonly waves: readonly WaveSpec[] = SECTOR_ONE
  ) {
    this.rng = seededRandom(seed);
    this.state = this.freshState('menu');
  }

  getState(): PocketAceState {
    return this.state;
  }

  startGame(): PocketAceEvent[] {
    this.state = this.freshState('playing');
    this.clockS = 0;
    this.shotS = 0;
    this.lastShip = copy(this.state.ship.pos);
    return this.startWave(0);
  }

  /** Where the ship is now. `dir` is where its nose points, `up` where its roof does. */
  setShip(pos: Vec3, dir: Vec3, up?: Vec3): void {
    this.state.ship = { pos: copy(pos), dir: normalize(dir), up: up && normalize(up) };
  }

  setHead(pos: Vec3 | null): void {
    this.state.head = pos ? copy(pos) : copy(DEFAULT_HEAD);
  }

  /** Fires the overdrive beam when it is fully charged. */
  overdrive(): PocketAceEvent[] {
    const s = this.state;
    if (s.status !== 'playing' || s.charges < OVERDRIVE_CHARGES) return [];
    s.charges = 0;
    s.overdriveS = OVERDRIVE_S;
    return [{ type: 'overdrive', at: copy(s.ship.pos) }];
  }

  step(dt: number): PocketAceEvent[] {
    const s = this.state;
    if (s.status !== 'playing') return [];
    const events: PocketAceEvent[] = [];
    this.clockS += dt;
    s.bannerS = Math.max(0, s.bannerS - dt);
    s.invulnerableS = Math.max(0, s.invulnerableS - dt);

    this.spawnDue();
    this.fireShip(dt);
    this.moveEnemies(dt);
    this.moveShots(dt, events);
    this.burnOverdrive(dt, events);
    this.moveBullets(dt, events);
    this.moveSparksIntoShip(events);
    this.movePickups(dt, events);
    this.lastShip = copy(s.ship.pos);
    if (s.status === 'playing') this.checkWaveEnd(events);
    return events;
  }

  // Waves

  private startWave(index: number): PocketAceEvent[] {
    const s = this.state;
    const wave = this.waves[index];
    s.wave = index;
    s.isBossWave = wave.groups.some((g) => g.kind === 'hive');
    s.banner = wave.name;
    s.bannerS = BANNER_S;
    s.waveDamaged = false;
    this.queue = waveQueue(wave, this.clockS + BANNER_S);
    s.pending = this.queue.length;
    return [{ type: 'wave-start' }];
  }

  private spawnDue(): void {
    while (this.queue.length > 0 && this.queue[0].atS <= this.clockS) {
      const next = this.queue.shift();
      if (next) this.spawn(next.kind);
    }
    this.state.pending = this.queue.length;
  }

  private checkWaveEnd(events: PocketAceEvent[]): void {
    const s = this.state;
    if (s.pending > 0 || s.enemies.length > 0) return;
    if (!s.waveDamaged) s.score += POINTS_CLEAN_WAVE;
    events.push({ type: 'wave-clear' });
    if (s.wave + 1 >= this.waves.length) {
      s.status = 'victory';
      s.banner = 'SECTOR CLEAR';
      events.push({ type: 'victory' });
      return;
    }
    events.push(...this.startWave(s.wave + 1));
  }

  private spawn(kind: EnemyKind, from?: Vec3): void {
    const stats = ENEMY_STATS[kind];
    const pos = from ? copy(from) : kind === 'hive' ? { ...BOSS_ANCHOR, z: -3.6 } : spawnPoint(this.rng);
    this.state.enemies.push({
      id: this.nextId++,
      kind,
      pos,
      vel: { x: 0, y: 0, z: 0 },
      anchor: kind === 'hive' ? copy(BOSS_ANCHOR) : anchorPoint(this.rng),
      hp: stats.hp,
      maxHp: stats.hp,
      radius: stats.radius,
      ageS: 0,
      // A first volley soon after arriving, then the regular rhythm.
      fireS: TELEGRAPH_S + this.rng() * stats.fireEveryS,
      callS: 4,
      spin: this.rng() * Math.PI,
      flashS: 0,
      committed: false,
    });
  }

  // Ship

  private fireShip(dt: number): void {
    const s = this.state;
    this.shotS -= dt;
    if (this.shotS > 0) return;
    this.shotS = SHOT_EVERY_S;
    const { pos, dir } = s.ship;
    s.shots.push({ id: this.nextId++, pos: add(pos, scale(dir, 0.05)), vel: scale(dir, SHOT_SPEED), ageS: 0 });
  }

  private moveShots(dt: number, events: PocketAceEvent[]): void {
    const s = this.state;
    s.shots = s.shots.filter((shot) => {
      shot.ageS += dt;
      shot.pos = add(shot.pos, scale(shot.vel, dt));
      if (shot.ageS > SHOT_LIFE_S) return false;
      const target = s.enemies.find((e) => sweptDistance(e.pos, shot.pos, shot.vel, dt) < e.radius);
      if (!target) return true;
      this.damage(target, SHOT_DAMAGE, events);
      return false;
    });
  }

  private burnOverdrive(dt: number, events: PocketAceEvent[]): void {
    const s = this.state;
    if (s.overdriveS <= 0) return;
    s.overdriveS = Math.max(0, s.overdriveS - dt);
    const start = s.ship.pos;
    const end = add(start, scale(s.ship.dir, OVERDRIVE_LENGTH));
    for (const enemy of [...s.enemies]) {
      if (distanceToSegment(enemy.pos, start, end) < enemy.radius + OVERDRIVE_WIDTH) {
        this.damage(enemy, OVERDRIVE_DPS * dt, events);
      }
    }
    // The beam also burns away the bullets it crosses.
    s.bullets = s.bullets.filter((b) => distanceToSegment(b.pos, start, end) > OVERDRIVE_WIDTH + b.radius);
  }

  private damage(enemy: PocketAceEnemy, amount: number, events: PocketAceEvent[]): void {
    const s = this.state;
    enemy.hp -= amount;
    enemy.flashS = HIT_FLASH_S;
    if (enemy.hp > 0) {
      events.push({ type: 'enemy-hit', at: copy(enemy.pos) });
      return;
    }
    s.enemies = s.enemies.filter((e) => e !== enemy);
    if (enemy.kind === 'hive') {
      s.score += POINTS_BOSS + s.bullets.length * POINTS_GRAZE;
      s.bullets = [];
      events.push({ type: 'boss-down', at: copy(enemy.pos) });
      return;
    }
    s.score += ENEMY_STATS[enemy.kind].points;
    events.push({ type: 'enemy-down', at: copy(enemy.pos) });
    const chance = enemy.kind === 'spark' ? PICKUP_CHANCE / 2 : PICKUP_CHANCE;
    if (this.rng() < chance) s.pickups.push({ id: this.nextId++, pos: copy(enemy.pos), ageS: 0 });
  }

  private hitShip(events: PocketAceEvent[]): void {
    const s = this.state;
    s.shields -= 1;
    s.invulnerableS = INVULNERABLE_S;
    s.waveDamaged = true;
    s.bullets = s.bullets.filter((b) => distance(b.pos, s.ship.pos) > HIT_CLEAR_R);
    events.push({ type: 'ship-hit', at: copy(s.ship.pos) });
    if (s.shields > 0) return;
    s.status = 'gameover';
    s.banner = 'GAME OVER';
    events.push({ type: 'gameover' });
  }

  // Enemies and bullets

  private moveEnemies(dt: number): void {
    const s = this.state;
    for (const enemy of [...s.enemies]) {
      const { bullets, calls } = stepEnemy(enemy, s.ship.pos, dt);
      for (const launch of bullets) this.addBullet(launch);
      for (let i = 0; i < calls; i++) this.spawn('spark', enemy.pos);
    }
    // A spark that missed flies out of the dome and is gone.
    s.enemies = s.enemies.filter((e) => e.kind !== 'spark' || distance(e.pos, s.head) < ARENA_R);
  }

  private addBullet({ pos, vel, radius }: BulletLaunch): void {
    this.state.bullets.push({ id: this.nextId++, pos, vel, radius, ageS: 0, grazed: false });
  }

  private moveBullets(dt: number, events: PocketAceEvent[]): void {
    const s = this.state;
    const kept = [];
    for (const bullet of s.bullets) {
      bullet.ageS += dt;
      bullet.pos = add(bullet.pos, scale(bullet.vel, dt));
      if (bullet.ageS > BULLET_LIFE_S || distance(bullet.pos, s.head) < HEAD_CLEAR_R) continue;
      if (distance(bullet.pos, s.head) > ARENA_R) continue;
      // Measured against the path the core swept this step, so a fast hand cannot pass through a bullet.
      const gap = distanceToSegment(bullet.pos, this.lastShip, s.ship.pos) - bullet.radius * BULLET_HIT_SCALE;
      if (gap < HITBOX_R && s.invulnerableS <= 0) {
        this.hitShip(events);
        if (s.status !== 'playing') return;
        continue;
      }
      if (!bullet.grazed && gap < GRAZE_R) {
        bullet.grazed = true;
        s.grazes += 1;
        s.score += POINTS_GRAZE;
        events.push({ type: 'graze', at: copy(bullet.pos) });
      }
      kept.push(bullet);
    }
    // A hit may have cleared bullets around the ship; keep only those still in the list.
    const alive = new Set(s.bullets.map((b) => b.id));
    s.bullets = kept.filter((b) => alive.has(b.id));
  }

  /** A spark that reaches the core explodes on it. */
  private moveSparksIntoShip(events: PocketAceEvent[]): void {
    const s = this.state;
    if (s.status !== 'playing') return;
    const crash = s.enemies.find((e) => e.kind === 'spark' && distance(e.pos, s.ship.pos) < e.radius + HITBOX_R);
    if (!crash) return;
    s.enemies = s.enemies.filter((e) => e !== crash);
    if (s.invulnerableS <= 0) this.hitShip(events);
  }

  private movePickups(dt: number, events: PocketAceEvent[]): void {
    const s = this.state;
    s.pickups = s.pickups.filter((pickup) => {
      pickup.ageS += dt;
      const toShip = sub(s.ship.pos, pickup.pos);
      const gap = distance(pickup.pos, s.ship.pos);
      // Close to the ship it is pulled in; otherwise it drifts slowly towards the player, but never into the face.
      const pull = gap < PICKUP_MAGNET_R ? 1.5 : 0;
      const float = distance(pickup.pos, s.head) > PICKUP_STOP_R ? 0.15 : 0;
      const drift = pull > 0 ? scale(normalize(toShip), pull) : scale(normalize(sub(s.head, pickup.pos)), float);
      pickup.pos = add(pickup.pos, scale(drift, dt));
      if (gap < PICKUP_COLLECT_R) {
        s.charges = Math.min(OVERDRIVE_CHARGES, s.charges + 1);
        events.push({ type: 'pickup', at: copy(pickup.pos) });
        return false;
      }
      return pickup.ageS < PICKUP_LIFE_S;
    });
  }

  private freshState(status: PocketAceState['status']): PocketAceState {
    return {
      status,
      wave: 0,
      waveCount: this.waves.length,
      isBossWave: false,
      banner: status === 'menu' ? 'POCKET ACE' : '',
      bannerS: 0,
      ship: { pos: copy(DEFAULT_SHIP), dir: { x: 0, y: 0, z: -1 } },
      head: copy(DEFAULT_HEAD),
      shields: START_SHIELDS,
      invulnerableS: 0,
      score: 0,
      grazes: 0,
      charges: 0,
      overdriveS: 0,
      enemies: [],
      bullets: [],
      shots: [],
      pickups: [],
      pending: 0,
      waveDamaged: false,
    };
  }
}
