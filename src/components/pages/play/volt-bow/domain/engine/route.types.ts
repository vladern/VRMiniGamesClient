import type { Vec3 } from '../volt-bow.types';

export interface RoutePoint {
  pos: Vec3;
  /** Turn around the vertical, in radians; 0 looks to +Z. */
  yaw: number;
}
