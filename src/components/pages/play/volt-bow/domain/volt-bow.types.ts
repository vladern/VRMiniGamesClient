export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** `ready`: waits for the gong. `wave`: raiders are coming. `break`: a short rest between waves. */
export type RunStatus = 'ready' | 'wave' | 'break' | 'gameover' | 'victory';

export type RaiderKind = 'gacha' | 'guard' | 'brute';

export interface RaiderSpec {
  hp: number;
  speed: number;
  /** What each blow takes from the barrier. */
  damage: number;
  points: number;
  /** Middle and radius of the head, the weak point. */
  head: { y: number; r: number };
  /** Upright capsule around the body and the legs. */
  body: { r: number; top: number };
  /** Plate carried in front of the body. */
  shield?: { ahead: number; halfWidth: number; bottom: number; top: number };
}

export interface Raider {
  id: number;
  kind: RaiderKind;
  /** Its feet. */
  pos: Vec3;
  hp: number;
  speed: number;
  /** Side of the street it keeps to. */
  lane: number;
  /** Meters walked, for the steps. */
  walked: number;
  isAttacking: boolean;
  /** Seconds to the next blow. */
  blowS: number;
  /** Seconds since the last arrow hurt it. */
  hurtS: number;
}

export interface Arrow {
  id: number;
  /** Its tip, that has nearly all the weight. */
  pos: Vec3;
  vel: Vec3;
  /** Where it points: not always where it flies. */
  dir: Vec3;
  /** How it turns: axis and radians per second. */
  turn: Vec3;
  isCharged: boolean;
  /** Where it left the bow, for the distance bonus. */
  from: Vec3;
  ageS: number;
  /** Arrows of one shot share it: a volley counts as one hit or one miss. */
  shot: number;
}

/** An arrow that stays where it hit. */
export interface StuckArrow {
  id: number;
  /** Its tip, already inside. */
  pos: Vec3;
  dir: Vec3;
  leftS: number;
  /** Raider that carries it; `pos` is then counted from its feet. */
  raider: number | null;
}

/** An arrow that bounced: it falls and lies on the street. */
export interface LooseArrow {
  id: number;
  /** Its middle. */
  pos: Vec3;
  vel: Vec3;
  dir: Vec3;
  turn: Vec3;
  leftS: number;
}

export interface Battery {
  id: number;
  pos: Vec3;
  isWhole: boolean;
}

/** A flying lantern. Bursting it gives volley arrows. */
export interface Lantern {
  id: number;
  pos: Vec3;
  /** Which way it crosses the street. */
  heading: 1 | -1;
  ageS: number;
}

export interface Shot {
  /** Point of the bow the arrow lies on. */
  pos: Vec3;
  dir: Vec3;
  /** How far the string is drawn, from 0 to 1. */
  pull: number;
  isCharged: boolean;
}

export interface WaveSpec {
  raiders: readonly { kind: RaiderKind; count: number }[];
  /** Seconds between one group and the next. */
  everyS: number;
  /** How many come out together. */
  group: number;
  lanterns: number;
}

export interface VoltBowState {
  status: RunStatus;
  /** From 1; 0 before the first gong. */
  wave: number;
  waves: number;
  score: number;
  /** Shots in a row that hit something. */
  streak: number;
  multiplier: number;
  /** 0 to 100. */
  barrier: number;
  raiders: Raider[];
  /** Raiders of this wave that are still to come out. */
  waiting: number;
  arrows: Arrow[];
  stuck: StuckArrow[];
  loose: LooseArrow[];
  batteries: Battery[];
  lanterns: Lantern[];
  /** Shots left that fly as three arrows. */
  volleys: number;
  /** Seconds until the plasma bowl can charge an arrow again; 0 when it burns. */
  bowlS: number;
  /** Seconds of rest left. */
  breakS: number;
  shots: number;
  hits: number;
  headshots: number;
}

export type VoltBowEventType =
  | 'shot'
  | 'gong'
  | 'wave'
  | 'wave-clear'
  | 'hurt'
  | 'blocked'
  | 'raider-down'
  | 'blast'
  | 'ground'
  | 'ricochet'
  | 'lantern-down'
  | 'barrier-hit'
  | 'charged'
  | 'streak-lost'
  | 'gameover'
  | 'victory';

export interface VoltBowEvent {
  type: VoltBowEventType;
  at?: Vec3;
  /** Which way the arrow flew. */
  dir?: Vec3;
  raider?: { id: number; kind: RaiderKind };
  isHeadshot?: boolean;
  points?: number;
  pull?: number;
}
