import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { bonesOf } from './bones';
import type { Bone } from './bones.types';
import type { GunPose } from './gun-pose.types';
import { GRIP_LEAN_RAD, SHIELD_SWAP } from './guns.constants';

/** How much each bone of a finger turns when the hand lets go, from the knuckle to the tip. */
const OPEN_RAD = [-0.3, -0.85, -0.7];
const THUMB_OPEN_RAD = [0.55, 0.25, 0.15];
const PULL_RAD = [0.02, 0.2, 0.26];
/** With no trigger to rest on, the index finger closes around the handle too. */
const CLOSE_RAD = [0.3, 0.55, 0.75];
const REGRIP_RAD = 0.3;
const WRIST_KICK_RAD = 0.24;
const HOLDING = ['middle', 'ring', 'little'];

/** The fingers and the wrist of the hand. It is a right one; the game mirrors it for the left. */
export class HandRig {
  private readonly bones: Map<string, Bone>;
  private readonly turn: ThreeObject;
  /** The fingers bend around the grip, which leans back. */
  private readonly alongGrip: ThreeObject;
  private readonly side: ThreeObject;

  constructor(
    three: Three,
    readonly model: ThreeObject
  ) {
    this.bones = bonesOf(model);
    this.turn = new three.Quaternion();
    this.alongGrip = new three.Vector3(0, -Math.sin(GRIP_LEAN_RAD), Math.cos(GRIP_LEAN_RAD));
    this.side = new three.Vector3(1, 0, 0);
  }

  apply({ trigger, release, regrip, kick, shield }: GunPose): void {
    HOLDING.forEach((finger, i) => {
      // The wave goes from the little finger up.
      const lift = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, regrip * 1.7 - (2 - i) * 0.3)))) * REGRIP_RAD;
      this.bend(finger, (bone) => OPEN_RAD[bone] * (release + lift));
    });
    this.bend('index', (bone) => shield > SHIELD_SWAP ? CLOSE_RAD[bone] * shield + OPEN_RAD[bone] * release : PULL_RAD[bone] * trigger);
    this.bend('thumb', (bone) => THUMB_OPEN_RAD[bone] * release);
    this.rotate('arm', this.side, kick * WRIST_KICK_RAD);
  }

  private bend(finger: string, angle: (bone: number) => number): void {
    for (let bone = 0; bone < 3; bone++) this.rotate(`${finger}${bone + 1}`, this.alongGrip, angle(bone));
  }

  private rotate(name: string, axis: ThreeObject, angle: number): void {
    const bone = this.bones.get(name);
    bone?.node.quaternion.copy(bone.quaternion).multiply(this.turn.setFromAxisAngle(axis, angle));
  }
}
