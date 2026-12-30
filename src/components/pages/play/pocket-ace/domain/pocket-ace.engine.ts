import {
  ARENA_CENTER,
  ARENA_R,
  ARRIVAL_S,
  BANNER_S,
  BOMB_KILL_HP,
  BOMB_MIN_MULTIPLIER,
  BOMB_R,
  BULLET_PACE,
  BOSS_PARTS,
  COUNT_S,
  DEFAULT_HEAD,
  DEFAULT_SHIP,
  ENEMY_STATS,
  HITBOX_R,
  HIT_CLEAR_R,
  HIT_FLASH_S,
  INVULNERABLE_S,
  LASER_R,
  MAX_BULLETS,
  MAX_MINES,
  MAX_MULTIPLIER,
  MIN_BIRTH_R,
  OVERDRIVE_BOSS_DPS,
  OVERDRIVE_CHARGES,
  OVERDRIVE_DPS,
  OVERDRIVE_LENGTH,
  OVERDRIVE_S,
  OVERDRIVE_WIDTH,
  PICKUP_CHANCE,
  POINTS_BOSS,
  POINTS_GRAZE,
  RESUME_SAFE_S,
  SHOT_DAMAGE,
  SHOT_EVERY_S,
  SHOT_LIFE_S,
  SHOT_SPEED,
  SLOW_RATE,
  SLOW_S,
  START_SHIELDS,
} from './pocket-ace.constants';
import { CAMPAIGN, SECTOR_WAVES } from './pocket-ace-waves.constants';
import type { EnemyKind, PocketAceEnemy, PocketAceEvent, PocketAceState, RunMode, Vec3, WaveSpec } from './pocket-ace.types';
import { arcadeWave } from './engine/arcade-waves';
import type { BulletLaunch } from './engine/bullet-patterns.types';
import { distanceToSegment, sweptDistance } from './engine/collisions';
import { stepEnemy } from './engine/enemy-brains';
import { orbitOwner } from './engine/flight';
import { isBoss } from './engine/is-boss';
import { lasersOf } from './engine/lasers';
import { moveBullets } from './engine/move-bullets';
import { movePickups } from './engine/move-pickups';
import { newEnemy } from './engine/new-enemy';
import { seededRandom } from './engine/rng';
import { freshRun } from './engine/run-state';
import { BOSS_START, spawnPoint } from './engine/spawn-points';
import { add, copy, distance, normalize, scale } from './engine/vec';
import { countWave } from './engine/wave-count';
import { waveQueue } from './engine/wave-queue';
import type { QueuedSpawn } from './engine/wave-queue.types';

/** Pocket Ace rules: a ship in the hand that fires by itself, waves of enemies and bosses. Pure TypeScript. */
export class PocketAceEngine {
  private state: PocketAceState;
  private readonly rng: () => number;
  private nextId = 1;
  private clockS = 0;
  private shotS = 0;
  /** Seconds left of the count between waves; null while a wave is on. */
  private countS: number | null = null;
  private queue: QueuedSpawn[] = [];
  /** Where the ship's core was one step ago, to catch bullets it swept through. */
  private lastShip: Vec3 = copy(DEFAULT_SHIP);

  constructor(
    seed = 1,
    private readonly waves: readonly WaveSpec[] = CAMPAIGN
  ) {
    this.rng = seededRandom(seed);
    this.state = freshRun('menu', 'campaign', this.waves.length);
  }

  getState(): PocketAceState {
    return this.state;
  }

  /** Starts a run, from any sector in the campaign. The score always starts at zero. */
  startGame(mode: RunMode = 'campaign', sector = 0): PocketAceEvent[] {
    const { ship, head } = this.state;
    this.state = { ...freshRun('playing', mode, mode === 'arcade' ? Infinity : this.waves.length), ship, head };
    this.clockS = 0;
    this.shotS = 0;
    this.countS = null;
    this.lastShip = copy(ship.pos);
    return this.startWave(mode === 'arcade' ? 0 : sector * SECTOR_WAVES);
  }

  /** Goes on after a pause, with a moment to get ready. */
  resume(): void {
    this.lastShip = copy(this.state.ship.pos);
    this.state.invulnerableS = Math.max(this.state.invulnerableS, RESUME_SAFE_S);
  }

  /** Leaves the run and goes back to the menu. */
  quit(): void {
    const { ship, head } = this.state;
    this.state = { ...freshRun('menu', 'campaign', this.waves.length), ship, head };
  }

  /** Where the ship is now. `dir` is where its nose points, `up` where its roof does. */
  setShip(pos: Vec3, dir: Vec3, up?: Vec3): void {
    this.state.ship = { pos: copy(pos), dir: normalize(dir), up: up && normalize(up) };
  }

