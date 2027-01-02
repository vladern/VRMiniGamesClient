import type { Fingers, Pose, Presence } from './company.types';

/** Tenths of a millimetre are of no use to anybody, and take room in every message. */
const round = (value: number): number => Math.round(value * 1000) / 1000;

const packPose = (pose: Pose | null): Pose | null => {
  if (!pose) return null;
  const [x, y, z, w] = pose.turn;
  return { at: { x: round(pose.at.x), y: round(pose.at.y), z: round(pose.at.z) }, turn: [round(x), round(y), round(z), round(w)] };
};

/** Nobody sees less than a hundredth of a finger. */
const packFingers = (fingers: Fingers | null | undefined): Fingers | null => (fingers ? (fingers.map((bend) => Math.round(bend * 100) / 100) as unknown as Fingers) : null);

/** The same, as it travels. */
export function packPresence({ seat, head, hands: [left, right], grips, fingers, person, hat, hasMic }: Presence): Presence {
  return { seat, head: packPose(head), hands: [packPose(left), packPose(right)], grips: [round(grips[0]), round(grips[1])], fingers: [packFingers(fingers?.[0]), packFingers(fingers?.[1])], person, hat, hasMic };
}
