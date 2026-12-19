import type { AblastState, Vec3 } from '../../domain/ablast.types';

/** Where a shot starts and the direction it goes. */
export interface AimRay {
  origin: Vec3;
  dir: Vec3;
}

/** Place on the game screen, in percent from the top left corner. */
export interface ScreenPoint {
  x: number;
  y: number;
}

export type Targets = Pick<AblastState, 'enemies' | 'pickups' | 'bullets'>;
