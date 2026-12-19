import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import type { EnemyKind } from '../../domain/pocket-ace.types';
import type { ModelRig } from './model-rig.types';

/** A destroyed enemy that is falling apart. */
export interface Wreck {
  readonly mesh: ThreeObject;
  readonly rig: ModelRig;
  readonly kind: EnemyKind;
  readonly lifeS: number;
  ageS: number;
  /** When its next small explosion comes. */
  nextBlastS: number;
}
