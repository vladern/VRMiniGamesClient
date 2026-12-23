import type { AblastEnemyType } from '../../../domain/ablast.types';
import { bruteBody } from './brute-pose';
import { droneBody } from './drone-pose';
import type { BodyPose } from './enemy-pose.types';
import { hiveBody } from './hive-pose';
import { wardenBody } from './warden-pose';

/** How each enemy moves. It goes with its model in `LOOKS`. */
export const BODIES: Record<AblastEnemyType, BodyPose> = {
  scout: droneBody,
  striker: droneBody,
  node: droneBody,
  diver: droneBody,
  heavy: bruteBody,
  brute: bruteBody,
  warden: wardenBody,
  hive: hiveBody,
};
