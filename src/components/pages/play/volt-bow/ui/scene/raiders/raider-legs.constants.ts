import type { RaiderKind } from '../../../domain/volt-bow.types';
import type { GaitSpec } from './raider-legs.types';

/** A wading bird: knees that bend back, and feet close to the middle so that the weight goes over them. */
const BIRD: GaitSpec = {
  legs: [
    { hip: { x: 0.44, z: 0 }, foot: { x: 0.31, z: 0.03 }, turn: 0, knee: { x: 0.15, z: -1 } },
    { hip: { x: -0.44, z: 0 }, foot: { x: -0.31, z: 0.03 }, turn: 0.5, knee: { x: -0.15, z: -1 } },
  ],
  hipY: 1.06, thigh: 0.56, shin: 0.6, ankle: 0.061, stride: 1.25, air: 0.4, step: 0.2, sway: 0.24, bob: 0.035,
};

/** The sizes match scripts/blender/build_bow_robots.py. */
export const LEGS: Record<RaiderKind, GaitSpec> = {
  grunt: BIRD,
  guard: { ...BIRD, stride: 1.05, step: 0.16 },
  // A heavy beast: one foot in the air at a time, knees out.
  brute: {
    legs: [
      { hip: { x: 0.52, z: 0.52 }, foot: { x: 0.68, z: 0.68 }, turn: 0.25, knee: { x: 1, z: 0.8 } },
      { hip: { x: -0.52, z: 0.52 }, foot: { x: -0.68, z: 0.68 }, turn: 0.75, knee: { x: -1, z: 0.8 } },
      { hip: { x: 0.52, z: -0.52 }, foot: { x: 0.68, z: -0.62 }, turn: 0, knee: { x: 1, z: -0.8 } },
      { hip: { x: -0.52, z: -0.52 }, foot: { x: -0.68, z: -0.62 }, turn: 0.5, knee: { x: -1, z: -0.8 } },
    ],
    hipY: 1.36, thigh: 0.74, shin: 0.84, ankle: 0.1, stride: 1.3, air: 0.25, step: 0.26, sway: 0.09, bob: 0.03,
  },
};
