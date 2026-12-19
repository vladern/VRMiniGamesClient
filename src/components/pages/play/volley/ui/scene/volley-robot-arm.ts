/**
 * Two-bone arm IK for the Cyber Volley robot (volley-opponent-rigged.glb).
 *
 * The rig: Body > ArmR (shoulder pivot) > ForearmR (elbow pivot) > WristR > HandR. The model faces +z
 * and its base sits at y = 0. Both joints bend around their local x axis; a negative x rotation swings
 * the arm forward. The solver works in the model's y/z plane and ignores the small x offsets.
 */

import type { ArmPose, YZ } from './volley-robot-arm.types';
import { angleOf, clampTowards, len, normalize, sub } from './yz-math';
import { LOWER, LOWER_LEN, ROBOT_SHOULDER, UPPER, UPPER_LEN } from './volley-robot-arm.constants';

/**
 * Joint rotations that put the palm on `target` (model space), with the elbow bent downwards.
 * Rotations are around x; in the y/z plane a rotation of +a around x turns a vector by -a.
 */
export function solveRobotArm(target: YZ): ArmPose {
  const toTarget = sub(target, ROBOT_SHOULDER);
  const rawDist = len(toTarget);
  const minReach = Math.abs(UPPER_LEN - LOWER_LEN) + 1e-3;
  const maxReach = UPPER_LEN + LOWER_LEN - 1e-3;
  const dist = Math.min(maxReach, Math.max(minReach, rawDist));
  const clamped = rawDist > maxReach || rawDist < minReach;

  const lineAngle = angleOf(toTarget);
  const cosA = (UPPER_LEN * UPPER_LEN + dist * dist - LOWER_LEN * LOWER_LEN) / (2 * UPPER_LEN * dist);
  const alpha = Math.acos(Math.max(-1, Math.min(1, cosA)));
  // Elbow below the shoulder-target line: turn the upper arm clockwise from that line.
  const upperAngle = lineAngle - alpha;
  const upperTurn = upperAngle - angleOf(UPPER);

  const elbow: YZ = {
    y: ROBOT_SHOULDER.y + Math.sin(upperAngle) * UPPER_LEN,
    z: ROBOT_SHOULDER.z + Math.cos(upperAngle) * UPPER_LEN,
  };
  const lowerAngle = angleOf(sub(clampTowards(target, elbow, LOWER_LEN), elbow));
  const lowerTurn = lowerAngle - (angleOf(LOWER) + upperTurn);

  return { shoulder: -normalize(upperTurn), elbow: -normalize(lowerTurn), clamped };
}

/** Forward kinematics, for tests and debugging: palm position for a pose. */
export function robotHandFor(pose: ArmPose): YZ {
  const upperAngle = angleOf(UPPER) - pose.shoulder;
  const elbow: YZ = {
    y: ROBOT_SHOULDER.y + Math.sin(upperAngle) * UPPER_LEN,
    z: ROBOT_SHOULDER.z + Math.cos(upperAngle) * UPPER_LEN,
  };
  const lowerAngle = angleOf(LOWER) - pose.shoulder - pose.elbow;
  return { y: elbow.y + Math.sin(lowerAngle) * LOWER_LEN, z: elbow.z + Math.cos(lowerAngle) * LOWER_LEN };
}
