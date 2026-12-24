import type { Vec3 } from '../../../domain/volt-bow.types';

export interface Rocket {
  from: Vec3;
  to: Vec3;
  ageS: number;
  flightS: number;
  color: string;
}

export interface Burst {
  at: Vec3;
  ageS: number;
  colors: readonly [string, string];
  shape: 'ball' | 'ring' | 'willow';
  seed: number;
}

/** For the sounds. */
export interface FireworkEvent {
  type: 'rocket' | 'firework';
  at: Vec3;
}
