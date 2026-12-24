import type { ThreeObject } from '../../../../../../shared/aframe/three.types';

export interface Arm {
  upper: ThreeObject;
  fore: ThreeObject;
}

export interface AvatarBody {
  head: ThreeObject;
  torso: ThreeObject;
  arms: Record<'left' | 'right', Arm>;
  /** The visor and the light of the chest take the color of the player. */
  look: ThreeObject;
}
