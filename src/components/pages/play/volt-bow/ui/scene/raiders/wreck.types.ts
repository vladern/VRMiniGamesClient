import type { ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { RaiderKind, Vec3 } from '../../../domain/volt-bow.types';
import type { RaiderPart } from './raider-pose.types';

/** A part that flies off a broken robot. */
export interface Wreck {
  kind: RaiderKind;
  part: RaiderPart;
  /** Object with its position, turn and scale. */
  at: ThreeObject;
  speed: Vec3;
  spin: Vec3;
  ageS: number;
}