  setHead(pos: Vec3 | null): void {
    this.state.head = pos ? copy(pos) : copy(DEFAULT_HEAD);
  }

  /** The special attack of each mode: the overdrive beam, or the bomb in Arcade. */
  special(): PocketAceEvent[] {
    if (this.state.status !== 'playing') return [];
    return this.state.mode === 'arcade' ? this.bomb() : this.overdrive();
  }

  /** How fast the game runs now: slower for a moment when a boss dies or the run is lost. */
  timeScale(): number {
    return this.state.slowS > 0 ? SLOW_RATE : 1;
  }

  /** Moves the game `realDt` seconds, or less in slow motion. */
  step(realDt: number): PocketAceEvent[] {
    const s = this.state;
    const dt = realDt * this.timeScale();
    s.slowS = Math.max(0, s.slowS - realDt);
    if (s.status !== 'playing') return [];
    const events: PocketAceEvent[] = [];
    this.clockS += dt;
    s.bannerS = Math.max(0, s.bannerS - dt);
    s.invulnerableS = Math.max(0, s.invulnerableS - dt);
    if (this.countS === null && s.bannerS === 0) s.waveS += dt;

    this.announce(events);
    this.bringIn(dt);
    this.fireShip(dt, events);
    this.moveEnemies(dt, events);
    this.moveShots(dt, events);
    this.burnOverdrive(dt, events);
    this.touchBullets(dt, events);
    this.touchEnemies(events);
    this.touchLasers(events);
    for (const at of movePickups(s, dt)) this.collect(at, events);
    this.lastShip = copy(s.ship.pos);
    if (s.status === 'playing') this.runWave(dt, events);
    return events;
  }

  // Waves

  private startWave(index: number): PocketAceEvent[] {
    const s = this.state;
    const wave = s.mode === 'arcade' ? arcadeWave(index, this.rng) : this.waves[index];
    s.wave = index;
    s.sector = wave.sector ?? 0;
    s.waveInSector = (index % SECTOR_WAVES) + 1;
    s.boss = wave.boss ?? null;
    s.pace = wave.pace ?? 1;
    s.banner = wave.name;
    s.bannerS = BANNER_S;
    s.waveS = 0;
    s.waveDamaged = false;
    s.waveStartScore = s.score;
    s.waveGrazes = 0;
    this.countS = null;
    this.queue = waveQueue(wave, this.clockS + BANNER_S);
    s.pending = this.queue.length;
    return [{ type: 'wave-start' }];
  }

  /** Shows where the next enemies will come in, a moment before they do. */
  private announce(events: PocketAceEvent[]): void {
    while (this.queue.length > 0 && this.queue[0].atS - ARRIVAL_S <= this.clockS) {
      const { kind, atS } = this.queue[0];
      const pos = isBoss(kind) ? copy(BOSS_START) : spawnPoint(this.rng);
      this.state.arrivals.push({ id: this.nextId++, kind, pos, inS: atS - this.clockS });
      events.push({ type: 'arrival', at: copy(pos), kind });
      this.queue.shift();
    }
  }

  private bringIn(dt: number): void {
    const s = this.state;
    s.arrivals = s.arrivals.filter((arrival) => {
      arrival.inS -= dt;
      if (arrival.inS > 0) return true;
      this.spawn(arrival.kind, arrival.pos);
      return false;
    });
    s.pending = this.queue.length + s.arrivals.length;
  }

  private spawn(kind: EnemyKind, pos: Vec3): void {
    const { enemies } = this.state;
    const enemy = newEnemy(this.nextId++, kind, pos, isBoss(kind), this.rng);
    enemies.push(enemy);
    const parts = isBoss(kind) ? BOSS_PARTS[kind] : null;
    for (let i = 0; parts && i < parts.count; i++) {
      const part = newEnemy(this.nextId++, parts.kind, pos, false, this.rng);
      part.ownerId = enemy.id;
      part.orbit = (i * Math.PI * 2) / parts.count;
      enemies.push(part);
    }
  }

  /** Counts the points when the wave is over, and then starts the next one. */
  private runWave(dt: number, events: PocketAceEvent[]): void {
    const s = this.state;
    if (this.countS !== null) {
      this.countS -= dt;
      if (this.countS <= 0) events.push(...this.startWave(s.wave + 1));
      return;
    }
    if (s.pending > 0 || s.enemies.length > 0) return;
    s.banner = countWave(s);
    s.bannerS = COUNT_S;
    events.push({ type: 'wave-clear' });
    if (s.wave + 1 < s.waveCount) {
      this.countS = COUNT_S;
      return;
    }
    s.status = 'victory';
    events.push({ type: 'victory' });
  }

