import type { Vec3 } from '../../../domain/ablast.types';

export type ThreadKind = 'silk' | 'laser' | 'medicine';

export interface Thread {
  kind: ThreadKind;
  from: Vec3;
  to: Vec3;
}
