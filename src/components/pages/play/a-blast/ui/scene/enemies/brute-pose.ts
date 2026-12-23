import type { BodyPose } from './enemy-pose.types';
import { blink } from './drone-pose';

/** Heavy: raises the cannons, spins the barrels and takes the kick of each shot. */
export const bruteBody: BodyPose = (mood, pose) => {
  const { timeS, seed, charge, recoil, hurt, vx, vy, rushS } = mood;
  const breath = Math.sin(timeS * 1.7 + seed) * 0.07;
  for (const [side, s] of [['r', 1], ['l', -1]] as const) {
    const swing = Math.sin(timeS * 1.7 + seed + s * 0.7) * 0.09;
    pose(`arm_${side}`, 0.2 - charge * 0.28 + swing + vy * 0.1 - recoil * 0.55, s * -charge * 0.12, s * (0.1 + breath - charge * 0.08) - vx * 0.06);
    // Only turns fast while it gets ready, so it also warns.
    pose(`barrel_${side}`, 0, 0, s * (timeS * 0.8 + rushS * 9));
    pose(`fin_${side}`, -charge * 0.35 + recoil * 0.4, 0, -vx * 0.09 + s * Math.sin(timeS * 2.3 + seed) * 0.06);
    pose(`eye_${side}`, 0, 0, 0, blink(timeS, seed) * (1 - hurt * 0.5));
  }
  pose('core', 0, 0, timeS * 0.4 + rushS * 3);
};
