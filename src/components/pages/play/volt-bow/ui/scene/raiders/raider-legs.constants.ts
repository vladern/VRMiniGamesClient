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

/** The sizes match scripts/blender/build_bow_robots.py and dog_parts.py. */
export const LEGS: Record<RaiderKind, GaitSpec> = {
  grunt: DOG,
  // The shield weighs: shorter steps, closer to the ground.
  guard: { ...BIRD, stride: 1.05, step: 0.32, bounce: 0.06, lean: 0.12, twist: 0.09 },
  // A big dog at a gallop: the back legs push, the front ones land, and the body rocks between them.
  brute: {
    legs: [
      { hip: { x: 0.52, z: 0.52 }, foot: { x: 0.64, z: 0.68 }, turn: 0.5, knee: { x: 1, z: 0.8 } },
      { hip: { x: -0.52, z: 0.52 }, foot: { x: -0.64, z: 0.68 }, turn: 0.58, knee: { x: -1, z: 0.8 } },
      { hip: { x: 0.52, z: -0.52 }, foot: { x: 0.64, z: -0.62 }, turn: 0, knee: { x: 1, z: -0.8 } },
      { hip: { x: -0.52, z: -0.52 }, foot: { x: -0.64, z: -0.62 }, turn: 0.08, knee: { x: -1, z: -0.8 } },
    ],
    hipY: 1.36, thigh: 0.74, shin: 0.84, ankle: 0.1, stride: 1.15, air: 0.7, step: 0.42, toes: 0.7,
    sway: 0.04, low: 0.89, bounce: 0.11, lean: 0.03, rock: 0.15, twist: 0.03, ram: 0,
  },
};
