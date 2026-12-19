import { type AblastBossAttack, type AblastBossStep, bossPhase, bossSpec } from './ablast-bosses';
import { ABLAST_WAVES, type AblastWaveSpec, sectorOf, waveSpecFor } from './ablast-waves';
import { type AblastWeaponId, WEAPON_DURATION_S, fanDirections, weaponSpec } from './ablast-weapons';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type AblastStatus = 'menu' | 'playing' | 'gameover' | 'victory';
export type AblastEnemyType = 'scout' | 'striker' | 'heavy' | 'diver' | 'brute' | 'warden' | 'hive' | 'node';

export function isBossType(type: AblastEnemyType): boolean {
  return bossSpec(type) !== null;
}

export interface AblastEnemy {
  id: number;
  type: AblastEnemyType;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  points: number;
  color: string;
  shootTimer: number;
  shootInterval: number;
  isCharging: boolean;
  hitFlash: number;
  phase: number;
  baseX: number;
  baseY: number;
  /** Boss: takes no damage (Warden while its shield nodes live). */
  invulnerable?: boolean;
  /** Boss: 0-based phase, position in its attack cycle, and shots left in the current burst. */
  bossPhase?: number;
  attackIndex?: number;
  volley?: number;
  volleyTimer?: number;
  /** Diver: velocity once it has started its attack run. */
  dive?: Vec3;
  /** Shield node: id of the boss it orbits, and its slot angle. */
  orbitOf?: number;
  orbitAngle?: number;
}

export interface AblastBullet {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  color: string;
  ttl: number;
  /** Player bolts: damage per hit (default 1). */
  damage?: number;
  /** Player bolts: keep flying after a hit (rail). */
  pierce?: boolean;
  /** Ids of enemies a piercing bolt already damaged. */
  pierced?: number[];
  /** Boss ring shots: do not use up the wave's fire budget. */
  pattern?: boolean;
}

/** Floating weapon core: shoot it to equip its weapon for a while. */
export interface AblastPickup {
  id: number;
  weapon: AblastWeaponId;
  x: number;
  y: number;
  z: number;
  radius: number;
  ttl: number;
}

export interface AblastExplosion {
  id: number;
  x: number;
  y: number;
  z: number;
  color: string;
  age: number;
  maxAge: number;
  scale: number;
}

export interface AblastEvent {
  type:
    | 'shoot'
    | 'enemy-shoot'
    | 'enemy-hit'
    | 'enemy-kill'
    | 'bullet-intercept'
    | 'player-hit'
    | 'wave-clear'
    | 'gameover'
    | 'victory'
    | 'pickup'
    | 'weapon-expire'
    | 'boss-intro'
    | 'boss-attack'
    | 'dive'
    | 'sector-change'
    | 'finale'
    | 'boss-deflect'
    | 'boss-phase'
    | 'boss-kill';
  enemyType?: AblastEnemyType;
  weapon?: AblastWeaponId;
  attack?: AblastBossAttack;
  /** For 'player-hit' / 'gameover': where the shot that hit the player came from (one step back along its path). */
  from?: Vec3;
}

export interface AblastState {
  status: AblastStatus;
  wave: number;
  maxWaves: number;
  score: number;
  combo: number;
  health: number;
  maxHealth: number;
  shotsFired: number;
  shotsHit: number;
  enemiesKilled: number;
  playerX: number;
  playerZ: number;
  hurtFlash: number;
  waveBannerTimer: number;
  /** 0-based sector of the current wave. */
  sector: number;
  /** Seconds played. */
  time: number;
  hitsTaken: number;
  /** Enemies of the current wave not yet destroyed (alive + still to spawn). */
  waveEnemiesLeft: number;
  weapon: AblastWeaponId;
  /** Seconds left on a picked-up weapon (0 for the default pulse). */
  weaponTimer: number;
  pickups: AblastPickup[];
  enemies: AblastEnemy[];
  bullets: AblastBullet[];
  explosions: AblastExplosion[];
}

export class AblastEngine {
  private state: AblastState;
  private readonly arenaRadius: number;
  private nextId = 1;
  private head: Vec3 | null = null;
  private wave: AblastWaveSpec = waveSpecFor(1, ABLAST_WAVES.length);
  private spawnQueue: AblastEnemyType[] = [];
  private spawnTimer = 0;
  private spawnIndex = 0;
  private waveKills = 0;
  private dropIndex = 0;
  private supplyTimer = 0;
  /** Short invulnerability after a hit, so one burst cannot end the run. */
  private graceTimer = 0;
  /** Real seconds of slow motion left after a boss kill. */
  private slowTimer = 0;
  private finaleTimer = 0;
  private fireworkTimer = 0;
  private finaleAt: Vec3 = { x: 0, y: 2.5, z: -9 };

  /** Overrides the player hit/aim point (e.g. real VR headset position). Pass null to use the rig default. */
  setHeadPosition(head: Vec3 | null): void {
    this.head = head;
  }

