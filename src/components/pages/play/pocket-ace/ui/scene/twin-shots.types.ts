import type { Vec3 } from '../../domain/pocket-ace.types';

/** How one shot left the ship. */
export interface TwinLaunch {
  /** Tip of each gun at that moment. */
  readonly guns: readonly Vec3[];
  readonly start: Vec3;
  readonly meet: Vec3;
  readonly meetM: number;
}
