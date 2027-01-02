import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { bonesOf } from './bones';
import type { Bone } from './bones.types';
import type { GunPose } from './gun-pose.types';
import { shieldOpen } from './shield-open';

const PRONGS = 4;
/** How far the arms fold over the lens of the emitter. */
const FOLD_RAD = 1.35;
const SMALL = 0.7;
const SWITCH_ON_GLOW = 1.6;

/** The handle of the deflector: its arms unfold around the emitter. Same axes as gun-rig.ts. */
export class ShieldRig {
  private readonly bones: Map<string, Bone>;
  private readonly axis: ThreeObject;
  private readonly turn: ThreeObject;

  constructor(
    three: Three,
    readonly model: ThreeObject
  ) {
    this.bones = bonesOf(model);
    this.axis = new three.Vector3();
    this.turn = new three.Quaternion();
  }

  apply({ shield }: GunPose): void {
    const open = shieldOpen(shield);
    this.model.scale.setScalar(SMALL + (1 - SMALL) * open);
    for (let i = 0; i < PRONGS; i++) {
      const bone = this.bones.get(`prong${i}`);
      const angle = ((i + 0.5) / PRONGS) * Math.PI * 2;
      this.axis.set(-Math.sin(angle), 0, Math.cos(angle));
      bone?.node.quaternion.copy(bone.quaternion).multiply(this.turn.setFromAxisAngle(this.axis, (open - 1) * FOLD_RAD));
    }
    for (const material of this.model.userData['materials']) material.emissiveIntensity = 1 + Math.sin(Math.PI * open) * SWITCH_ON_GLOW;
  }
}