  private headPoint(): Vec3 {
    return this.head ?? { x: this.state.playerX, y: 1.55, z: this.state.playerZ };
  }

  constructor(options?: { maxWaves?: number; arenaRadius?: number }) {
    this.arenaRadius = options?.arenaRadius ?? 3.2;
    this.state = {
      status: 'menu',
      wave: 0,
      maxWaves: options?.maxWaves ?? ABLAST_WAVES.length,
      score: 0,
      combo: 0,
      health: MAX_SHIELD,
      maxHealth: MAX_SHIELD,
      shotsFired: 0,
      shotsHit: 0,
      enemiesKilled: 0,
      playerX: 0,
      playerZ: 0,
      hurtFlash: 0,
      waveBannerTimer: 0,
      sector: 0,
      time: 0,
      hitsTaken: 0,
      waveEnemiesLeft: 0,
      weapon: 'pulse',
      weaponTimer: 0,
      pickups: [],
      enemies: [],
      bullets: [],
      explosions: [],
    };
  }

  getState(): AblastState {
    return this.state;
  }

  startGame(): void {
    this.state = {
      ...this.state,
      status: 'playing',
      wave: 1,
      health: MAX_SHIELD,
      maxHealth: MAX_SHIELD,
      score: 0,
      combo: 0,
      shotsFired: 0,
      shotsHit: 0,
      enemiesKilled: 0,
      playerX: 0,
      playerZ: 0,
      hurtFlash: 0,
      waveBannerTimer: 2.0,
      sector: 0,
      time: 0,
      hitsTaken: 0,
      waveEnemiesLeft: 0,
      weapon: 'pulse',
      weaponTimer: 0,
      pickups: [],
      enemies: [],
      bullets: [],
      explosions: [],
    };
    this.dropIndex = 0;
    this.graceTimer = 0;
    this.slowTimer = 0;
    this.finaleTimer = 0;
    this.setupWave(1, 0);
  }

  movePlayer(dx: number, dz: number, dt: number): void {
    if (this.state.status !== 'playing') return;
    const clampedDt = Math.min(Math.max(0, dt), 0.05);
    const speed = 3.6 * clampedDt;
    let newX = this.state.playerX + dx * speed;
    let newZ = this.state.playerZ + dz * speed;
    const dist = Math.hypot(newX, newZ);
    if (dist > this.arenaRadius && dist > 0) {
      const scale = this.arenaRadius / dist;
      newX *= scale;
      newZ *= scale;
    }
    this.state.playerX = newX;
    this.state.playerZ = newZ;
  }

  /** Seconds between trigger pulls for the equipped weapon. */
  fireCooldown(): number {
    return weaponSpec(this.state.weapon).cooldown;
  }

  /** Equips a weapon for WEAPON_DURATION_S seconds (pulse is permanent). */
  equipWeapon(weapon: AblastWeaponId): void {
    this.state.weapon = weapon;
    this.state.weaponTimer = weapon === 'pulse' ? 0 : WEAPON_DURATION_S;
  }

  firePlayerShot(origin: Vec3, dir: Vec3): AblastEvent[] {
    if (this.state.status !== 'playing') return [];
    const len = Math.hypot(dir.x, dir.y, dir.z);
    if (len < 1e-6) return [];
    const w = weaponSpec(this.state.weapon);
    for (const d of fanDirections(dir, w.bolts, w.fanDeg)) {
      this.state.shotsFired++;
      this.state.bullets.push({
        id: this.nextId++,
        fromPlayer: true,
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: d.x * w.speed,
        vy: d.y * w.speed,
        vz: d.z * w.speed,
        radius: w.radius,
        color: w.color,
        ttl: w.ttl,
        damage: w.damage,
        pierce: w.pierce,
      });
    }
    return [{ type: 'shoot', weapon: w.id }];
  }

