import type { BodyPose } from './enemy-pose.types';

/** Giant that hovers: loose legs, a breathing chest and arms that come up to fire. */
export const wardenBody: BodyPose = (mood, pose) => {
  const { timeS, seed, charge, recoil, hurt, vx, vy, rushS } = mood;
  const slow = timeS * 1.15 + seed;
  pose('head', charge * 0.16 - recoil * 0.2 + hurt * 0.25, Math.sin(slow * 0.6) * 0.22 * (1 - charge), Math.sin(slow * 0.9) * 0.05);
  for (const [side, s] of [['r', 1], ['l', -1]] as const) {
    const sway = Math.sin(slow + (s > 0 ? 0 : 1.4));
    pose(`arm_${side}`, sway * 0.12 - charge * 1.05 + recoil * 0.45, 0, s * (0.1 + Math.sin(slow * 1.3) * 0.05 + charge * 0.1) - vx * 0.05);
    pose(`forearm_${side}`, -0.28 - Math.max(0, sway) * 0.14 - charge * 0.35 - recoil * 0.3, 0, 0);
    // The legs trail behind the flight like a swimmer's.
    const kick = Math.sin(slow * 1.25 + (s > 0 ? 0 : Math.PI));
    pose(`leg_${side}`, 0.1 + kick * 0.13 + vy * 0.12, 0, s * 0.05 - vx * 0.1);
    pose(`shin_${side}`, 0.34 + kick * 0.16 + charge * 0.25, 0, -vx * 0.05);
  }
  pose('core', 0, 0, timeS * 0.5 + rushS * 4);
};
