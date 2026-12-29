import type { Pose } from '../../../domain/company/company.types';
import { closedBy, wristOfGrip } from '../../../domain/company/wrist-of-grip';
import { apart } from '../../../domain/snacks/points';
import { poseOf } from './pose-of';

/** How closed a hand is around a controller when no button is pressed. */
const HOLDING = 0.45;

/** From the fingers if the headset sees them, and otherwise from the controller and its buttons. */
export function handOf({ hand, gripSpace, gamepad }: XRInputSource, side: 'left' | 'right', frame: XRFrame, space: XRReferenceSpace): { pose: Pose; grip: number } | null {
  if (hand) {
    const [wrist, tip] = (['wrist', 'middle-finger-tip'] as const).map((name) => frame.getJointPose?.(hand.get(name)!, space));
    return wrist ? { pose: poseOf(wrist.transform), grip: tip ? closedBy(apart(wrist.transform.position, tip.transform.position)) : 0 } : null;
  }
  const pose = gripSpace && frame.getPose(gripSpace, space);
  if (!pose) return null;
  const pressed = Math.max(gamepad?.buttons[0]?.value ?? 0, gamepad?.buttons[1]?.value ?? 0);
  return { pose: wristOfGrip(poseOf(pose.transform), side), grip: HOLDING + (1 - HOLDING) * pressed };
}
