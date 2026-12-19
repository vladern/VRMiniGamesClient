import { distance } from '../../../domain/engine/vec';
import type { Vec3 } from '../../../domain/pocket-ace.types';

export function near(a: Vec3, b: Vec3, reach: number): boolean {
  return distance(a, b) < reach;
}