  step(dt: number): AblastEvent[] {
    const events: AblastEvent[] = [];
    const realDt = Math.min(Math.max(0, dt), 0.05);
    if (realDt === 0) return events;
    const stepDt = this.slowTimer > 0 ? realDt * SLOW_MOTION : realDt;
    this.slowTimer = Math.max(0, this.slowTimer - realDt);

    if (this.state.hurtFlash > 0) this.state.hurtFlash = Math.max(0, this.state.hurtFlash - stepDt);
    if (this.state.waveBannerTimer > 0) {
      this.state.waveBannerTimer = Math.max(0, this.state.waveBannerTimer - stepDt);
    }

    for (let i = this.state.explosions.length - 1; i >= 0; i--) {
      const exp = this.state.explosions[i];
      exp.age += stepDt;
      if (exp.age >= exp.maxAge) {
        this.state.explosions.splice(i, 1);
      }
    }

    if (this.state.status === 'victory') this.updateFireworks(stepDt, 0.28, 9);
    if (this.state.status !== 'playing') return events;

    if (this.finaleTimer > 0) {
      this.finaleTimer -= realDt;
      this.updateFireworks(stepDt, 0.07, 2.4);
      if (this.finaleTimer <= 0) {
        this.state.status = 'victory';
        events.push({ type: 'victory' });
      }
      return events;
    }

    this.state.time += stepDt;
    this.graceTimer = Math.max(0, this.graceTimer - stepDt);
    if (this.state.weaponTimer > 0) {
      this.state.weaponTimer = Math.max(0, this.state.weaponTimer - stepDt);
      if (this.state.weaponTimer === 0) {
        this.state.weapon = 'pulse';
        events.push({ type: 'weapon-expire' });
      }
    }
    this.updatePickups(stepDt, events);

    this.updateSpawns(stepDt, events);
    let enemyShots = this.state.bullets.reduce((n, b) => n + (b.fromPlayer || b.pattern ? 0 : 1), 0);

    let pendingBoss: AblastEnemy | null = null;
    for (const enemy of this.state.enemies) {
      enemy.phase += stepDt * 1.4;
      let targetX = enemy.baseX;
      let targetY = enemy.baseY;
      let targetZ = enemy.z;
      let follow = 3.5;
      const parent = enemy.orbitOf !== undefined ? this.state.enemies.find((e) => e.id === enemy.orbitOf) : undefined;
      if (enemy.type === 'node' && parent) {
        const a = (enemy.orbitAngle ?? 0) + enemy.phase * 0.9;
        targetX = parent.x + Math.cos(a) * 1.9;
        targetY = parent.y + Math.sin(a) * 1.3;
        targetZ = parent.z + 0.6;
        follow = 7;
      } else if (enemy.dive) {
        this.flyDiver(enemy, stepDt);
        continue;
      } else if (enemy.type === 'diver') {
        targetX += Math.sin(enemy.phase * 3) * 0.5;
      } else if (enemy.type === 'brute') {
        targetX += Math.sin(enemy.phase * 0.7) * 2.2;
        // Lunges closer between attacks.
        targetZ = -8 + Math.max(0, Math.sin(enemy.phase * 0.55)) * 2.6;
        follow = 2.4;
      } else if (enemy.type === 'warden') {
        targetX += Math.sin(enemy.phase * 0.45) * 2.4;
        targetY += Math.sin(enemy.phase * 0.9) * 0.4;
      } else if (enemy.type === 'hive') {
        targetX += Math.sin(enemy.phase * 0.42) * 3.6;
        targetY += Math.sin(enemy.phase * 0.7) * 0.4;
      } else if (enemy.type === 'scout') {
        targetX += Math.sin(enemy.phase * 1.4) * 0.9;
        targetY += Math.cos(enemy.phase * 1.2) * 0.5;
      } else if (enemy.type === 'striker') {
        targetX += Math.sin(enemy.phase * 2.1) * 1.8;
        targetY += Math.sin(enemy.phase * 1.1) * 0.35;
      } else {
        targetX += Math.sin(enemy.phase * 0.9) * 1.1;
        targetY += Math.cos(enemy.phase * 0.7) * 0.45;
      }

      enemy.vx = (targetX - enemy.x) * follow;
      enemy.vy = (targetY - enemy.y) * follow;
      enemy.x += enemy.vx * stepDt;
      enemy.y += enemy.vy * stepDt;
      enemy.z += (targetZ - enemy.z) * Math.min(1, follow * stepDt);
      if (enemy.type === 'warden') {
        enemy.invulnerable = this.state.enemies.some((e) => e.orbitOf === enemy.id);
      }

      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - stepDt);

      // Enemies rising from below the arena do not fire until they reach their lane.
      if (enemy.y < enemy.baseY - 0.6) {
        enemy.isCharging = false;
        continue;
      }
      enemy.shootTimer -= stepDt;
      enemy.isCharging = enemy.shootTimer <= 0.65 && enemy.shootTimer > 0;
      if (isBossType(enemy.type)) {
        pendingBoss = enemy;
      } else if (enemy.type === 'diver') {
        if (enemy.shootTimer <= 0) this.startDive(enemy, events);
      } else if (enemy.shootTimer <= 0 && enemyShots >= this.wave.maxShots) {
        // Fire budget full: keep charging and retry shortly, so the tell stays honest.
        enemy.shootTimer = 0.4;
        enemy.isCharging = true;
      } else if (enemy.shootTimer <= 0) {
        enemyShots++;
        const target = this.headPoint();
        const dx = target.x - enemy.x;
        const dy = target.y - enemy.y;
        const dz = target.z - enemy.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const speed =
          this.wave.shotSpeed *
          (enemy.type === 'scout' ? 5 : enemy.type === 'striker' ? 6.2 : 7);

        this.state.bullets.push({
          id: this.nextId++,
          fromPlayer: false,
          x: enemy.x,
          y: enemy.y,
          z: enemy.z,
          vx: (dx / dist) * speed,
          vy: (dy / dist) * speed,
          vz: (dz / dist) * speed,
          radius: 0.2,
          color: '#ff4d6d',
          ttl: 3.2,
        });
        enemy.shootTimer = enemy.shootInterval / this.wave.fireRate;
        enemy.isCharging = false;
        events.push({ type: 'enemy-shoot', enemyType: enemy.type });
      }
    }
    // After the loop because summons add enemies.
    if (pendingBoss) this.updateBoss(pendingBoss, stepDt, events);
    this.resolveDivers(events);
    if (this.state.health <= 0) return events;

