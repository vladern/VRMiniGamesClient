import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import type { RobotLook } from './robot-mood.types';

const BLINK_EVERY_S = 3.3;
const BLINK_S = 0.13;
const JOY_S = 1.1;
const EYE_REACH_M = 0.012;
const MAX_TURN = 0.16;

/** What the robot shows besides hitting the ball: it looks at the ball, blinks, jumps when it scores and droops when it loses. */
export class RobotMood {
  private readonly faceRest: { x: number; y: number };
  private feeling: 'joy' | 'grief' | null = null;
  private feltS = 0;
  private lastS: number | null = null;
  private turn = 0;

  constructor(
    private readonly body: ThreeObject,
    private readonly face: ThreeObject
  ) {
    // The face comes with its origin at the feet: a blink has to close it around its own middle.
    face.geometry.computeBoundingBox();
    const middle = face.geometry.boundingBox.getCenter(face.position.clone());
    face.geometry.translate(-middle.x, -middle.y, -middle.z);
    face.position.add(middle);
    this.faceRest = { x: face.position.x, y: face.position.y };
  }

  feel(feeling: 'joy' | 'grief'): void {
    this.feeling = feeling;
    this.feltS = 0;
  }

  /** `aside` is where the ball is, from -1 to 1 seen from the robot, and `near` goes to 1 as it arrives. */
  update(nowMs: number, { aside, near }: RobotLook): void {
    const seconds = nowMs / 1000;
    const dt = Math.min(0.1, Math.max(0, seconds - (this.lastS ?? seconds)));
    this.lastS = seconds;
    this.feltS += dt;
    if (this.feltS > JOY_S) this.feeling = null;
    const felt = this.feeling ? Math.sin((this.feltS / JOY_S) * Math.PI) : 0;
    const joy = this.feeling === 'joy' ? felt : 0;
    const grief = this.feeling === 'grief' ? felt : 0;

    this.turn += (aside * MAX_TURN - this.turn) * (1 - Math.exp(-7 * dt));
    this.body.rotation.set(near * 0.05 + grief * 0.22 - joy * 0.08, this.turn, Math.sin(seconds * 15) * joy * 0.09 + Math.sin(seconds * 1.3) * 0.012);
    this.body.position.y = joy * Math.abs(Math.sin(seconds * 11)) * 0.05 - grief * 0.02;

    const isBlinking = seconds % BLINK_EVERY_S < BLINK_S;
    this.face.position.x = this.faceRest.x + aside * EYE_REACH_M;
    this.face.position.y = this.faceRest.y - grief * 0.01;
    this.face.scale.y = isBlinking ? 0.12 : 1 - grief * 0.45 + joy * 0.12;
  }
}
