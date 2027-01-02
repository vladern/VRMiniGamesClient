import type { Vec3 } from '../ablast.types';

/** Unit vector to the head, its horizontal right axis and the distance. */
export interface AimFrame {
  f: Vec3;
  r: Vec3;
  len: number;
}

export interface EnemyShot {
  color?: string;
  ttl?: number;
  /** Boss ring and wall shots do not use up the wave's fire budget. */
  pattern?: boolean;
  /** Glues a gun instead of hurting. */
  web?: boolean;
}
