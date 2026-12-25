import type { Vec3 } from '../../domain/volt-bow.types';

export interface FlatAim {
  eye: Vec3;
  /** Where the pointer is, from the eye. */
  ray: Vec3;
  /** Where the bow floats. */
  rest: Vec3;
}

/** What the camera turns to by itself, when the run ends. */
export type FlatShow = 'gate' | 'sky';
