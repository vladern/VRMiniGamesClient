import type { Vec3 } from '../../../domain/volt-bow.types';

/** The weight at the end of something that hangs, in the world. */
export interface Swing {
  at: Vec3;
  speed: Vec3;
}
