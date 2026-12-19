export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type PocketAceStatus = 'menu' | 'playing' | 'gameover' | 'victory';

/** spark: homing dart · bloom: rotating rings · fan: aimed fans · hive: sector boss. */
export type EnemyKind = 'spark' | 'bloom' | 'fan' | 'hive';

export interface PocketAceEnemy {
  id: number;
  kind: EnemyKind;
  pos: Vec3;
  vel: Vec3;
  /** Where it hovers once it has flown in. */
  anchor: Vec3;
  hp: number;
  maxHp: number;
  radius: number;
  ageS: number;
  /** Seconds until its next volley; the view glows when it is close to zero. */
  fireS: number;
  /** Seconds until its second attack (the boss calls in sparks with it). */
  callS: number;
  /** Rotation of its next ring, in radians. */
  spin: number;
  /** Seconds the hit flash still shows. */
  flashS: number;
  /** A spark that got close stops steering for good. */
  committed: boolean;
}

export interface PocketAceBullet {
  id: number;
  pos: Vec3;
  vel: Vec3;
  radius: number;
  ageS: number;
  /** A bullet scores a graze only once. */
  grazed: boolean;
}

export interface PocketAceShot {
  id: number;
  pos: Vec3;
  vel: Vec3;
  ageS: number;
}

export interface PocketAcePickup {
  id: number;
  pos: Vec3;
  ageS: number;
}

/** The ship in the player's hand: where its core is and where its nose points. */
export interface PocketAceShip {
  pos: Vec3;
  dir: Vec3;
  /** Where its roof points, so it rolls with the wrist. Missing on a flat screen, where nothing rolls it. */
  up?: Vec3;
}

export interface PocketAceState {
  status: PocketAceStatus;
  /** Index of the current wave, from 0. */
  wave: number;
  waveCount: number;
  isBossWave: boolean;
  /** Text shown big in the dome, and for how long. */
  banner: string;
  bannerS: number;
  ship: PocketAceShip;
  head: Vec3;
  shields: number;
  invulnerableS: number;
  score: number;
  grazes: number;
  /** Overdrive charges, from 0 to OVERDRIVE_CHARGES. */
  charges: number;
  /** Seconds the overdrive beam still burns. */
  overdriveS: number;
  enemies: PocketAceEnemy[];
  bullets: PocketAceBullet[];
  shots: PocketAceShot[];
  pickups: PocketAcePickup[];
  /** Enemies of this wave that have not appeared yet. */
  pending: number;
  /** True once the ship takes a hit in this wave: no clean-wave bonus. */
  waveDamaged: boolean;
}

export type PocketAceEventType =
  | 'wave-start'
  | 'wave-clear'
  | 'enemy-hit'
  | 'enemy-down'
  | 'boss-down'
  | 'graze'
  | 'ship-hit'
  | 'pickup'
  | 'overdrive'
  | 'gameover'
  | 'victory';

export interface PocketAceEvent {
  type: PocketAceEventType;
  at?: Vec3;
}

/** `count` enemies of one kind, one every `everyS` seconds, starting `delayS` after the banner. */
export interface WaveGroup {
  kind: EnemyKind;
  count: number;
  everyS: number;
  delayS: number;
}

export interface WaveSpec {
  name: string;
  groups: WaveGroup[];
}

export interface EnemyStats {
  hp: number;
  radius: number;
  points: number;
  /** Seconds between volleys. */
  fireEveryS: number;
}