  // Ship

  private fireShip(dt: number, events: PocketAceEvent[]): void {
    const s = this.state;
    this.shotS -= dt;
    if (this.shotS > 0) return;
    this.shotS = SHOT_EVERY_S;
    const { pos, dir } = s.ship;
    s.shots.push({ id: this.nextId++, pos: add(pos, scale(dir, 0.05)), vel: scale(dir, SHOT_SPEED), ageS: 0 });
    events.push({ type: 'shot', at: copy(pos) });
  }

  private moveShots(dt: number, events: PocketAceEvent[]): void {
    const s = this.state;
    s.shots = s.shots.filter((shot) => {
      shot.ageS += dt;
      shot.pos = add(shot.pos, scale(shot.vel, dt));
      if (shot.ageS > SHOT_LIFE_S) return false;
      const touched = s.enemies.filter((e) => sweptDistance(e.pos, shot.pos, shot.vel, dt) < e.radius);
      // Pods and plates cross in front of their boss, so they stop the shot first.
      const target = touched.find((e) => e.ownerId !== null) ?? touched[0];
      if (!target) return true;
      if (target.isShielded) events.push({ type: 'shield-hit', at: copy(shot.pos), kind: target.kind });
      else this.damage(target, SHOT_DAMAGE, events);
      return false;
    });
  }

  private overdrive(): PocketAceEvent[] {
    const s = this.state;
    if (s.charges < OVERDRIVE_CHARGES) return [];
    s.charges = 0;
    s.overdriveS = OVERDRIVE_S;
    return [{ type: 'overdrive', at: copy(s.ship.pos) }];
  }

  /** Clears the bullets around the ship and the weak enemies, at the price of the multiplier. */
  private bomb(): PocketAceEvent[] {
    const s = this.state;
    if (s.multiplier < BOMB_MIN_MULTIPLIER) return [];
    const events: PocketAceEvent[] = [{ type: 'bomb', at: copy(s.ship.pos) }];
    s.bullets = s.bullets.filter((b) => distance(b.pos, s.ship.pos) > BOMB_R);
    for (const enemy of s.enemies.filter((e) => e.maxHp <= BOMB_KILL_HP)) this.damage(enemy, enemy.maxHp, events);
    s.multiplier = 1;
    return events;
  }

  private burnOverdrive(dt: number, events: PocketAceEvent[]): void {
    const s = this.state;
    if (s.overdriveS <= 0) return;
    s.overdriveS = Math.max(0, s.overdriveS - dt);
    const start = s.ship.pos;
    const end = add(start, scale(s.ship.dir, OVERDRIVE_LENGTH));
    for (const enemy of [...s.enemies]) {
      // The beam goes through the shield of a Warden, but not through the armor of a boss.
      const isSafe = enemy.isShielded && enemy.kind !== 'warden';
      if (isSafe || distanceToSegment(enemy.pos, start, end) >= enemy.radius + OVERDRIVE_WIDTH) continue;
      this.damage(enemy, (isBoss(enemy.kind) ? OVERDRIVE_BOSS_DPS : OVERDRIVE_DPS) * dt, events);
    }
    // The beam also burns away the bullets it crosses.
    s.bullets = s.bullets.filter((b) => distanceToSegment(b.pos, start, end) > OVERDRIVE_WIDTH + b.radius);
  }

  private collect(at: Vec3, events: PocketAceEvent[]): void {
    const s = this.state;
    if (s.mode === 'arcade') s.multiplier = Math.min(MAX_MULTIPLIER, s.multiplier + 1);
    else s.charges = Math.min(OVERDRIVE_CHARGES, s.charges + 1);
    events.push({ type: 'pickup', at });
  }

  private damage(enemy: PocketAceEnemy, amount: number, events: PocketAceEvent[]): void {
    const s = this.state;
    if (!s.enemies.includes(enemy)) return;
    enemy.hp -= amount;
    enemy.flashS = HIT_FLASH_S;
    if (enemy.hp > 0) {
      events.push({ type: 'enemy-hit', at: copy(enemy.pos), kind: enemy.kind });
      return;
    }
    if (isBoss(enemy.kind)) {
      this.endBoss(enemy, events);
      return;
    }
    s.enemies = s.enemies.filter((e) => e !== enemy);
    s.score += ENEMY_STATS[enemy.kind].points * s.multiplier;
    events.push({ type: 'enemy-down', at: copy(enemy.pos), kind: enemy.kind });
    if (enemy.kind === 'mine') return;
    const chance = enemy.kind === 'spark' ? PICKUP_CHANCE / 2 : PICKUP_CHANCE;
    if (this.rng() < chance) s.pickups.push({ id: this.nextId++, pos: copy(enemy.pos), ageS: 0 });
  }