    for (let i = this.state.bullets.length - 1; i >= 0; i--) {
      const bullet = this.state.bullets[i];
      bullet.x += bullet.vx * stepDt;
      bullet.y += bullet.vy * stepDt;
      bullet.z += bullet.vz * stepDt;
      bullet.ttl -= stepDt;
      if (bullet.ttl <= 0) {
        this.state.bullets.splice(i, 1);
      }
    }

    // Player bullets vs enemy bullets
    for (let i = this.state.bullets.length - 1; i >= 0; i--) {
      const pb = this.state.bullets[i];
      if (!pb || !pb.fromPlayer) continue;
      for (let j = this.state.bullets.length - 1; j >= 0; j--) {
        if (i === j) continue;
        const eb = this.state.bullets[j];
        if (!eb || eb.fromPlayer) continue;
        const dist = sweptDistance(pb, eb, stepDt);
        if (dist <= pb.radius + eb.radius) {
          this.state.explosions.push({
            id: this.nextId++,
            x: eb.x,
            y: eb.y,
            z: eb.z,
            color: '#ffe66d',
            age: 0,
            maxAge: 0.35,
            scale: 0.65,
          });
          if (pb.pierce) {
            this.state.bullets.splice(j, 1);
            if (j < i) i--;
            this.state.score += 25;
            events.push({ type: 'bullet-intercept' });
            continue;
          }
          const hi = Math.max(i, j);
          const lo = Math.min(i, j);
          this.state.bullets.splice(hi, 1);
          this.state.bullets.splice(lo, 1);
          if (i > j) i--;
          this.state.score += 25;
          events.push({ type: 'bullet-intercept' });
          break;
        }
      }
    }

    // Player bullets vs enemies
    for (let i = this.state.bullets.length - 1; i >= 0; i--) {
      const b = this.state.bullets[i];
      if (!b || !b.fromPlayer) continue;
      for (let eIdx = this.state.enemies.length - 1; eIdx >= 0; eIdx--) {
        const enemy = this.state.enemies[eIdx];
        const dist = sweptDistance(b, enemy, stepDt);
        if (dist <= b.radius + enemy.radius) {
          if (b.pierce) {
            if (b.pierced?.includes(enemy.id)) continue;
            (b.pierced ??= []).push(enemy.id);
          } else {
            this.state.bullets.splice(i, 1);
          }
          if (enemy.invulnerable) {
            // Shield up: the bolt splashes on the hull, whatever weapon fired it.
            const bi = this.state.bullets.indexOf(b);
            if (bi >= 0) this.state.bullets.splice(bi, 1);
            this.state.explosions.push({
              id: this.nextId++, x: b.x, y: b.y, z: b.z, color: '#9b5de5', age: 0, maxAge: 0.25, scale: 0.35,
            });
            events.push({ type: 'boss-deflect', enemyType: enemy.type });
            break;
          }
          this.state.shotsHit++;
          enemy.hp -= b.damage ?? 1;
          enemy.hitFlash = 0.15;
          const boss = bossSpec(enemy.type);
          if (boss && enemy.hp > 0 && bossPhase(boss, enemy.hp / enemy.maxHp) > (enemy.bossPhase ?? 0)) {
            enemy.bossPhase = bossPhase(boss, enemy.hp / enemy.maxHp);
            enemy.attackIndex = 0;
            enemy.volley = 0;
            enemy.shootTimer = 1.4;
            if (boss.nodes) this.spawnShieldNodes(enemy, boss.nodes);
            events.push({ type: 'boss-phase', enemyType: enemy.type });
          }
          if (enemy.hp <= 0) {
            this.state.enemies.splice(eIdx, 1);
            this.state.enemiesKilled++;
            this.state.waveEnemiesLeft = Math.max(0, this.state.waveEnemiesLeft - 1);
            this.waveKills++;
            this.maybeDropPickup(enemy);
            this.state.combo++;
            const mult = 1 + Math.min(this.state.combo - 1, 4) * 0.25;
            this.state.score += Math.round(enemy.points * mult);
            this.state.explosions.push({
              id: this.nextId++,
              x: enemy.x,
              y: enemy.y,
              z: enemy.z,
              color: enemy.color,
              age: 0,
              maxAge: 0.55,
              scale: isBossType(enemy.type) ? 2.6 : enemy.type === 'node' ? 0.7 : 1.15,
            });
            events.push({ type: 'enemy-kill', enemyType: enemy.type });
            if (isBossType(enemy.type)) {
              this.endBossFight(enemy);
              events.push({ type: 'boss-kill', enemyType: enemy.type });
              if (this.state.wave >= this.state.maxWaves) {
                this.finaleTimer = FINALE_S;
                this.state.pickups = [];
                events.push({ type: 'finale' });
                return events;
              }
            }
          } else {
            events.push({ type: 'enemy-hit' });
          }
          if (!b.pierce || isBossType(enemy.type)) break;
        }
      }
    }

