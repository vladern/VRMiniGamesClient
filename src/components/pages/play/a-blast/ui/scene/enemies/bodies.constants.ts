import type { AblastEnemyType } from '../../../domain/ablast.types';
import { bruteBody } from './brute-pose';
import { droneBody } from './drone-pose';
import type { BodyPose } from './enemy-pose.types';
import { hiveBody } from './hive-pose';
import { spiderBody } from './spider-pose';
import { wardenBody } from './warden-pose';
import { webBody } from './web-pose';

/** How each enemy moves. It goes with its model in `LOOKS`. */
export const BODIES: Record<AblastEnemyType, BodyPose> = {
  scout: droneBody,
  striker: droneBody,
  node: droneBody,
  diver: droneBody,
  heavy: bruteBody,
  hopper: spiderBody(1),
  weaver: spiderBody(0.9),
  bomb: spiderBody(0.35, 1),
  spitter: spiderBody(0.75),
  nurse: spiderBody(0.6, 0.4),
  web: webBody,
  brute: bruteBody,
  warden: wardenBody,
  hive: hiveBody,
};
