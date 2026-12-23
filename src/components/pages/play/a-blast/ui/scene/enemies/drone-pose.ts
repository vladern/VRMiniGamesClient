import type { BodyPose } from './enemy-pose.types';

/** Every few seconds the eyes shut for a moment. */
const BLINK_EVERY_S = 3.7;
const BLINK_S = 0.14;

/** 1 with the eyes open, close to 0 in the middle of a blink. */
export function blink(timeS: number, seed: number): number {
  const at = (timeS + seed * 1.31) % BLINK_EVERY_S;
  return at > BLINK_S ? 1 : 0.08 + 0.92 * Math.abs(1 - (2 * at) / BLINK_S);
}

/** Wings that flap and lean into turns, legs that lag behind, a jaw that opens before the shot. */
export const droneBody: BodyPose = (mood, pose) => {
  const { timeS, seed, charge, recoil, hurt, vx, vy, rushS, dive } = mood;
  const flap = Math.sin(timeS * 7 + rushS * 9 + seed * 2.1) * (0.2 + charge * 0.12) * (1 - dive * 0.8);
  const lift = Math.max(-0.35, Math.min(0.35, vy * 0.22));
  // Wings sweep back to charge and fold for a dive.
  const sweep = charge * 0.45 + dive * 0.75 - recoil * 0.5;
  for (const [side, s] of [['r', 1], ['l', -1]] as const) {
    const lean = vx * 0.12 * s;
    pose(`wing_${side}`, 0, s * sweep, s * (flap - lift + lean + hurt * 0.4));
    pose(`fin_${side}`, 0, s * sweep * 0.8, s * (-flap * 0.75 - lift + lean - hurt * 0.3));
    const kick = Math.sin(timeS * 2.6 + seed + s) * 0.1;
    pose(`leg_${side}`, 0.12 + vy * 0.18 + kick + dive * 1.1 - recoil * 0.5, 0, -vx * 0.2 + s * (0.06 + charge * 0.2));
    pose(`eye_${side}`, 0, 0, 0, blink(timeS, seed) * (1 - charge * 0.3) * (1 - hurt * 0.6));
  }
  const chatter = charge > 0.5 ? Math.sin(timeS * 46) * 0.05 : 0;
  pose('jaw', charge * 0.32 + recoil * 0.45 + hurt * 0.3 + chatter, 0, 0);
};
