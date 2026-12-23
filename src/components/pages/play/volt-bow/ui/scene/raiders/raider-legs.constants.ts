import type { RaiderKind } from '../../../domain/volt-bow.types';
import type { GaitSpec } from './raider-legs.types';

/** An ostrich in a hurry: knees that bend back, quick feet that kick up behind, and a hop from each foot to the other. */
const BIRD: GaitSpec = {
  legs: [
    { hip: { x: 0.44, z: 0 }, foot: { x: 0.27, z: 0.03 }, turn: 0, knee: { x: 0.15, z: -1 } },
    { hip: { x: -0.44, z: 0 }, foot: { x: -0.27, z: 0.03 }, turn: 0.5, knee: { x: -0.15, z: -1 } },
  ],
  hipY: 1.06, thigh: 0.56, shin: 0.6, ankle: 0.061, stride: 1.2, air: 0.64, step: 0.4, toes: 0.9,
  sway: 0.3, low: 0.82, bounce: 0.075, lean: 0.17, rock: 0, twist: 0.13, ram: 0,
};

/** A dog at a gallop: the back legs push, the front ones reach far, and its back bends between them. */
const DOG: GaitSpec = {
  legs: [
    { hip: { x: 0.255, z: 0.27 }, foot: { x: 0.21, z: 0.29 }, turn: 0.48, knee: { x: 0.05, z: -1 } },
    { hip: { x: -0.255, z: 0.27 }, foot: { x: -0.21, z: 0.29 }, turn: 0.58, knee: { x: -0.05, z: -1 } },
    { hip: { x: 0.255, z: -0.38 }, foot: { x: 0.21, z: -0.36 }, turn: 0, knee: { x: 0.05, z: -1 } },
    { hip: { x: -0.255, z: -0.38 }, foot: { x: -0.21, z: -0.36 }, turn: 0.1, knee: { x: -0.05, z: -1 } },
  ],
  hipY: 0.78, thigh: 0.38, shin: 0.42, ankle: 0.075, stride: 1.25, air: 0.66, step: 0.24, toes: 0.9,
  sway: 0.04, low: 0.88, bounce: 0.06, lean: 0.02, rock: 0.13, twist: 0.04, ram: 0.7,
};

/** The sizes match scripts/blender/build_bow_robots.py, dog_parts.py and walker_parts.py. */
export const LEGS: Record<RaiderKind, GaitSpec> = {
  grunt: DOG,
  // The shield weighs: shorter steps, closer to the ground.
  guard: { ...BIRD, stride: 1.05, step: 0.32, bounce: 0.06, lean: 0.12, twist: 0.09 },
  // A beetle of war: three feet hold it while the other three move, with the knees up high and the body level.
  brute: {
    legs: [
      { hip: { x: 0.42, z: 0.4 }, foot: { x: 0.74, z: 0.68 }, turn: 0, knee: { x: 1, y: 0.9, z: 1.2 } },
      { hip: { x: -0.42, z: 0.4 }, foot: { x: -0.74, z: 0.68 }, turn: 0.5, knee: { x: -1, y: 0.9, z: 1.2 } },
      { hip: { x: 0.54, z: 0 }, foot: { x: 0.88, z: 0 }, turn: 0.5, knee: { x: 1, y: 0.9, z: 0.0 } },
      { hip: { x: -0.54, z: 0 }, foot: { x: -0.88, z: 0 }, turn: 0, knee: { x: -1, y: 0.9, z: 0.0 } },
      { hip: { x: 0.42, z: -0.4 }, foot: { x: 0.74, z: -0.68 }, turn: 0, knee: { x: 1, y: 0.9, z: -1.2 } },
      { hip: { x: -0.42, z: -0.4 }, foot: { x: -0.74, z: -0.68 }, turn: 0.5, knee: { x: -1, y: 0.9, z: -1.2 } },
    ],
    hipY: 0.95, thigh: 0.5, shin: 0.92, ankle: 0.15, stride: 1.3, air: 0.46, step: 0.3, toes: 0.25,
    sway: 0.03, low: 0.1, bounce: 0.035, lean: 0.02, rock: 0.02, twist: 0.025, ram: 0,
  },
};
