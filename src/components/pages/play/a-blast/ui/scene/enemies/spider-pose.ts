import type { BodyPose } from './enemy-pose.types';

/** How far the head points down while it runs at the player. */
const RUN_TILT = 0.12;

/**
 * Young spider. It hangs head down from its thread, `hang` radians, so its belly faces the player; for a run it levels off
 * and spreads its legs. `swell`: how much the belly beats.
 */
export const spiderBody =
  (hang: number, swell = 0.25): BodyPose =>
  (mood, pose) => {
    const { timeS, seed, charge, recoil, hurt, rushS, dive } = mood;
    const tilt = hang + (RUN_TILT - hang) * dive;
    pose('body', tilt + Math.sin(timeS * 1.3 + seed) * 0.06 - recoil * 0.25, 0, Math.sin(timeS * 0.9 + seed) * 0.1 * (1 - dive));
    pose('head', -tilt * 0.45 - charge * 0.15, Math.sin(timeS * 1.1 + seed) * 0.2, 0);
    for (const [side, s] of [['r', 1], ['l', -1]] as const) {
      for (let i = 0; i < 3; i++) {
        // Slow paddling on the thread, a fast gallop on the run.
        const phase = seed + i * 2.1 + (s > 0 ? 0 : Math.PI);
        const step = Math.sin(timeS * 3 + phase) * 0.14 * (1 - dive) + Math.sin(timeS * 17 + phase) * 0.3 * dive;
        pose(`leg_${side}${i}`, 0, step * 0.8, s * (charge * 0.35 + dive * 0.25 + step * 0.5 + hurt * 0.3));
        pose(`claw_${side}${i}`, 0, 0, s * (-charge * 0.5 + dive * 0.3 - step * 0.6 - hurt * 0.4));
      }
      pose(`fang_${side}`, 0, 0, s * (0.1 + Math.max(0, Math.sin(timeS * 4 + rushS * 14 + seed)) * 0.35));
    }
    const beat = Math.sin(timeS * 3 + rushS * 12 + seed) ** 2 * (1 - dive) + Math.sin(timeS * 14) ** 2 * dive;
    pose('abdomen', -0.1 + charge * 0.2, 0, 0, 1 + beat * swell * 0.3);
  };
