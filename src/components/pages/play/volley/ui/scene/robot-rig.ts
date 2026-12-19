import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { PADDLE_HOME_INSET, TABLE_HALF_L } from '../../domain/table-pong.constants';
import { solveRobotArm } from './volley-robot-arm';
import { ROBOT_GRIP_HEIGHT, ROBOT_HAND_X } from './volley-robot-arm.constants';
import { OPPONENT_Z } from './volley-scene.constants';

/** The joints of the robot's right arm, turned from the pose they have in the model. */
export class RobotRig {
  private readonly shoulderRest: number;
  private readonly forearmRest: number;

  constructor(
    private readonly shoulder: ThreeObject,
    private readonly forearm: ThreeObject
  ) {
    this.shoulderRest = shoulder.rotation.x;
    this.forearmRest = forearm.rotation.x;
  }

  /** Closes the gap between the body and the grip of the paddle with the arm. */
  reach(body: { y: number; z: number }, paddleZ: number): void {
    const pose = solveRobotArm({ y: ROBOT_GRIP_HEIGHT - body.y, z: paddleZ - body.z });
    this.shoulder.rotation.x = this.shoulderRest + pose.shoulder;
    this.forearm.rotation.x = this.forearmRest + pose.elbow;
  }
}

/** Finds the arm by node name in the loaded model. */
export function createRobotRig(model: ThreeObject): RobotRig | null {
  const shoulder = model?.getObjectByName?.('ArmR');
  const forearm = model?.getObjectByName?.('ForearmR');
  return shoulder && forearm ? new RobotRig(shoulder, forearm) : null;
}

/** The body slides so its right hand sits over the grip, leans in with the paddle and bobs over time. */
export function robotBodyPosition(paddleX: number, paddleZ: number, now: number): { x: number; y: number; z: number } {
  const homePaddleZ = -(TABLE_HALF_L - PADDLE_HOME_INSET);
  const lean = Math.max(0, paddleZ - homePaddleZ) * 0.5;
  return { x: paddleX - ROBOT_HAND_X, y: Math.sin(now * 0.0024) * 0.008, z: OPPONENT_Z + lean };
}
