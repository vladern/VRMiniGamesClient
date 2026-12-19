import type { AblastBossAttack } from './ablast-bosses.types';
import type { AblastWeaponId } from './ablast-weapons.types';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type AblastStatus = 'menu' | 'playing' | 'gameover' | 'victory';
export type AblastEnemyType = 'scout' | 'striker' | 'heavy' | 'diver' | 'brute' | 'warden' | 'hive' | 'node';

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
