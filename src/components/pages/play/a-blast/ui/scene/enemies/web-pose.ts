import type { BodyPose } from './enemy-pose.types';

/** The net spins as it flies and breathes a little. */
export const webBody: BodyPose = ({ timeS, seed, hurt }, pose) => {
  pose('body', Math.sin(timeS * 3 + seed) * 0.08, 0, timeS * 0.9 + seed, 1 + Math.sin(timeS * 5) * 0.03 + hurt * 0.1);
};
