import { YARD_Y } from './yard.constants';
import type { RaiderKind, RaiderSpec, Vec3, WaveSpec } from './volt-bow.types';

/* Meters and seconds. The places are in yard.constants.ts. */

export const GATE_MAX = 100;
/** What the gate gets back when a wave ends. */
export const GATE_REPAIR = 15;
export const BLOW_EVERY_S = 1.3;

/** It hangs from a post on the left, at the height of the eyes. */
export const GONG = { x: -3.2, y: 1.7, z: -7.6 } as const satisfies Vec3;
export const GONG_R = 0.56;
/** The bowl of plasma on the parapet. */
export const BOWL = { x: 0.62, y: 0.86, z: -0.92 } as const satisfies Vec3;
export const BOWL_REST_S = 7;

export const GRAVITY = 9.81;
export const ARROW_MIN_SPEED = 3;
export const ARROW_MAX_SPEED = 30;
export const ARROW_LIFE_S = 5;
/** Forgiveness around whatever an arrow has to hit. */
export const ARROW_R = 0.06;
/** Under this pull the arrow stays on the string. */
export const MIN_PULL = 0.1;
export const STUCK_S = 20;
export const LOOSE_S = 12;
/** An arrow goes this deep, and up to 10 cm more when it is fast. */
export const BITE_M = 0.07;
/** It sticks when it comes in this straight (cosine) and this fast; otherwise it bounces. */
export const STICK_COS = 0.3;
export const STICK_SPEED = 6;
export const VOLLEY_SPREAD = 0.055;
export const VOLLEYS_PER_LANTERN = 4;

export const CHARGE_BLAST_R = 1.9;
export const BATTERY_BLAST_R = 2.9;
export const BLAST_DAMAGE = 3;
export const BATTERY_R = 0.34;
export const BATTERY_H = 0.95;
export const LANTERN_R = 0.34;
export const LANTERN_SPEED = 1.5;
/** A lantern starts and ends its flight this far from the middle. */
export const LANTERN_REACH = 9;

export const BATTERIES: readonly Vec3[] = [
  { x: -4.6, y: YARD_Y, z: -10.4 },
  { x: 4.6, y: YARD_Y, z: -7.4 },
  { x: -9.3, y: YARD_Y, z: -14.2 },
];

/** An open bridge stops the raiders of that way for this long. */
export const BRIDGE_OPEN_S = 7;

export const BREAK_S = 5;
/** Shots in a row for each step of the multiplier. */
export const STREAK_STEP = 4;
export const MAX_MULTIPLIER = 4;
/** Far shots are worth more: points for each meter after the first ones. */
export const FAR_FROM_M = 10;
export const FAR_POINTS = 5;
export const LANTERN_POINTS = 150;

/** The sizes match scripts/blender/build_bow_robots.py. */
const SMALL = { ball: { y: 1.25, r: 0.36 }, eye: { r: 0.15 }, legs: [{ x: 0.36, z: 0 }, { x: -0.36, z: 0 }], wide: 0.36 } as const;

export const RAIDERS: Record<RaiderKind, RaiderSpec> = {
  grunt: { ...SMALL, hp: 1, speed: 1.35, damage: 1, points: 100 },
  guard: { ...SMALL, hp: 1, speed: 1.15, damage: 3, points: 200, shield: { ahead: 0.55, halfWidth: 0.5, bottom: 0.36, top: 1.24 } },
  brute: {
    hp: 6, speed: 0.95, damage: 8, points: 500, ball: { y: 1.68, r: 0.62 }, eye: { r: 0.26 }, wide: 0.6,
    legs: [{ x: 0.62, z: 0.62 }, { x: -0.62, z: 0.62 }, { x: 0.62, z: -0.62 }, { x: -0.62, z: -0.62 }],
  },
};
/** An arrow in the eye of a raider with a lot of life takes this much. */
export const EYE_DAMAGE = 2;

export const WAVES: readonly WaveSpec[] = [
  { raiders: [{ kind: 'grunt', count: 6 }], group: 1, everyS: 5, lanterns: 0, routes: ['bridge', 'ramp'] },
  { raiders: [{ kind: 'grunt', count: 10 }], group: 2, everyS: 8.5, lanterns: 1, routes: ['ramp', 'canal', 'bridge'] },
  { raiders: [{ kind: 'grunt', count: 7 }, { kind: 'guard', count: 4 }], group: 2, everyS: 6.5, lanterns: 1, routes: ['bridge', 'canal', 'ramp'] },
  { raiders: [{ kind: 'grunt', count: 9 }, { kind: 'guard', count: 4 }, { kind: 'brute', count: 1 }], group: 2, everyS: 6.4, lanterns: 2, routes: ['ramp', 'bridge', 'canal'] },
  { raiders: [{ kind: 'grunt', count: 11 }, { kind: 'guard', count: 5 }, { kind: 'brute', count: 2 }], group: 3, everyS: 8.6, lanterns: 2, routes: ['ramp', 'bridge', 'canal'] },
];
