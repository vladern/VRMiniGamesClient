import { type AblastWaveSpec, waveSpecFor } from './ablast-waves';
import { type AblastWeaponId, WEAPON_DURATION_S, fanDirections, weaponSpec } from './ablast-weapons';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type AblastStatus = 'menu' | 'playing' | 'gameover' | 'victory';
export type AblastEnemyType = 'scout' | 'striker' | 'heavy' | 'warden' | 'hive' | 'node';

export function isBossType(type: AblastEnemyType): boolean {
  return type === 'warden' || type === 'hive';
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
  /** Boss: second phase reached (HP threshold). */
  enraged?: boolean;
  /** Shield node: id of the boss it orbits, and its slot angle. */
  orbitOf?: number;
  orbitAngle?: number;
  /** Hive Mother: seconds until the next summon / ring burst. */
  summonTimer?: number;
  ringTimer?: number;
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
    | 'boss-deflect'
    | 'boss-phase'
    | 'boss-kill';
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
    let enemyShots = this.state.bullets.reduce((n, b) => n + (b.fromPlayer || b.pattern ? 0 : 1), 0);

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
      } else if (enemy.type === 'warden') {
        targetX += Math.sin(enemy.phase * 0.45) * 2.4;
        targetY += Math.sin(enemy.phase * 0.9) * 0.4;
      } else if (enemy.type === 'hive') {
        targetX += Math.sin(enemy.phase * (enemy.enraged ? 0.5 : 0.35)) * 3.6;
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
      if (enemy.type === 'hive') this.updateHive(enemy, stepDt, events);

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
      } else if (enemy.shootTimer <= 0 && enemy.type === 'warden') {
        const n = enemy.enraged ? 5 : 3;
        enemyShots += this.fireAimedFan(enemy, n, enemy.enraged ? 36 : 20, 6.2);
        enemy.shootTimer = (enemy.enraged ? 2.2 : 2.6) / this.wave.fireRate;
        enemy.isCharging = false;
        events.push({ type: 'enemy-shoot', enemyType: enemy.type });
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
          color: isBossType(enemy.type) ? '#7b61ff' : '#ff4d6d',
          ttl: 3.2,
        });
        enemy.shootTimer = (enemy.enraged ? enemy.shootInterval * 0.75 : enemy.shootInterval) / this.wave.fireRate;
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
          if (isBossType(enemy.type) && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp * (enemy.type === 'warden' ? 0.5 : 0.4)) {
            enemy.enraged = true;
            if (enemy.type === 'warden') this.spawnShieldNodes(enemy);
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
              this.destroyMinions();
              events.push({ type: 'boss-kill', enemyType: enemy.type });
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
    this.spawnTimer = delay;
    if (delay <= 0) {
      this.spawnEnemy(this.spawnQueue.shift()!);
      this.spawnTimer = this.wave.spawnGap;
    }
  }

  private spawnEnemy(type: AblastEnemyType): AblastEnemy {
    const i = this.spawnIndex++;
    const count = this.wave.roster.length;
    // Fan the lanes across the front arc in spawn order, alternating sides so trickled enemies spread out.
    const lane = count <= 1 ? 0.5 : i % 2 === 0 ? 0.5 + i / (2 * count) : 0.5 - (i + 1) / (2 * count);
    const spread = Math.PI * 0.85;
    const angle = -Math.PI / 2 - spread / 2 + Math.min(1, Math.max(0, lane)) * spread;
    const cfg = ENEMY_CFG[type];
    const boss = isBossType(type);
    const dist = boss ? (type === 'hive' ? 9.5 : 8.5) : 7.5 + (i % 3) * 1.8;
    const x = boss ? 0 : Math.cos(angle) * dist;
    const z = boss ? -dist : Math.sin(angle) * dist;
    const y = boss ? (type === 'hive' ? 2.7 : 2.4) : 1.7 + (i % 3) * 0.75;

    // First shot comes a little later than the steady interval, staggered per spawn.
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
      shootTimer: interval * (0.9 + (i % 4) * 0.2),
      shootInterval: cfg.interval,
      isCharging: false,
      hitFlash: 0,
      phase: i * 1.1,
      baseX: x,
      baseY: y,
    };
    this.state.enemies.push(enemy);
    if (type === 'warden') this.spawnShieldNodes(enemy);
    if (type === 'hive') {
      enemy.summonTimer = 3;
      enemy.ringTimer = 4;
    }
    return enemy;
  }

  /** Three shield nodes orbit the Warden; while any lives the Warden is invulnerable. */
  private spawnShieldNodes(warden: AblastEnemy): void {
    for (let k = 0; k < 3; k++) {
      const cfg = ENEMY_CFG.node;
      const a = (k / 3) * Math.PI * 2;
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

  /** Hive Mother: summons scouts and fires expanding rings that leave a safe hole in the middle. */
  private updateHive(hive: AblastEnemy, dt: number, events: AblastEvent[]): void {
    if (hive.y < hive.baseY - 0.6) return;
    hive.summonTimer = (hive.summonTimer ?? 0) - dt;
    hive.ringTimer = (hive.ringTimer ?? 0) - dt;
    if (hive.summonTimer <= 0) {
      hive.summonTimer = hive.enraged ? 5 : 7;
      const minions = this.state.enemies.filter((e) => e.orbitOf === hive.id).length;
      for (let k = 0; k < 2 && minions + k < 4; k++) {
        const m = this.spawnEnemy('scout');
        m.orbitOf = hive.id;
        m.x = hive.x + (k === 0 ? -1 : 1);
        m.y = hive.y;
        m.z = hive.z + 1;
        m.baseX = hive.x + (k === 0 ? -2.5 : 2.5) + (hive.x > 0 ? -1.5 : 1.5);
        m.baseY = 1.6 + k * 0.9;
        m.shootTimer = 2.5;
        this.state.waveEnemiesLeft++;
      }
    }
    if (hive.ringTimer <= 0) {
      hive.ringTimer = hive.enraged ? 4 : 5;
      this.fireRing(hive, hive.enraged ? 14 : 10);
      events.push({ type: 'enemy-shoot', enemyType: 'hive' });
    }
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
    const head = this.headPoint();
    const fwd = { x: head.x - enemy.x, y: head.y - enemy.y, z: head.z - enemy.z };
    const len = Math.hypot(fwd.x, fwd.y, fwd.z) || 1;
    const f = { x: fwd.x / len, y: fwd.y / len, z: fwd.z / len };
    // Two axes perpendicular to the forward direction.
    let r = { x: -f.z, y: 0, z: f.x };
    const rl = Math.hypot(r.x, r.z) || 1;
    r = { x: r.x / rl, y: 0, z: r.z / rl };
    const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
    const speed = 3.2;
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

  /** When a boss dies its nodes and minions burst with it (no points). */
  private destroyMinions(): void {
    for (let i = this.state.enemies.length - 1; i >= 0; i--) {
      const e = this.state.enemies[i];
      if (e.orbitOf === undefined) continue;
      this.state.enemies.splice(i, 1);
      this.state.waveEnemiesLeft = Math.max(0, this.state.waveEnemiesLeft - 1);
      this.state.explosions.push({ id: this.nextId++, x: e.x, y: e.y, z: e.z, color: e.color, age: 0, maxAge: 0.55, scale: 1 });
    }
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
  scout: { hp: 1, points: 100, interval: 4.2, radius: 0.58, color: '#ffb911' },
  striker: { hp: 2, points: 200, interval: 3.5, radius: 0.62, color: '#ff2e97' },
  heavy: { hp: 4, points: 400, interval: 3.1, radius: 0.7, color: '#ff5400' },
  node: { hp: 2, points: 150, interval: 99, radius: 0.42, color: '#9b5de5' },
  warden: { hp: 24, points: 3000, interval: 2.6, radius: 1.1, color: '#7b61ff' },
  hive: { hp: 36, points: 5000, interval: 1.8, radius: 1.25, color: '#ff2e97' },
};

/** Pause between waves: banner shows, nothing spawns. */
const BREATHER_S = 2.5;
const PICKUP_TTL_S = 8;
const PICKUP_SPEED = 1.1;
const PICKUP_HOVER_DIST = 3.2;
