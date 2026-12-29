import type { PersonName } from '../../../domain/company/company.types';
import type { PersonLook } from './person-looks.types';

export const PERSON_LOOKS: Record<PersonName, PersonLook> = {
  cat: {
    url: '/relieve/people/cat.glb',
    handUrl: '/relieve/people/cat-hand.glb',
    drop: 0.08,
    neck: { x: 0, y: -0.109, z: 0.04 },
    hats: { top: { y: 0.115, z: 0.045, size: 0.98 }, ears: { y: 0.05, z: 0.045, size: 1.45 }, whole: { y: 0.11, z: 0.03, size: 1.45 } },
    shining: 0.02,
  },
  robot: {
    url: '/relieve/people/robot.glb',
    handUrl: '/relieve/people/robot-hand.glb',
    drop: 0.08,
    neck: { x: 0, y: -0.114, z: 0.085 },
    // Out of the way of the scarf.
    collar: { y: -0.36, z: 0.2 },
    hats: { top: { y: 0.138, z: 0.095, size: 1.42 }, ears: { y: 0.025, z: 0.095, size: 1.88 }, whole: { y: 0.1, z: 0.095, size: 1.67 } },
    shining: 0.16,
  },
  bulldog: {
    url: '/relieve/people/bulldog.glb',
    handUrl: '/relieve/people/bulldog-hand.glb',
    drop: 0.08,
    neck: { x: 0, y: -0.108, z: 0.05 },
    hats: { top: { y: 0.115, z: 0.02, size: 1.15 }, ears: { y: 0.02, z: 0.02, size: 1.35 }, whole: { y: 0.03, z: 0.02, size: 1.5 } },
    shining: 0,
  },
  chameleon: {
    url: '/relieve/people/chameleon.glb',
    handUrl: '/relieve/people/chameleon-hand.glb',
    drop: 0.08,
    neck: { x: 0, y: -0.229, z: 0.05 },
    hats: { top: { y: 0.072, z: 0.087, size: 1.2 }, ears: { y: 0.0, z: 0.08, size: 1.45 }, whole: { y: 0.01, z: 0.02, size: 1.5 } },
    shining: 0,
  },
  wolf: {
    url: '/relieve/people/wolf.glb',
    handUrl: '/relieve/people/wolf-hand.glb',
    drop: 0.08,
    neck: { x: 0, y: -0.17, z: 0.05 },
    hats: { top: { y: 0.13, z: 0.03, size: 0.98 }, ears: { y: 0.04, z: 0.03, size: 1.45 }, whole: { y: 0.07, z: 0.02, size: 1.6 } },
    shining: 0,
  },
  alien: {
    url: '/relieve/people/alien.glb',
    handUrl: '/relieve/people/alien-hand.glb',
    drop: 0.08,
    neck: { x: 0, y: -0.142, z: 0.03 },
    hats: { top: { y: 0.16, z: 0.02, size: 1.2 }, ears: { y: 0.02, z: 0.02, size: 1.85 }, whole: { y: 0.05, z: 0.02, size: 1.5 } },
    shining: 0,
  },
};