    // Enemy bullets vs player
    for (let i = this.state.bullets.length - 1; i >= 0; i--) {
      const bullet = this.state.bullets[i];
      if (!bullet || bullet.fromPlayer) continue;
      const head = this.headPoint();
      const dist = Math.hypot(bullet.x - head.x, bullet.y - head.y, bullet.z - head.z);
      if (dist <= bullet.radius + 0.45) {
        this.state.bullets.splice(i, 1);
        const from = { x: bullet.x - bullet.vx * 0.25, y: bullet.y - bullet.vy * 0.25, z: bullet.z - bullet.vz * 0.25 };
        this.hurtPlayer(from, events);
        if (this.state.health <= 0) break;
      }
    }

    if (this.state.enemies.length === 0 && this.spawnQueue.length === 0 && this.state.status === 'playing') {
      if (this.state.wave >= this.state.maxWaves) {
        this.state.status = 'victory';
        events.push({ type: 'victory' });
      } else {
        this.state.health = Math.min(this.state.maxHealth, this.state.health + this.wave.shieldRestore);
        this.state.wave++;
        const sector = sectorOf(this.state.wave);
        const breather = sector !== this.state.sector ? SECTOR_BREATHER_S : BREATHER_S;
        if (sector !== this.state.sector) {
          this.state.sector = sector;
          events.push({ type: 'sector-change' });
        }
        this.state.waveBannerTimer = breather;
        this.setupWave(this.state.wave, breather);
        events.push({ type: 'wave-clear' });
      }
    }

