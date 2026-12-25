import type { Vec3 } from '../../../domain/volt-bow.types';

/** Something of the gate blows up. */
export interface FireBurst {
  type: 'blast';
  at: Vec3;
  size: number;
}
