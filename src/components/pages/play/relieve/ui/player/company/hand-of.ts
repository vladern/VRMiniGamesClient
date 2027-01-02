import type { Fingers, Pose } from '../../../domain/company/company.types';
import { fingersHolding, fingersOfController, fingersOfHand } from '../../../domain/company/fingers';
import { wristOfGrip } from '../../../domain/company/wrist-of-grip';
import type { Point, SnackHold } from '../../../domain/snacks/snacks.types';
import type { ControllerTouches } from './controller-touch';
import { poseOf } from './pose-of';

const FINGERS = ['index', 'middle', 'ring', 'pinky'] as const;
const JOINTS = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'] as const;

/** From the fingers if the headset sees them, and otherwise from the controller, what it feels and what it holds. */
export function handOf(source: XRInputSource, side: 'left' | 'right', held: SnackHold | null, touches: ControllerTouches, frame: XRFrame, space: XRReferenceSpace): { pose: Pose; fingers: Fingers | null } | null {
  const { hand, gripSpace } = source;
  if (hand) {
    const wrist = frame.getJointPose?.(hand.get('wrist')!, space);
    return wrist ? { pose: poseOf(wrist.transform), fingers: seenFingers(hand, frame, space) } : null;
  }
  const pose = gripSpace && frame.getPose(gripSpace, space);
  if (!pose) return null;
  return { pose: wristOfGrip(poseOf(pose.transform), side), fingers: held ? fingersHolding(held) : fingersOfController(touches.of(source)) };
}

/** Null while some joint is out of sight. */
function seenFingers(hand: XRHand, frame: XRFrame, space: XRReferenceSpace): Fingers | null {
  const placeOf = (joint: XRHandJoint): Point | undefined => frame.getJointPose?.(hand.get(joint)!, space)?.transform.position;
  const thumbTip = placeOf('thumb-tip');
  const fingers = FINGERS.map((finger) => JOINTS.flatMap((joint) => placeOf(`${finger}-finger-${joint}`) ?? []));
  return thumbTip && fingers.every(({ length }) => length === JOINTS.length) ? fingersOfHand({ fingers, thumbTip }) : null;
}
