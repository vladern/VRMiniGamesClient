import type { YZ } from './volley-robot-arm.types';
import { len, sub } from './yz-math';

/** Rest-pose pivots in model space (from the rig script). */
export const ROBOT_SHOULDER: YZ = { y: 0.215, z: -0.06 };

export const ROBOT_ELBOW: YZ = { y: 0.0925, z: -0.06 };

/** The palm, treated as the end of the forearm (the wrist stays rigid). */
export const ROBOT_HAND: YZ = { y: 0.0546, z: 0.176 };

/** Model-space x of the right hand: the robot's root is offset by this so the hand lines up with the paddle. */
export const ROBOT_HAND_X = -0.232;

/** The palm sits this far above the paddle's origin when it holds the grip. */
export const ROBOT_GRIP_HEIGHT = 0.122;

export const UPPER = sub(ROBOT_ELBOW, ROBOT_SHOULDER);
export const LOWER = sub(ROBOT_HAND, ROBOT_ELBOW);
export const UPPER_LEN = len(UPPER);
export const LOWER_LEN = len(LOWER);
