import { LANTERN_SPEED } from '../volt-bow.constants';
import type { Lantern } from '../volt-bow.types';

/** One step of a lantern: across the yard, up and down with the wind. */
export function driftLantern(lantern: Lantern, dt: number): void {
  lantern.ageS += dt;
  lantern.pos.x += lantern.heading * LANTERN_SPEED * dt;
  lantern.pos.y = 1.2 + Math.sin(lantern.ageS * 1.3) * 0.35;
}
