import type { Vec3 } from '../volt-bow.types';

/** Where a bow is, where it points and how far it is drawn. */
export interface DrawnBow {
  rest: Vec3;
  forward: Vec3;
  pull: number;
}