    return events;
  }

  private hurtPlayer(from: Vec3, events: AblastEvent[]): void {
    if (this.graceTimer > 0) return;
    this.graceTimer = HIT_GRACE_S;
    this.state.combo = 0;
    this.state.hitsTaken++;
    this.state.health = Math.max(0, this.state.health - 1);
    this.state.hurtFlash = 0.45;
    if (this.state.health <= 0) {
      this.state.status = 'gameover';
      events.push({ type: 'gameover', from });
    } else {
      events.push({ type: 'player-hit', from });
    }
  }

  private maybeDropPickup(enemy: AblastEnemy): void {
    if (this.waveKills % this.wave.dropEvery === 0) this.dropCore(enemy);
  }

  private dropCore(at: Vec3): void {
    const drops = this.wave.drops;
    if (drops.length === 0 || this.state.pickups.length > 0) return;
    this.state.pickups.push({
      id: this.nextId++,
      weapon: drops[this.dropIndex++ % drops.length],
      x: at.x,
      y: Math.max(1.2, at.y),
      z: at.z,
      radius: 0.45,
      ttl: PICKUP_TTL_S,
    });
  }

  private updateSpawns(dt: number, events: AblastEvent[]): void {
    this.spawnTimer -= dt;
    const alive = this.state.enemies.length;
    // Nearly empty field mid-wave: bring the next squad forward so the action never stops.
    if (alive <= 1 && this.spawnIndex > 0 && this.spawnTimer > 0.35) this.spawnTimer = 0.35;
    if (this.spawnQueue.length > 0 && this.spawnTimer <= 0 && alive < this.wave.field) {
      this.spawnSquad(events);
    }
    // Boss fights have few kills, so cores also arrive on a timer.
    if (this.wave.kind === 'boss' && this.spawnQueue.length === 0) {
      this.supplyTimer -= dt;
      if (this.supplyTimer <= 0) {
        this.supplyTimer = SUPPLY_EVERY_S;
        this.dropCore({ x: this.dropIndex % 2 === 0 ? -5 : 5, y: 2.4, z: -6 });
      }
    }
  }

  private spawnSquad(events: AblastEvent[]): void {
    const room = this.wave.field - this.state.enemies.length;
    const n = Math.min(this.wave.squad, room, this.spawnQueue.length);
    for (let k = 0; k < n; k++) {
      const enemy = this.spawnEnemy(this.spawnQueue.shift()!);
      if (isBossType(enemy.type)) events.push({ type: 'boss-intro', enemyType: enemy.type });
    }
    this.spawnTimer = this.wave.squadGap;
  }

  private startDive(diver: AblastEnemy, events: AblastEvent[]): void {
    const { f } = this.aimFrame(diver);
    const speed = DIVE_SPEED * this.wave.shotSpeed;
    diver.dive = { x: f.x * speed, y: f.y * speed, z: f.z * speed };
    diver.isCharging = true;
    diver.shootTimer = 2.4;
    events.push({ type: 'dive', enemyType: 'diver' });
  }

  private flyDiver(diver: AblastEnemy, dt: number): void {
    const v = diver.dive!;
    diver.x += v.x * dt;
    diver.y += v.y * dt;
    diver.z += v.z * dt;
    diver.vx = v.x;
    diver.vy = v.y;
    diver.shootTimer -= dt;
    if (diver.hitFlash > 0) diver.hitFlash = Math.max(0, diver.hitFlash - dt);
  }

  /** Divers that reach the head hurt it; the ones that flew past leave the wave without points. */
  private resolveDivers(events: AblastEvent[]): void {
    const head = this.headPoint();
    for (let i = this.state.enemies.length - 1; i >= 0; i--) {
      const e = this.state.enemies[i];
      if (!e.dive) continue;
      const hit = Math.hypot(e.x - head.x, e.y - head.y, e.z - head.z) <= 0.75;
      if (!hit && e.shootTimer > 0) continue;
      this.state.enemies.splice(i, 1);
      this.state.waveEnemiesLeft = Math.max(0, this.state.waveEnemiesLeft - 1);
      if (!hit) continue;
      this.explode(e, e.color, 0.4, 0.8);
      this.hurtPlayer({ x: e.x - e.dive.x * 0.25, y: e.y - e.dive.y * 0.25, z: e.z - e.dive.z * 0.25 }, events);
    }
  }

  private updateBoss(boss: AblastEnemy, dt: number, events: AblastEvent[]): void {
    if ((boss.volley ?? 0) > 0) {
      boss.volleyTimer = (boss.volleyTimer ?? 0) - dt;
      if (boss.volleyTimer <= 0) {
        boss.volleyTimer = 0.2;
        boss.volley = (boss.volley ?? 1) - 1;
        this.fireAimedFan(boss, 1, 0, 7.6);
        events.push({ type: 'enemy-shoot', enemyType: boss.type });
      }
    }
    if (boss.shootTimer > 0) return;
    const spec = bossSpec(boss.type)!;
    const cycle = spec.phases[boss.bossPhase ?? 0];
    const step = cycle[(boss.attackIndex ?? 0) % cycle.length];
    boss.attackIndex = (boss.attackIndex ?? 0) + 1;
    boss.shootTimer = step.gap / this.wave.fireRate;
    boss.isCharging = false;
    this.bossAttack(boss, step);
    events.push({ type: 'boss-attack', enemyType: boss.type, attack: step.attack });
    if (step.attack !== 'burst') events.push({ type: 'enemy-shoot', enemyType: boss.type });
  }

  private bossAttack(boss: AblastEnemy, step: AblastBossStep): void {
    switch (step.attack) {
      case 'burst':
        boss.volley = step.n;
        boss.volleyTimer = 0;
        break;
      case 'fan':
        this.fireAimedFan(boss, step.n, step.n * 7, 6.4);
        break;
      case 'wall':
        this.fireWall(boss, step.n);
        break;
      case 'ring':
        this.fireRing(boss, step.n);
        break;
      case 'scouts':
        this.summon(boss, 'scout', step.n);
        break;
      case 'divers':
        this.summon(boss, 'diver', step.n);
        break;
    }
  }

  /** Boss minions: capped so they never bury the fight. */
  private summon(boss: AblastEnemy, type: AblastEnemyType, n: number): void {
    const alive = this.state.enemies.filter((e) => e.orbitOf === boss.id).length;
    for (let k = 0; k < n && alive + k < 4; k++) {
      const side = k % 2 === 0 ? -1 : 1;
      const m = this.spawnEnemy(type);
      m.orbitOf = boss.id;
      m.x = boss.x + side;
      m.y = boss.y;
      m.z = boss.z + 1;
      m.baseX = boss.x * 0.4 + side * (2.6 + k * 0.7);
      m.baseY = 1.7 + (k % 3) * 0.7;
      m.shootTimer = 1.6 + k * 0.5;
      this.state.waveEnemiesLeft++;
    }
  }

  /**
   * A row of shots at head height that all arrive together. One gap sits about 1.3 m to the side
   * of the head (towards the arena centre when the player is near the edge), so standing still hurts.
   */
  private fireWall(boss: AblastEnemy, n: number): void {
    const head = this.headPoint();
    const { f, r, len } = this.aimFrame(boss);
    const lateral = head.x * r.x + head.z * r.z;
    const side = Math.abs(lateral) > 1.2 ? -Math.sign(lateral) : (boss.attackIndex ?? 0) % 2 === 0 ? 1 : -1;
    const speed = 4.8 * this.wave.shotSpeed;
    const flight = len / speed;
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * 0.65;
      if (Math.abs(off - side * 1.3) < 0.7) continue;
      const dir = { x: f.x * speed + (r.x * off) / flight, y: f.y * speed, z: f.z * speed + (r.z * off) / flight };
      this.pushEnemyBullet(boss, dir, 1, flight + 0.6, true);
    }
  }

  /** Unit vector to the head, its horizontal right axis and the distance. */
  private aimFrame(enemy: AblastEnemy): { f: Vec3; r: Vec3; len: number } {
    const head = this.headPoint();
    const d = { x: head.x - enemy.x, y: head.y - enemy.y, z: head.z - enemy.z };
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    const f = { x: d.x / len, y: d.y / len, z: d.z / len };
    const rl = Math.hypot(f.x, f.z) || 1;
    return { f, r: { x: -f.z / rl, y: 0, z: f.x / rl }, len };
  }

  private explode(at: Vec3, color: string, maxAge: number, scale: number): void {
    this.state.explosions.push({ id: this.nextId++, x: at.x, y: at.y, z: at.z, color, age: 0, maxAge, scale });
  }

  /** The boss takes everything with it: escort, shots in flight and the rest of the queue. */
  private endBossFight(boss: AblastEnemy): void {
    for (const e of this.state.enemies) this.explode(e, e.color, 0.55, 1);
    this.state.enemies.length = 0;
    this.state.bullets.length = 0;
    this.spawnQueue.length = 0;
    this.state.waveEnemiesLeft = 0;
    this.slowTimer = 1.3;
    this.finaleAt = { x: boss.x, y: boss.y, z: boss.z };
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const at = { x: boss.x + Math.cos(a), y: boss.y + Math.sin(a) * 0.8, z: boss.z + 0.4 };
      this.explode(at, k % 2 ? '#ffe66d' : boss.color, 0.7 + k * 0.08, 1.6);
    }
  }

  /** Explosions around the last boss during the finale, then all over the sky on the victory screen. */
  private updateFireworks(dt: number, every: number, spread: number): void {
    this.fireworkTimer -= dt;
    if (this.fireworkTimer > 0) return;
    this.fireworkTimer = every;
    const k = this.nextId;
    const u = (Math.sin(k * 12.9898) + Math.sin(k * 4.1)) / 2;
    const v = Math.sin(k * 78.233);
    const at = { x: this.finaleAt.x * 0.5 + u * spread, y: 3 + v * Math.min(2, spread * 0.6), z: this.finaleAt.z - Math.abs(u) * 2 };
    this.explode(at, FIREWORK_COLORS[k % FIREWORK_COLORS.length], 0.8, 1.9);
  }

  private updatePickups(dt: number, events: AblastEvent[]): void {
    const head = this.headPoint();
    for (let i = this.state.pickups.length - 1; i >= 0; i--) {
      const p = this.state.pickups[i];
      p.ttl -= dt;
      // Drift toward a spot in front of the player so it is easy to shoot, then hover.
      const dx = head.x - p.x;
      const dy = head.y + 0.2 - p.y;
      const dz = head.z - p.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > PICKUP_HOVER_DIST) {
        const k = Math.min(1, (PICKUP_SPEED * dt) / dist);
        p.x += dx * k;
        p.y += dy * k;
        p.z += dz * k;
      }
      let taken = false;
      for (let j = this.state.bullets.length - 1; j >= 0; j--) {
        const b = this.state.bullets[j];
        if (!b.fromPlayer) continue;
        if (sweptDistance(b, p, dt) <= b.radius + p.radius) {
          if (!b.pierce) this.state.bullets.splice(j, 1);
          taken = true;
          break;
        }
      }
      if (taken) {
        this.state.pickups.splice(i, 1);
        this.equipWeapon(p.weapon);
        this.state.explosions.push({
          id: this.nextId++,
          x: p.x,
          y: p.y,
          z: p.z,
          color: weaponSpec(p.weapon).color,
          age: 0,
          maxAge: 0.45,
          scale: 0.8,
        });
        events.push({ type: 'pickup', weapon: p.weapon });
      } else if (p.ttl <= 0) {
        this.state.pickups.splice(i, 1);
      }
    }
  }

  private setupWave(wave: number, delay: number): void {
    this.wave = waveSpecFor(wave, this.state.maxWaves);
    this.spawnQueue = [...this.wave.roster];
    this.spawnIndex = 0;
    this.waveKills = 0;
    this.state.waveEnemiesLeft = this.spawnQueue.length;
    this.supplyTimer = 5;
    this.spawnTimer = delay;
    if (delay <= 0) this.spawnSquad([]);
  }

  private spawnEnemy(type: AblastEnemyType): AblastEnemy {
    const i = this.spawnIndex++;
    const spread = Math.PI * 0.85;
    const angle = -Math.PI / 2 - spread / 2 + LANES[i % LANES.length] * spread;
    const cfg = ENEMY_CFG[type];
    const boss = isBossType(type);
    const dist = boss ? (type === 'hive' ? 9.5 : type === 'brute' ? 8 : 8.5) : 7.5 + (i % 3) * 1.8;
    const x = boss ? 0 : Math.cos(angle) * dist;
    const z = boss ? -dist : Math.sin(angle) * dist;
    const y = boss ? (type === 'hive' ? 2.7 : 2.4) : 1.7 + (i % 3) * 0.75;

    // The first shot comes soon after arriving, staggered inside the squad.
    const interval = cfg.interval / this.wave.fireRate;
    const enemy: AblastEnemy = {
      id: this.nextId++,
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
    this.state.enemies.push(enemy);
    const nodes = bossSpec(type)?.nodes;
    if (nodes) this.spawnShieldNodes(enemy, nodes);
    return enemy;
  }

  /** Shield nodes orbit the Warden; while any lives the Warden is invulnerable. */
  private spawnShieldNodes(warden: AblastEnemy, count: number): void {
    for (let k = 0; k < count; k++) {
      const cfg = ENEMY_CFG.node;
      const a = (k / count) * Math.PI * 2;
      this.state.enemies.push({
        id: this.nextId++,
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
      this.state.waveEnemiesLeft++;
    }
    warden.invulnerable = true;
  }

  /** `n` shots aimed at the head spread over `fanDeg`; returns how many were fired. */
  private fireAimedFan(enemy: AblastEnemy, n: number, fanDeg: number, speed: number): number {
    const head = this.headPoint();
    const dirs = fanDirections({ x: head.x - enemy.x, y: head.y - enemy.y, z: head.z - enemy.z }, n, fanDeg);
    for (const d of dirs) this.pushEnemyBullet(enemy, d, speed * this.wave.shotSpeed);
    return dirs.length;
  }

  /** Slow ring: travels toward the player while expanding to ~1.8 m radius, so holding still is safe. */
  private fireRing(enemy: AblastEnemy, n: number): void {
    const { f, r, len } = this.aimFrame(enemy);
    const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
    const speed = 4.2;
    const flight = len / speed;
    const radial = 1.8 / flight;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const c = Math.cos(a) * radial;
      const s = Math.sin(a) * radial;
      this.pushEnemyBullet(enemy, { x: f.x * speed + r.x * c + u.x * s, y: f.y * speed + r.y * c + u.y * s, z: f.z * speed + r.z * c + u.z * s }, 1, 4.5, true);
    }
  }

  private pushEnemyBullet(enemy: AblastEnemy, dir: Vec3, speed: number, ttl = 3.2, pattern = false): void {
    this.state.bullets.push({
      id: this.nextId++,
      fromPlayer: false,
      x: enemy.x,
      y: enemy.y,
      z: enemy.z,
      vx: dir.x * speed,
      vy: dir.y * speed,
      vz: dir.z * speed,
      radius: 0.2,
      color: '#7b61ff',
      ttl,
      pattern,
    });
  }

}

/** Closest distance from `target` to the path the bolt covered during the last `dt` seconds. */
function sweptDistance(bolt: AblastBullet, target: Vec3, dt: number): number {
  const sx = bolt.vx * dt;
  const sy = bolt.vy * dt;
  const sz = bolt.vz * dt;
  const rx = bolt.x - target.x;
  const ry = bolt.y - target.y;
  const rz = bolt.z - target.z;
  const lenSq = sx * sx + sy * sy + sz * sz;
  // t = 0 is the current position, t = 1 the position one step ago.
  const t = lenSq > 0 ? Math.min(1, Math.max(0, (rx * sx + ry * sy + rz * sz) / lenSq)) : 0;
  return Math.hypot(rx - sx * t, ry - sy * t, rz - sz * t);
}

const ENEMY_CFG: Record<AblastEnemyType, { hp: number; points: number; interval: number; radius: number; color: string }> = {
  scout: { hp: 1, points: 100, interval: 3.4, radius: 0.58, color: '#ffb911' },
  striker: { hp: 2, points: 200, interval: 3, radius: 0.62, color: '#ff2e97' },
  heavy: { hp: 5, points: 400, interval: 2.6, radius: 0.7, color: '#ff5400' },
  diver: { hp: 1, points: 250, interval: 3, radius: 0.5, color: '#ff2a55' },
  node: { hp: 5, points: 150, interval: 99, radius: 0.42, color: '#9b5de5' },
  brute: { hp: 90, points: 2000, interval: 2, radius: 1, color: '#ff7a1a' },
  warden: { hp: 140, points: 4000, interval: 2, radius: 1.1, color: '#7b61ff' },
  hive: { hp: 240, points: 8000, interval: 2, radius: 1.25, color: '#ff2e97' },
};

/** Arrival order across the front arc (0 = far left, 1 = far right): centre first, then alternating sides. */
const LANES = [0.5, 0.32, 0.68, 0.18, 0.82, 0.42, 0.58, 0.06, 0.94];
const FIREWORK_COLORS = ['#00f5d4', '#ffb703', '#ff2e97', '#9b5de5', '#e9feff'];
const MAX_SHIELD = 8;
const HIT_GRACE_S = 0.7;
const DIVE_SPEED = 6.5;
const SLOW_MOTION = 0.3;
const FINALE_S = 3.6;
const SUPPLY_EVERY_S = 13;
/** Pause between waves: banner shows, nothing spawns. */
const BREATHER_S = 1.5;
/** Pause between sectors: long enough for the jump to the next scenery. */
const SECTOR_BREATHER_S = 5.5;
const PICKUP_TTL_S = 8;
const PICKUP_SPEED = 1.1;
const PICKUP_HOVER_DIST = 3.2;
