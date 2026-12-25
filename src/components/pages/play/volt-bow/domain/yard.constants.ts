import type { Slope } from './engine/hit-tests.types';
import type { RouteId, TrapId, Vec3 } from './volt-bow.types';

/* Meters. The player stands on a corner of the wall, at the origin, and looks to -Z over the yard; the gate is on the right.
   The places match scripts/blender/build_bow_yard.py. */

export const YARD_Y = -4;
export const CANAL_Y = -6.2;
const DECK_Y = -2.58;
/** Middle of the doors, that look to -X. */
export const GATE = { x: 8.6, y: YARD_Y + 1.5, z: -10.5 } as const satisfies Vec3;

/** The three ways to the gate. All of them end straight in front of its doors, so that the raiders can spread along them. */
export const ROUTES: Record<RouteId, readonly Vec3[]> = {
  ramp: [
    { x: -15.6, y: -0.38, z: -29.5 },
    { x: -10.6, y: -0.38, z: -25.4 },
    { x: -11.4, y: YARD_Y, z: -14.4 },
    { x: -8.4, y: YARD_Y, z: -7.6 },
    { x: 0.2, y: YARD_Y, z: -6.5 },
    { x: 4.9, y: YARD_Y, z: GATE.z },
    { x: 7.4, y: YARD_Y, z: GATE.z },
  ],
  bridge: [
    { x: 0.2, y: -0.98, z: -38 },
    { x: 0.2, y: -0.98, z: -31.5 },
    { x: 0.2, y: DECK_Y, z: -25 },
    { x: 0.2, y: DECK_Y, z: -17.8 },
    { x: 1.6, y: YARD_Y, z: -12.6 },
    { x: 4.9, y: YARD_Y, z: GATE.z },
    { x: 7.4, y: YARD_Y, z: GATE.z },
  ],
  canal: [
    { x: 13, y: CANAL_Y, z: -22 },
    { x: -7.3, y: CANAL_Y, z: -22 },
    { x: -7.3, y: YARD_Y, z: -14.8 },
    { x: -6.8, y: YARD_Y, z: -9 },
    { x: 0, y: YARD_Y, z: -8.4 },
    { x: 4.9, y: YARD_Y, z: GATE.z },
    { x: 7.4, y: YARD_Y, z: GATE.z },
  ],
};

/** The part of the bridge that opens, in Z. */
export const DECK = { from: -25, to: -19, x: 0.2, halfWidth: 1.3, y: DECK_Y } as const;
/** The block that hangs over the ramp and the canal: its foot while it hangs, and how far it crushes. */
export const BLOCK = { x: -8.4, z: -10.2, hangsY: -0.9, size: 1.7, high: 1.5, crushR: 2.1 } as const;

export const TARGETS: Record<TrapId, Vec3> = {
  bridge: { x: 2.65, y: 0.05, z: -18.05 },
  block: { x: -11.7, y: 1.4, z: -9.5 },
};
export const TARGET_R = 0.55;

export const DECK_SLOPE: Slope = { from: { x: DECK.x, y: DECK_Y, z: DECK.from }, to: { x: DECK.x, y: DECK_Y, z: DECK.to }, width: DECK.halfWidth * 2 };
export const SLOPES: readonly Slope[] = [
  { from: { x: -10.6, y: -0.38, z: -25.6 }, to: { x: -11.4, y: YARD_Y, z: -14.4 }, width: 2.6 },
  { from: { x: 0.2, y: -0.98, z: -31.5 }, to: { x: 0.2, y: DECK_Y, z: -25 }, width: 2.6 },
  { from: { x: 0.2, y: DECK_Y, z: -17.7 }, to: { x: 1.6, y: YARD_Y, z: -12.6 }, width: 2.5 },
  { from: { x: -7.25, y: CANAL_Y, z: -21.4 }, to: { x: -7.25, y: YARD_Y, z: -14.8 }, width: 2.7 },
];
