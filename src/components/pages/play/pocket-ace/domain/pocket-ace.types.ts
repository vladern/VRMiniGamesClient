export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type PocketAceStatus = 'menu' | 'playing' | 'gameover' | 'victory';

/** Campaign: three sectors with shields and the overdrive. Arcade: endless, one hit, multiplier and bomb. */
export type RunMode = 'campaign' | 'arcade';

/** hive, prism and reactor close sectors 1, 2 and 3. */
export type BossKind = 'hive' | 'prism' | 'reactor';

/**
 * spark: homing dart · bloom: rotating rings · fan: aimed fans · scissor: sweeping lasers · sower: lays mines ·
 * warden: spirals behind a shield · mine: waits and bursts · pod: feeds the Hive · plate: armors the Reactor.
 */
export type EnemyKind = BossKind | 'spark' | 'bloom' | 'fan' | 'scissor' | 'sower' | 'warden' | 'mine' | 'pod' | 'plate';

/** Lasers that turn around their owner, all in the plane of `u` and `v`. */
export interface LaserSweep {
  u: Vec3;
  v: Vec3;
  angle: number;
  /** Radians per second. */
  speed: number;
  arms: number;
  /** Thin and harmless while it warns. */
  isWarning: boolean;
  /** Seconds left in this phase. */
  leftS: number;
}

/** One laser as it is now, to draw it and to check if it touches the ship. */
export interface PocketAceLaser {
  from: Vec3;
  to: Vec3;
  isWarning: boolean;
}

/** An enemy about to fly in: the flash that warns where. */
export interface PocketAceArrival {
  id: number;
  kind: EnemyKind;
  pos: Vec3;
  inS: number;
}

export interface PocketAceEnemy {
  id: number;
  kind: EnemyKind;
  pos: Vec3;
  vel: Vec3;
  /** It flies in on a curve from `from`, bent towards `bend`, and hovers at `anchor`. */
  from: Vec3;
  bend: Vec3;
  anchor: Vec3;
  hp: number;
  maxHp: number;
  radius: number;
  ageS: number;
  /** Seconds until its next volley; the view glows when it is close to zero. */
  fireS: number;
  /** Seconds until its second attack: sparks called in, mines laid, bullets of a spiral. */
  callS: number;
  /** Seconds left of a long attack. */
  burstS: number;
  /** Phases in which a boss has already called for help. */
  calls: number;
  /** Shots bounce off while it is true. */
  isShielded: boolean;
  laser: LaserSweep | null;
  /** The boss a pod or plate turns around, and its angle on the ring. */
  ownerId: number | null;
  orbit: number;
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
  mode: RunMode;
  /** Sector of the current wave, from 0. */
  sector: number;
  /** Index of the current wave in the whole run, from 0. */
  wave: number;
  waveCount: number;
  /** Number of the wave inside its sector, from 1. */
  waveInSector: number;
  boss: BossKind | null;
  /** Seconds fought in this wave. */
  waveS: number;
  /** Speed of the enemy fire in this wave; 1 is normal. */
  pace: number;
  /** Seconds of slow motion left, in real time. */
  slowS: number;
  /** Text shown big in the dome, and for how long. */
  banner: string;
  bannerS: number;
  ship: PocketAceShip;
  head: Vec3;
  shields: number;
  invulnerableS: number;
  score: number;
  grazes: number;
  /** Overdrive charges, from 0 to OVERDRIVE_CHARGES. Campaign only. */
  charges: number;
  /** Score multiplier, from 1 to MAX_MULTIPLIER. It only grows in Arcade. */
  multiplier: number;
  /** Seconds the overdrive beam still burns. */
  overdriveS: number;
  arrivals: PocketAceArrival[];
  enemies: PocketAceEnemy[];
  lasers: PocketAceLaser[];
  bullets: PocketAceBullet[];
  shots: PocketAceShot[];
  pickups: PocketAcePickup[];
  /** Enemies of this wave that have not appeared yet. */
  pending: number;
  /** True once the ship takes a hit in this wave: no clean-wave bonus. */
  waveDamaged: boolean;
  /** Score when the wave began, for the count at its end. */
  waveStartScore: number;
  waveGrazes: number;
}

export type PocketAceEventType =
  | 'wave-start'
  | 'wave-clear'
  | 'arrival'
  | 'shot'
  | 'enemy-hit'
  | 'shield-hit'
  | 'volley'
  | 'laser'
  | 'enemy-down'
  | 'boss-down'
  | 'graze'
  | 'ship-hit'
  | 'pickup'
  | 'overdrive'
  | 'bomb'
  | 'gameover'
  | 'victory';

export interface PocketAceEvent {
  type: PocketAceEventType;
  at?: Vec3;
  kind?: EnemyKind;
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
  /** From 0; 0 when missing. */
  sector?: number;
  boss?: BossKind;
  /** Speed of the enemy fire; 1 when missing. */
  pace?: number;
}

export interface EnemyStats {
  hp: number;
  radius: number;
  points: number;
  /** Seconds between volleys. */
  fireEveryS: number;
}
