import { type AblastWaveSpec, waveSpecFor } from './ablast-waves';
import { type AblastWeaponId, WEAPON_DURATION_S, fanDirections, weaponSpec } from './ablast-weapons';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type AblastStatus = 'menu' | 'playing' | 'gameover' | 'victory';
export type AblastEnemyType = 'scout' | 'striker' | 'heavy' | 'boss';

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
    | 'weapon-expire';
  enemyType?: AblastEnemyType;
  weapon?: AblastWeaponId;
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
  private wave: AblastWaveSpec = waveSpecFor(1, 10);
  private spawnQueue: AblastEnemyType[] = [];
  private spawnTimer = 0;
  private spawnIndex = 0;
  private waveKills = 0;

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
      maxWaves: options?.maxWaves ?? 10,
      score: 0,
      combo: 0,
      health: 5,
      maxHealth: 5,
      shotsFired: 0,
      shotsHit: 0,
      enemiesKilled: 0,
      playerX: 0,
      playerZ: 0,
      hurtFlash: 0,
      waveBannerTimer: 0,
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
      health: 5,
      maxHealth: 5,
      score: 0,
      combo: 0,
      shotsFired: 0,
      shotsHit: 0,
      enemiesKilled: 0,
      playerX: 0,
      playerZ: 0,
      hurtFlash: 0,
      waveBannerTimer: 2.0,
      waveEnemiesLeft: 0,
      weapon: 'pulse',
      weaponTimer: 0,
      pickups: [],
      enemies: [],
      bullets: [],
      explosions: [],
    };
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
    const stepDt = Math.min(Math.max(0, dt), 0.05);
    if (stepDt === 0) return events;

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

    if (this.state.status !== 'playing') return events;

    if (this.state.weaponTimer > 0) {
      this.state.weaponTimer = Math.max(0, this.state.weaponTimer - stepDt);
      if (this.state.weaponTimer === 0) {
        this.state.weapon = 'pulse';
        events.push({ type: 'weapon-expire' });
      }
    }
    this.updatePickups(stepDt, events);

    this.spawnTimer -= stepDt;
    if (this.spawnQueue.length > 0 && this.spawnTimer <= 0 && this.state.enemies.length < this.wave.field) {
      this.spawnEnemy(this.spawnQueue.shift()!);
      this.spawnTimer = this.wave.spawnGap;
    }
    let enemyShots = this.state.bullets.reduce((n, b) => n + (b.fromPlayer ? 0 : 1), 0);

    for (const enemy of this.state.enemies) {
      enemy.phase += stepDt * 1.4;
      let targetX = enemy.baseX;
      let targetY = enemy.baseY;
      if (enemy.type === 'scout') {
        targetX += Math.sin(enemy.phase * 1.4) * 0.9;
        targetY += Math.cos(enemy.phase * 1.2) * 0.5;
      } else if (enemy.type === 'striker') {
        targetX += Math.sin(enemy.phase * 2.1) * 1.8;
        targetY += Math.sin(enemy.phase * 1.1) * 0.35;
      } else {
        targetX += Math.sin(enemy.phase * 0.9) * 1.1;
        targetY += Math.cos(enemy.phase * 0.7) * 0.45;
      }

      enemy.vx = (targetX - enemy.x) * 3.5;
      enemy.vy = (targetY - enemy.y) * 3.5;
      enemy.x += enemy.vx * stepDt;
      enemy.y += enemy.vy * stepDt;

      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - stepDt);

      // Enemies rising from below the arena do not fire until they reach their lane.
      if (enemy.y < enemy.baseY - 0.6) {
        enemy.isCharging = false;
        continue;
      }
      enemy.shootTimer -= stepDt;
      enemy.isCharging = enemy.shootTimer <= 0.65 && enemy.shootTimer > 0;
      if (enemy.shootTimer <= 0 && enemyShots >= this.wave.maxShots) {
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
          (enemy.type === 'scout'
            ? 4.4
            : enemy.type === 'striker'
              ? 5.6
              : enemy.type === 'heavy'
                ? 6.5
                : 7.2);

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
          color: enemy.type === 'boss' ? '#7b61ff' : '#ff4d6d',
          ttl: 3.2,
        });
        enemy.shootTimer = enemy.shootInterval / this.wave.fireRate;
        enemy.isCharging = false;
        events.push({ type: 'enemy-shoot', enemyType: enemy.type });
      }
    }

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
        const dist = Math.hypot(pb.x - eb.x, pb.y - eb.y, pb.z - eb.z);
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
        const dist = Math.hypot(b.x - enemy.x, b.y - enemy.y, b.z - enemy.z);
        if (dist <= b.radius + enemy.radius) {
          if (b.pierce) {
            if (b.pierced?.includes(enemy.id)) continue;
            (b.pierced ??= []).push(enemy.id);
          } else {
            this.state.bullets.splice(i, 1);
          }
          this.state.shotsHit++;
          enemy.hp -= b.damage ?? 1;
          enemy.hitFlash = 0.15;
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
              scale: enemy.type === 'boss' ? 1.8 : 1.15,
            });
            events.push({ type: 'enemy-kill' });
          } else {
            events.push({ type: 'enemy-hit' });
          }
          if (!b.pierce) break;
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
        this.state.combo = 0;
        this.state.health = Math.max(0, this.state.health - 1);
        this.state.hurtFlash = 0.45;
        if (this.state.health <= 0) {
          this.state.status = 'gameover';
          events.push({ type: 'gameover', from });
        } else {
          events.push({ type: 'player-hit', from });
        }
      }
    }

    if (this.state.enemies.length === 0 && this.spawnQueue.length === 0 && this.state.status === 'playing') {
      if (this.state.wave >= this.state.maxWaves) {
        this.state.status = 'victory';
        events.push({ type: 'victory' });
      } else {
        this.state.health = Math.min(this.state.maxHealth, this.state.health + this.wave.shieldRestore);
        this.state.wave++;
        this.state.waveBannerTimer = BREATHER_S;
        this.setupWave(this.state.wave, BREATHER_S);
        events.push({ type: 'wave-clear' });
      }
    }

    return events;
  }

  private maybeDropPickup(enemy: AblastEnemy): void {
    const w = this.wave;
    if (!w.drop || this.waveKills % w.dropEvery !== 0 || this.state.pickups.length > 0) return;
    this.state.pickups.push({
      id: this.nextId++,
      weapon: w.drop,
      x: enemy.x,
      y: Math.max(1.2, enemy.y),
      z: enemy.z,
      radius: 0.45,
      ttl: PICKUP_TTL_S,
    });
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
        if (Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z) <= b.radius + p.radius) {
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
    this.spawnTimer = delay;
    if (delay <= 0) {
      this.spawnEnemy(this.spawnQueue.shift()!);
      this.spawnTimer = this.wave.spawnGap;
    }
  }

  private spawnEnemy(type: AblastEnemyType): void {
    const i = this.spawnIndex++;
    const count = this.wave.roster.length;
    // Fan the lanes across the front arc in spawn order, alternating sides so trickled enemies spread out.
    const lane = count <= 1 ? 0.5 : (i % 2 === 0 ? 0.5 + i / (2 * count) : 0.5 - (i + 1) / (2 * count));
    const spread = Math.PI * 0.85;
    const angle = -Math.PI / 2 - spread / 2 + Math.min(1, Math.max(0, lane)) * spread;
    const dist = type === 'boss' ? 9 : 7.5 + (i % 3) * 1.8;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const y = type === 'boss' ? 2.6 : 1.7 + (i % 3) * 0.75;

    const cfg =
      type === 'boss'
        ? { hp: 8, points: 1000, interval: 2.6, radius: 0.85, color: '#7b61ff' }
        : type === 'heavy'
          ? { hp: 4, points: 400, interval: 3.1, radius: 0.7, color: '#ff5400' }
          : type === 'striker'
            ? { hp: 2, points: 200, interval: 3.5, radius: 0.62, color: '#ff2e97' }
            : { hp: 1, points: 100, interval: 4.2, radius: 0.58, color: '#ffb911' };

    // First shot comes a little later than the steady interval, staggered per spawn.
    const interval = cfg.interval / this.wave.fireRate;
    this.state.enemies.push({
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
      shootTimer: interval * (0.9 + (i % 4) * 0.2),
      shootInterval: cfg.interval,
      isCharging: false,
      hitFlash: 0,
      phase: i * 1.1,
      baseX: x,
      baseY: y,
    });
  }
}

/** Pause between waves: banner shows, nothing spawns. */
const BREATHER_S = 2.5;
const PICKUP_TTL_S = 8;
const PICKUP_SPEED = 1.1;
const PICKUP_HOVER_DIST = 3.2;
