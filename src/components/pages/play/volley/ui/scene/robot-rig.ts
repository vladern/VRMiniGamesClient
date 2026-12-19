import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { solveRobotArm } from './volley-robot-arm';
import { ROBOT_GRIP_HEIGHT } from './volley-robot-arm.constants';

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
