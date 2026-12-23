import type { AframeEntity } from '../../../../../shared/aframe/aframe.types';
import { controllerGamepad } from '../../../../../shared/aframe/controller-gamepad';
import { getThree } from '../../../../../shared/aframe/three-global';
import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import type { Vec3 } from '../../domain/volt-bow.types';
import type { HandPose } from './bow-hold.types';
import { HAND_FORWARD, HAND_UP } from './hand-axes.constants';

/** Pose of a controller, or null when it is off. */
export function handPose(entity: AframeEntity): HandPose | null {
  const three = getThree();
  const hand = entity.object3D;
  // Until a controller is on, A-Frame leaves its entity visible at the origin.
  if (!three || !hand?.visible || !controllerGamepad(entity, 'tracked-controls')) return null;
  hand.updateWorldMatrix(true, false);
  const turn = hand.getWorldQuaternion(new three.Quaternion());
  return {
    pos: plain(hand.getWorldPosition(new three.Vector3())),
    forward: turned(three, HAND_FORWARD, turn),
    up: turned(three, HAND_UP, turn),
  };
}

const plain = ({ x, y, z }: ThreeObject): Vec3 => ({ x, y, z });
const turned = (T: Three, { x, y, z }: Vec3, turn: ThreeObject): Vec3 => plain(new T.Vector3(x, y, z).normalize().applyQuaternion(turn));
