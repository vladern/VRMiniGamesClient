import type { ThreeObject } from '../../../../../../shared/aframe/three.types';
import type { Thrown } from '../../../../../../shared/effects/blast.types';

export interface WreckPiece {
  mesh: ThreeObject;
  thrown: Thrown;
  /** Turn and size when it broke off. */
  rest: ThreeObject;
  size: ThreeObject;
}

export interface Wreck {
  pieces: readonly WreckPiece[];
  bornS: number;
  free: () => void;
}
