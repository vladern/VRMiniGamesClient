import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import { TextPlate } from '../../../../../../shared/aframe/text-plate';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { BowPose } from '../../../domain/coop/coop.types';
import { FULL_DRAW_M, STRING_REST_M } from '../../../domain/engine/bow-draw.constants';
import { add, scale, sub, turned } from '../../../domain/engine/vec';
import type { Vec3 } from '../../../domain/volt-bow.types';
import type { BowHold } from '../../input/bow-hold.types';
import { REST_OVER_GRIP_M } from '../../input/hand-axes.constants';
import type { Partner } from '../../online/coop-link.types';
import { BowRig } from '../bow/bow-rig';
import { MODELS } from '../models.constants';
import { CYAN, PINK } from '../palette.constants';
import { elbowAt, withinReach } from './arm-reach';
import type { Arm, AvatarBody } from './partner-avatar.types';

/* Places of the model, seen from its own axes. They match scripts/blender/archer_parts.py. */
const NECK_Y = 1.5;
const EYE_FROM_NECK = { x: 0, y: 0.155, z: 0.095 };
const SHOULDER = { x: 0.205, y: 1.405, z: -0.008 };

/** With the bow drawn, one stands sideways. */
const SIDEWAYS = 0.95;
const TURN_SPEED = 7;
const TAG_OVER_EYES_M = 0.42;

/** The friend on the wall: a hooded robot that moves its head and its hands like they do, with a bow of its own. */
export class PartnerAvatar {
  readonly group: ThreeObject;
  private readonly bow: BowRig;
  private readonly tag: TextPlate;
  private readonly way: ThreeObject;
  private readonly down: ThreeObject;
  private body: AvatarBody | null = null;
  private yaw = Math.PI;
  private pulled = 0;

  constructor(
    T: Three,
    private readonly library: ModelLibrary
  ) {
    this.group = new T.Group();
    this.group.visible = false;
    this.bow = new BowRig(T, library);
    this.tag = new TextPlate(T, 1.1, 0.14, 704, 90);
    this.group.add(this.bow.group, this.tag.mesh);
    this.way = new T.Vector3();
    this.down = new T.Vector3(0, -1, 0);
  }

  shoot(): void {
    this.bow.shoot();
  }

  /** Returns how they hold the bow, for the arrow. */
  draw(partner: Partner | null, eye: Vec3, dt: number, nowS: number): BowHold | null {
    this.group.visible = partner !== null;
    if (!partner) return null;
    this.body ??= this.load();
    const { pose, name, seat } = partner;
    const color = seat === 0 ? CYAN : PINK;
    this.tag.write([name.toUpperCase()], color);
    this.tag.mesh.position.set(pose.eye.x, pose.eye.y + TAG_OVER_EYES_M, pose.eye.z);
    this.tag.mesh.lookAt(eye.x, eye.y, eye.z);
    const neck = this.stand(partner, dt);
    const hold = pose.bow && this.take(pose.bow, neck);
    this.bow.draw(hold, dt, nowS);
    this.body?.look.emissive.set(color);
    return hold;
  }

  dispose(): void {
    this.bow.dispose();
    this.tag.mesh.geometry.dispose();
    this.tag.mesh.material.dispose();
    this.tag.dispose();
  }

  private load(): AvatarBody | null {
    const model = this.library.copy(MODELS.archer);
    if (!model) return null;
    const [head, torso, upper, fore] = ['head', 'torso', 'upper', 'fore'].map((part) => model.getObjectByName(part));
    const arm = (): Arm => {
      const pair = { upper: upper.clone(), fore: fore.clone() };
      this.group.add(pair.upper, pair.fore);
      return pair;
    };
    const arms = { left: arm(), right: arm() };
    this.group.add(head, torso);
    head.rotation.order = 'YXZ';
    return { head, torso, arms, look: model.userData['materials'][0] };
  }

  /** Puts the head where the eyes are, and the body under it. Returns the place of the neck. */
  private stand({ pose: { eye, ahead, bow } }: Partner, dt: number): Vec3 {
    const looks = Math.atan2(ahead.x, ahead.z);
    const pitch = -Math.asin(Math.max(-1, Math.min(1, ahead.y)));
    this.pulled += ((bow?.pull ?? 0) - this.pulled) * Math.min(1, dt * TURN_SPEED);
    const aims = bow && this.pulled > 0.05 ? Math.atan2(bow.forward.x, bow.forward.z) : looks;
    const goal = aims + (bow?.isMirrored ? SIDEWAYS : -SIDEWAYS) * Math.min(1, this.pulled * 2);
    this.yaw += Math.atan2(Math.sin(goal - this.yaw), Math.cos(goal - this.yaw)) * Math.min(1, dt * TURN_SPEED);
    const { x, y, z } = EYE_FROM_NECK;
    const leaning = { x, y: y * Math.cos(pitch) - z * Math.sin(pitch), z: y * Math.sin(pitch) + z * Math.cos(pitch) };
    const neck = sub(eye, turned(leaning, looks));
    if (!this.body) return neck;
    const { head, torso } = this.body;
    head.position.set(neck.x, neck.y, neck.z);
    head.rotation.set(pitch, looks, 0);
    torso.position.set(neck.x, 0, neck.z);
    torso.rotation.y = this.yaw;
    // Taller and shorter people, and the ones who play sitting down.
    torso.scale.y = Math.max(0.5, neck.y / NECK_Y);
    return neck;
  }

  private take({ rest, forward, up, pull, isCharged, isMirrored, hand, arrow }: BowPose, neck: Vec3): BowHold {
    const shoulder = (side: 1 | -1): Vec3 => add({ x: neck.x, y: 0, z: neck.z }, turned({ ...SHOULDER, x: SHOULDER.x * side, y: (SHOULDER.y * neck.y) / NECK_Y }, this.yaw));
    // The model looks to +Z, so its left hand is on +X.
    const bowSide = isMirrored ? -1 : 1;
    const grip = sub(rest, scale(up, REST_OVER_GRIP_M));
    // On a flat screen the bow floats further than an arm is long.
    const near = sub(withinReach(shoulder(bowSide), grip), grip);
    const held = add(rest, near);
    const nock = pull > 0 ? sub(held, scale(forward, STRING_REST_M + pull * FULL_DRAW_M)) : withinReach(shoulder(bowSide === 1 ? -1 : 1), add(hand, near));
    if (this.body) {
      const { left, right } = this.body.arms;
      this.reach(bowSide === 1 ? left : right, shoulder(bowSide), add(grip, near), bowSide);
      this.reach(bowSide === 1 ? right : left, shoulder(bowSide === 1 ? -1 : 1), withinReach(shoulder(bowSide === 1 ? -1 : 1), nock), bowSide === 1 ? -1 : 1);
    }
    return { rest: held, forward, up, pull, isDrawing: pull > 0, isCharged, isMirrored, isInReach: false, arrow: arrow && { nock, dir: arrow } };
  }

  private reach({ upper, fore }: Arm, shoulder: Vec3, hand: Vec3, side: 1 | -1): void {
    const elbow = elbowAt(shoulder, hand, turned({ x: side * 0.7, y: -0.8, z: -0.2 }, this.yaw));
    this.point(upper, shoulder, elbow);
    this.point(fore, elbow, hand);
  }

  private point(bone: ThreeObject, from: Vec3, to: Vec3): void {
    bone.position.set(from.x, from.y, from.z);
    bone.quaternion.setFromUnitVectors(this.down, this.way.set(to.x - from.x, to.y - from.y, to.z - from.z).normalize());
  }
}
