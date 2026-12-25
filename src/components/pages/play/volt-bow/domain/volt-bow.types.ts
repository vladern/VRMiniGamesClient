export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** `ready`: waits for the gong. `wave`: raiders are coming. `break`: a short rest between waves. */
export type RunStatus = 'ready' | 'wave' | 'break' | 'gameover';

export type RouteId = 'ramp' | 'bridge' | 'canal';
/** What an arrow in a target sets off. */
export type TrapId = 'bridge' | 'block';

export type RaiderKind = 'grunt' | 'guard' | 'brute';

export interface RaiderSpec {
  hp: number;
  speed: number;
  /** What each blow takes from the gate. */
  damage: number;
  points: number;
  /** The body, or the middle of a long one, is a ball; `y` is its height. */
  ball: { y: number; r: number };
  /** The rest of a long body: more balls, `z` meters ahead. */
  more?: readonly { y: number; z: number; r: number }[];
  /** The weak point, that looks at the player from this far ahead of its neck. */
  eye: { r: number; y: number; out: number };
  /** The neck is `z` meters ahead, and turns this many radians to each side at most. Without it, the eye looks anywhere. */
  neck?: { z: number; most: number };
  /** Where its legs stand, while it looks to +Z. */
  legs: readonly { x: number; z: number }[];
  /** From its middle to its legs: the room it takes. */
  wide: number;
  /** Half its length, for a body longer than wide: the ones behind keep clear of it. */
  long?: number;
  /** Height of its blows, when it doesn't hit with the ball. */
  blowY?: number;
  /** It stops `rangeM` before the gate and shoots at it every `chargeS`. The muzzle is seen from the neck, while the head looks to +Z. */
  cannon?: { rangeM: number; chargeS: number; muzzle: Vec3 };
  /** Canisters around the body, at `turn` radians from ahead. A yellow one blows up; a cold one freezes the raider. */
  tanks?: { y: number; out: number; r: number; places: readonly { turn: number; isCold: boolean }[] };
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
  route: RouteId;
  /** Meters of its way behind it. */
  at: number;
  /** Meters to the right of the middle of its way. */
  lane: number;
  /** Its place at the doors, from 0; null until it is close to them and one is free. */
  slot: number | null;
  /** Where it looks: turn around the vertical, 0 is +Z. */
  yaw: number;
  /** Meters walked, for the steps. */
  walked: number;
  isAttacking: boolean;
  /** Seconds to the next blow. */
  blowS: number;
  /** Seconds since the last arrow hurt it. */
  hurtS: number;
  /** Seconds that it still is frozen. */
  frozenS: number;
  /** Which of its canisters are broken. */
  spent: readonly number[];
}

/** What it takes to know where a raider looks. */
export type Watcher = Pick<Raider, 'kind' | 'pos' | 'yaw' | 'isAttacking' | 'blowS'>;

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
  /** Who shot it: 0, or 1 for the second player. */
  archer: number;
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

/** An arrow that bounced: it falls and lies on the ground. */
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
  /** Which way it crosses the yard. */
  heading: 1 | -1;
  ageS: number;
}

export interface Shot {
  /** Point of the bow the arrow lies on. */
  pos: Vec3;
  dir: Vec3;
  /** Over the thumb of the hand that holds the bow: three arrows open across it. Upright when it is not given. */
  up?: Vec3;
  /** How far the string is drawn, from 0 to 1. */
  pull: number;
  isCharged: boolean;
  /** 0 when it is not given. */
  archer?: number;
  /** Seconds since it left the bow, when the news of it took a while to arrive. */
  lateS?: number;
}

export interface WaveSpec {
  raiders: readonly { kind: RaiderKind; count: number }[];
  /** Seconds between one group and the next. */
  everyS: number;
  /** How many come out together. */
  group: number;
  lanterns: number;
  /** The ways they come by, in turns. */
  routes: readonly RouteId[];
}

/** What each player has for themselves; the score and the gate are shared. */
export interface Archer {
  /** Shots in a row that hit something. */
  streak: number;
  multiplier: number;
  /** Shots left that fly as three arrows. */
  volleys: number;
  /** Seconds until the plasma bowl can charge an arrow again; 0 when it burns. */
  bowlS: number;
  shots: number;
  hits: number;
}

export interface VoltBowState {
  status: RunStatus;
  /** From 1; 0 before the first gong. */
  wave: number;
  score: number;
  archers: Archer[];
  /** 0 to 100. */
  gate: number;
  raiders: Raider[];
  /** Raiders of this wave that are still to come out. */
  waiting: number;
  arrows: Arrow[];
  stuck: StuckArrow[];
  loose: LooseArrow[];
  batteries: Battery[];
  /** Seconds since each trap was set off; null while it can still be. They are ready again on each wave. */
  traps: Record<TrapId, number | null>;
  lanterns: Lantern[];
  /** Seconds of rest left. */
  breakS: number;
  /** Seconds since the gate fell; 0 while it stands. */
  fallenS: number;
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
  | 'bridge-open'
  | 'block-drop'
  | 'block-land'
  | 'gate-hit'
  | 'cannon-charge'
  | 'cannon'
  | 'frozen'
  | 'charged'
  | 'streak-lost'
  | 'gameover'
  /** The run that has just ended is the best one so far. */
  | 'record';

export interface VoltBowEvent {
  type: VoltBowEventType;
  at?: Vec3;
  /** Which way the arrow flew. */
  dir?: Vec3;
  raider?: { id: number; kind: RaiderKind };
  isEyeHit?: boolean;
  points?: number;
  pull?: number;
  /** The player who did it, for what only one of them does. */
  archer?: number;
}
