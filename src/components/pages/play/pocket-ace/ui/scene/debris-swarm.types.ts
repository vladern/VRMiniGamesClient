import type { Vec3 } from '../../domain/pocket-ace.types';

/** One loose chip of an explosion. */
export interface Chip {
  pos: Vec3;
  vel: Vec3;
  readonly size: number;
  readonly spin: number;
  readonly lifeS: number;
  readonly color: string;
  ageS: number;
}