  /** The boss takes everything else with it, and gives a shield back. */
  private endBoss(boss: PocketAceEnemy, events: PocketAceEvent[]): void {
    const s = this.state;
    s.score += POINTS_BOSS + s.bullets.length * POINTS_GRAZE;
    s.bullets = [];
    s.lasers = [];
    for (const enemy of s.enemies) enemy.hp = 0;
    s.enemies = [];
    s.shields = Math.min(START_SHIELDS, s.shields + 1);
    s.slowS = SLOW_S;
    events.push({ type: 'boss-down', at: copy(boss.pos), kind: boss.kind });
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
    s.overdriveS = 0;
    s.slowS = SLOW_S;
    events.push({ type: 'gameover' });
  }

  // Enemies and bullets

  private moveEnemies(dt: number, events: PocketAceEvent[]): void {
    const s = this.state;
    const spent = new Set<PocketAceEnemy>();
    for (const enemy of [...s.enemies]) {
      if (enemy.ownerId !== null) continue;
      const parts = s.enemies.filter((e) => e.ownerId === enemy.id);
      const ring = isBoss(enemy.kind) ? BOSS_PARTS[enemy.kind] : null;
      if (ring) for (const part of parts) orbitOwner(part, enemy, ring.ringR, ring.aheadM, dt);
      const view = { ship: s.ship.pos, pace: s.pace, rng: this.rng, parts: parts.map(({ pos }) => pos) };
      const { bullets, spawns, isSpent, isLaserOn } = stepEnemy(enemy, view, dt);
      for (const launch of bullets) this.addBullet(launch);
      for (const { kind, pos } of spawns) if (kind !== 'mine' || this.canLay(pos)) this.spawn(kind, pos);
      if (bullets.length > 0) events.push({ type: 'volley', at: copy(enemy.pos), kind: enemy.kind });
      if (isLaserOn) events.push({ type: 'laser', at: copy(enemy.pos), kind: enemy.kind });
      if (isSpent) spent.add(enemy);
    }
    // A spark that missed flies out of the dome and is gone.
    s.enemies = s.enemies.filter((e) => !spent.has(e) && (e.kind !== 'spark' || distance(e.pos, ARENA_CENTER) < ARENA_R));
    s.lasers = s.enemies.flatMap((e) => lasersOf(e, s.head));
  }

  private canLay(pos: Vec3): boolean {
    const { enemies, ship } = this.state;
    return distance(pos, ship.pos) > MIN_BIRTH_R && enemies.filter((e) => e.kind === 'mine').length < MAX_MINES;
  }

  private addBullet({ pos, vel, radius }: BulletLaunch): void {
    const { bullets, ship, pace } = this.state;
    if (bullets.length >= MAX_BULLETS || distance(pos, ship.pos) < MIN_BIRTH_R) return;
    bullets.push({ id: this.nextId++, pos, vel: scale(vel, pace * BULLET_PACE), radius, ageS: 0, grazed: false });
  }

  private touchBullets(dt: number, events: PocketAceEvent[]): void {
    const s = this.state;
    const { grazes, isHit } = moveBullets(s, this.lastShip, dt);
    for (const at of grazes) {
      s.grazes += 1;
      s.waveGrazes += 1;
      s.score += POINTS_GRAZE * s.multiplier;
      events.push({ type: 'graze', at });
    }
    if (isHit) this.hitShip(events);
  }

  /** A spark or a mine that reaches the core explodes on it. */
  private touchEnemies(events: PocketAceEvent[]): void {
    const s = this.state;
    if (s.status !== 'playing') return;
    const { pos } = s.ship;
    const crash = s.enemies.find((e) => (e.kind === 'spark' || e.kind === 'mine') && distance(e.pos, pos) < e.radius + HITBOX_R);
    if (!crash) return;
    s.enemies = s.enemies.filter((e) => e !== crash);
    if (s.invulnerableS <= 0) this.hitShip(events);
  }

  private touchLasers(events: PocketAceEvent[]): void {
    const s = this.state;
    if (s.status !== 'playing' || s.invulnerableS > 0) return;
    const reach = LASER_R + HITBOX_R;
    if (s.lasers.some(({ from, to, isWarning }) => !isWarning && distanceToSegment(s.ship.pos, from, to) < reach)) this.hitShip(events);
  }
}
