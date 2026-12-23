import type { RaiderKind, RaiderSpec, Vec3, WaveSpec } from './volt-bow.types';

/* Meters and seconds. The player stands at the origin and looks to -Z. The places match scripts/blender/build_bow_street.py. */

/** Height of the street under the balcony. */
export const STREET_Y = -3.2;
export const STREET_HALF = 3;
/** Where the raiders come out, inside the tunnel. */
export const PORTAL_Z = -30;
export const BARRIER_Z = -6;
/** Where the first row stops to beat the barrier. */
export const ATTACK_Z = -7;
export const BARRIER_MAX = 100;
/** What the barrier gets back when a wave ends. */
export const BARRIER_REPAIR = 15;
export const BLOW_EVERY_S = 1.3;

export const GONG = { x: 0, y: 2.16, z: -5.95 } as const satisfies Vec3;
export const GONG_R = 0.56;
/** The bowl of plasma on the parapet. */
export const BOWL = { x: 0.62, y: 0.98, z: -0.86 } as const satisfies Vec3;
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
  { x: -2.35, y: STREET_Y, z: -11.5 },
  { x: 2.35, y: STREET_Y, z: -16 },
  { x: -2.35, y: STREET_Y, z: -21.5 },
];

export const BREAK_S = 5;
/** Shots in a row for each step of the multiplier. */
export const STREAK_STEP = 4;
export const MAX_MULTIPLIER = 4;
/** Far shots are worth more: points for each meter after the first ones. */
export const FAR_FROM_M = 10;
export const FAR_POINTS = 5;
export const LANTERN_POINTS = 150;

export const RAIDERS: Record<RaiderKind, RaiderSpec> = {
  gacha: { hp: 1, speed: 1.2, damage: 2, points: 100, head: { y: 1.38, r: 0.26 }, body: { r: 0.33, top: 1.05 } },
  guard: {
    hp: 1,
    speed: 0.95,
    damage: 4,
    points: 200,
    head: { y: 1.53, r: 0.23 },
    body: { r: 0.33, top: 1.2 },
    shield: { ahead: 0.44, halfWidth: 0.5, bottom: 0.38, top: 1.48 },
  },
  brute: { hp: 6, speed: 0.68, damage: 10, points: 500, head: { y: 1.97, r: 0.36 }, body: { r: 0.58, top: 1.5 } },
};
/** An arrow in the head of a raider with a lot of life takes this much. */
export const HEAD_DAMAGE = 2;

export const WAVES: readonly WaveSpec[] = [
  { raiders: [{ kind: 'gacha', count: 6 }], group: 1, everyS: 4, lanterns: 0 },
  { raiders: [{ kind: 'gacha', count: 10 }], group: 2, everyS: 7.5, lanterns: 1 },
  { raiders: [{ kind: 'gacha', count: 7 }, { kind: 'guard', count: 4 }], group: 2, everyS: 6.5, lanterns: 1 },
  { raiders: [{ kind: 'gacha', count: 9 }, { kind: 'guard', count: 4 }, { kind: 'brute', count: 1 }], group: 2, everyS: 5.6, lanterns: 2 },
  { raiders: [{ kind: 'gacha', count: 12 }, { kind: 'guard', count: 6 }, { kind: 'brute', count: 3 }], group: 3, everyS: 7.2, lanterns: 2 },
];
