import type { Bone, Object3D } from 'three';
import type { Fingers } from '../../../domain/company/company.types';
import { THREE } from '../three';

const NAMES = ['thumb', 'index', 'middle', 'ring', 'little'] as const;
/** Radians that each joint turns when the finger is closed, from the knuckle to the tip. */
const BENDS = { finger: [1.28, 1.55, 1.05], thumb: [0.5, 0.55, 0.75] };
/** Closed fingers don't spread: this share of their angle to the others goes away. */
const GATHER = 0.85;
/** The thumb doesn't only bend. It goes down in front of the palm and then across it, and from there back up. */
const ACROSS = { down: 1.1, over: 0.3, up: -0.3 };

/** Moves the bones of one hand. */
export class HandRig {
  private readonly bones: (readonly { bone: Bone; rest: InstanceType<typeof THREE.Quaternion> }[])[];
  private readonly turn = new THREE.Quaternion();
  private readonly straight = new THREE.Quaternion();
  private readonly angles = new THREE.Euler();

  constructor(hand: Object3D) {
    this.bones = NAMES.map((name) =>
      [1, 2, 3].map((joint) => {
        const bone = hand.getObjectByName(`${name}${joint}`) as Bone;
        return { bone, rest: bone.quaternion.clone() };
      }),
    );
  }

  pose([thumb, ...fingers]: Fingers): void {
    for (const [i, bend] of fingers.entries()) {
      for (const [joint, { bone, rest }] of this.bones[i + 1].entries()) {
        bone.quaternion.copy(rest).slerp(this.straight, joint === 0 ? GATHER * Math.max(0, Math.min(1, bend)) : 0);
        this.bend(bone, BENDS.finger[joint] * bend);
      }
    }
    const out = ACROSS.up * Math.max(0, 1 - thumb * 2);
    for (const [joint, { bone, rest }] of this.bones[0].entries()) {
      if (joint === 0) bone.quaternion.setFromEuler(this.angles.set(0, ACROSS.over * thumb + out, -ACROSS.down * thumb, 'YZX')).multiply(rest);
      else bone.quaternion.copy(rest);
      this.bend(bone, BENDS.thumb[joint] * thumb);
    }
  }

  /** Towards the palm. */
  private bend(bone: Bone, angle: number): void {
    bone.quaternion.multiply(this.turn.setFromAxisAngle(ACROSS_FINGER, -angle));
  }
}

const ACROSS_FINGER = new THREE.Vector3(1, 0, 0);
