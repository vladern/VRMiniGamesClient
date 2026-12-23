import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { PADDLE_HOME_INSET, TABLE_HALF_L } from '../../domain/table-pong.constants';
import { ROBOT_HAND_X } from './volley-robot-arm.constants';
import { OPPONENT_Z } from './volley-scene.constants';
import { RobotMood } from './robot-mood';
import { RobotRig } from './robot-rig';

/** Finds the arm by node name in the loaded model. */
export function createRobotRig(model: ThreeObject): RobotRig | null {
  const shoulder = model?.getObjectByName?.('ArmR');
  const forearm = model?.getObjectByName?.('ForearmR');
  return shoulder && forearm ? new RobotRig(shoulder, forearm) : null;
}

/** The body turns and the face moves on it. */
export function createRobotMood(model: ThreeObject): RobotMood | null {
  const body = model?.getObjectByName?.('RobotRoot');
  const face = model?.getObjectByName?.('Face');
  return body && face ? new RobotMood(body, face) : null;
}

/** The body slides so its right hand sits over the grip, leans in with the paddle and bobs over time. */
export function robotBodyPosition(paddleX: number, paddleZ: number, now: number): { x: number; y: number; z: number } {
  const homePaddleZ = -(TABLE_HALF_L - PADDLE_HOME_INSET);
  const lean = Math.max(0, paddleZ - homePaddleZ) * 0.5;
  return { x: paddleX - ROBOT_HAND_X, y: Math.sin(now * 0.0024) * 0.008, z: OPPONENT_Z + lean };
}
