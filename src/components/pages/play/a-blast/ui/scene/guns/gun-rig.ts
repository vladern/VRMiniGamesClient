import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { bonesOf } from './bones';
import type { Bone } from './bones.types';
import type { GunPose } from './gun-pose.types';
import { RAIL_COIL_M, SLIDE_M, TRIGGER_RAD, TWIRL_PIVOT } from './guns.constants';

const PETALS = 6;
const PETAL_RAD = 0.24;
const RAIL_GAP_M = 0.0055;
const SHOT_GLOW = 2.2;

/**
 * The moving pieces of a gun. Its bones keep the axes of scripts/blender/gun_parts.py: X to the side, +Y to the back and
 * +Z up.
 */
export class GunRig {
  private readonly bones: Map<string, Bone>;
  private readonly axis: ThreeObject;
  private readonly turn: ThreeObject;
  private readonly shift: ThreeObject;

  constructor(
    three: Three,
    readonly model: ThreeObject,
    private readonly weapon: AblastWeaponId
  ) {
    this.bones = bonesOf(model);
    this.axis = new three.Vector3();
    this.turn = new three.Quaternion();
    this.shift = new three.Vector3();
  }

  apply(pose: GunPose): void {
    this.twirl(pose.twirlRad);
    this.rotate('trigger', 1, 0, 0, pose.trigger * TRIGGER_RAD);
    this.move('slide', pose.slide * SLIDE_M[this.weapon], 0);
    if (this.weapon === 'rapid') this.rotate('barrels', 0, 1, 0, pose.spinRad);
    if (this.weapon === 'spread') this.openMouth(pose);
    if (this.weapon === 'rail') this.openRails(pose);
    for (const material of this.model.userData['materials']) material.emissiveIntensity = 1 + pose.glow * SHOT_GLOW;
  }

  private openMouth({ open, drumRad }: GunPose): void {
    this.rotate('drum', 0, 1, 0, drumRad);
    for (let i = 0; i < PETALS; i++) {
      const angle = ((i + 0.5) / PETALS) * Math.PI * 2;
      this.rotate(`petal${i}`, -Math.sin(angle), 0, Math.cos(angle), open * PETAL_RAD);
    }
  }

  private openRails({ open }: GunPose): void {
    this.move('rail-top', 0, open * RAIL_GAP_M);
    this.move('rail-bottom', 0, -open * RAIL_GAP_M);
    this.move('coil', open * RAIL_COIL_M, 0);
  }

  /** The whole gun around the finger on the trigger, with the muzzle going up first. */
  private twirl(angle: number): void {
    const bone = this.bones.get('frame');
    if (!bone) return;
    const { y, z } = TWIRL_PIVOT;
    this.turn.setFromAxisAngle(this.axis.set(1, 0, 0), -angle);
    bone.node.quaternion.copy(bone.quaternion).multiply(this.turn);
    this.shift.set(0, -y, -z).applyQuaternion(this.turn);
    this.shift.y += y;
    this.shift.z += z;
    bone.node.position.copy(bone.position).add(this.shift.applyQuaternion(bone.quaternion));
  }

  private rotate(name: string, x: number, y: number, z: number, angle: number): void {
    const bone = this.bones.get(name);
    if (!bone) return;
    bone.node.quaternion.copy(bone.quaternion).multiply(this.turn.setFromAxisAngle(this.axis.set(x, y, z), angle));
  }

  private move(name: string, back: number, up: number): void {
    const bone = this.bones.get(name);
    bone?.node.position.set(bone.position.x, bone.position.y + back, bone.position.z + up);
  }
}
