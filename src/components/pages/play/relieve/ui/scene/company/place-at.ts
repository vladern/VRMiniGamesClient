import type { Object3D } from 'three';
import type { Pose } from '../../../domain/company/company.types';

export function placeAt(thing: Object3D, { at, turn }: Pose): void {
  thing.position.set(at.x, at.y, at.z);
  thing.quaternion.set(...turn);
}
