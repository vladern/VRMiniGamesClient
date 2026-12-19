/**
 * Two-bone arm IK for the Cyber Volley robot (volley-opponent-rigged.glb).
 *
 * The rig: Body > ArmR (shoulder pivot) > ForearmR (elbow pivot) > WristR > HandR. The model faces +z
 * and its base sits at y = 0. Both joints bend around their local x axis; a negative x rotation swings
 * the arm forward. The solver works in the model's y/z plane and ignores the small x offsets.
 */

export interface YZ {
  y: number;
  z: number;
}

/** Rest-pose pivots in model space (from the rig script). */
export const ROBOT_SHOULDER: YZ = { y: 0.215, z: -0.06 };
export const ROBOT_ELBOW: YZ = { y: 0.0925, z: -0.06 };
/** The palm, treated as the end of the forearm (the wrist stays rigid). */
export const ROBOT_HAND: YZ = { y: 0.0546, z: 0.176 };
/** Model-space x of the right hand: the robot's root is offset by this so the hand lines up with the paddle. */
export const ROBOT_HAND_X = -0.232;
/** The palm sits this far above the paddle's origin when it holds the grip. */
export const ROBOT_GRIP_HEIGHT = 0.122;

export interface ArmPose {
  /** Rotation of ArmR around x, radians. */
  shoulder: number;
  /** Rotation of ForearmR around x, radians (relative to ArmR). */
  elbow: number;
  /** True when the target was out of reach and the arm is stretched towards it. */
  clamped: boolean;
}

const angleOf = (v: YZ): number => Math.atan2(v.y, v.z);
const sub = (a: YZ, b: YZ): YZ => ({ y: a.y - b.y, z: a.z - b.z });
const len = (v: YZ): number => Math.hypot(v.y, v.z);

const UPPER = sub(ROBOT_ELBOW, ROBOT_SHOULDER);
const LOWER = sub(ROBOT_HAND, ROBOT_ELBOW);
export const UPPER_LEN = len(UPPER);
export const LOWER_LEN = len(LOWER);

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

function clampTowards(target: YZ, from: YZ, maxLen: number): YZ {
  const d = sub(target, from);
  const l = len(d);
  if (l <= maxLen || l === 0) return target;
  return { y: from.y + (d.y / l) * maxLen, z: from.z + (d.z / l) * maxLen };
}

function normalize(a: number): number {
  let x = a;
  while (x > Math.PI) x -= 2 * Math.PI;
  while (x < -Math.PI) x += 2 * Math.PI;
  return x;
}
