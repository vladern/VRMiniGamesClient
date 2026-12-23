import type { BodyPose } from './enemy-pose.types';

/** Spider queen: legs that climb the air in two groups of three, a beating abdomen and biting fangs. */
export const hiveBody: BodyPose = (mood, pose) => {
  const { timeS, seed, charge, recoil, hurt, vx, vy, rushS, walkedM } = mood;
  const pace = timeS * 2.4 + walkedM * 1.6;
  for (const [side, s] of [['r', 1], ['l', -1]] as const) {
    for (let i = 0; i < 3; i++) {
      const step = pace + seed + ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.35;
      const raised = Math.max(0, Math.sin(step));
      // The front pair rises to threaten before an attack.
      const threat = i === 0 ? charge * 0.55 - recoil * 0.7 : -charge * 0.1;
      pose(`leg_${side}${i}`, 0, Math.cos(step) * 0.17, s * (raised * 0.26 + threat + hurt * 0.15));
      pose(`claw_${side}${i}`, 0, 0, s * (-raised * 0.4 + threat * 0.6 - hurt * 0.3));
    }
    const bite = Math.max(0, Math.sin(timeS * 3 + rushS * 16 + seed));
    pose(`fang_${side}`, 0, 0, s * (0.1 + bite * (0.25 + charge * 0.3)));
  }
  pose('head', charge * -0.22 + recoil * 0.35, Math.sin(timeS * 0.9 + seed) * 0.16, Math.sin(timeS * 1.4) * 0.05);
  // Raised like a scorpion's tail, so the cells on its back face the player.
  const beat = Math.sin(timeS * 2 + rushS * 7) ** 2;
  pose('abdomen', 0.42 + 0.1 * Math.sin(timeS * 1.1 + seed) + charge * 0.25 + vy * 0.06, -vx * 0.08, 0, 1 + beat * 0.05 + charge * 0.06);
};
