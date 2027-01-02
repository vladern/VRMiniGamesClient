import type { AblastBossAttack } from './ablast-bosses.types';
import type { AblastWeaponId } from './ablast-weapons.types';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type AblastStatus = 'menu' | 'playing' | 'gameover' | 'victory';
export type AblastEnemyType = 'scout' | 'striker' | 'heavy' | 'diver' | 'brute' | 'warden' | 'hive' | 'node' | AblastSpiderType | 'web';
/** The young of the Hive Mother. */
export type AblastSpiderType = 'hopper' | 'weaver' | 'bomb' | 'spitter' | 'nurse';
/** Which gun: one in each hand, or the only one of a flat screen. */
export type AblastGun = 'left' | 'right' | 'desktop';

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
  /** Boss: takes no damage, because its armor is closed. */
  invulnerable?: boolean;
  /** Boss: 0-based phase, position in its attack cycle, and shots left in the current burst. */
  bossPhase?: number;
  attackIndex?: number;
  volley?: number;
  volleyTimer?: number;
  /** Boss: seconds its armor stays open, and the life at which it closes before that. */
  openFor?: number;
  closeAt?: number;
  /** Velocity once it has started its attack run. */
  dive?: Vec3;
  /** Hive Mother: nurses she has called in this fight. */
  nurses?: number;
  /** Spitter: webs it has thrown. */
  spits?: number;
  /** Hopper: how fast gravity bends its leap. */
  fall?: number;
  /** Weaver: id of the partner at the other end of its thread. */
  linkTo?: number;
  /** Minion: id of its boss. Shield node: also its slot angle. */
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
  /** Boss shots: bolts go through them, so they have to be dodged. */
  solid?: boolean;
  /** Enemy spit: glues a gun instead of hurting. */
  web?: boolean;
}

/** Hand-held energy disc: stops the shots that reach its front face. */
export interface AblastDeflectorPose {
  center: Vec3;
  /** Unit vector out of the front face. */
  normal: Vec3;
  radius: number;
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
    | 'boss-open'
    | 'boss-close'
    | 'boss-kill'
    | 'bomb-blast'
    | 'gun-webbed'
    | 'gun-freed'
    | 'deflect'
    | 'deflector-break';
  enemyType?: AblastEnemyType;
  weapon?: AblastWeaponId;
  attack?: AblastBossAttack;
  /** For 'gun-webbed' / 'gun-freed'. */
  gun?: AblastGun;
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
  /** Seconds each gun will stay glued by a web; 0 when it can fire. */
  webbed: Record<AblastGun, number>;
  /** The deflector is raised and has energy. */
  deflectorUp: boolean;
  /** 0..1; every blocked shot takes some and it refills while lowered. */
  deflectorEnergy: number;
  /** Seconds left of the flash after a block. */
  deflectFlash: number;
  pickups: AblastPickup[];
  enemies: AblastEnemy[];
  bullets: AblastBullet[];
  explosions: AblastExplosion[];
}
