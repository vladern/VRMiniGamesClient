import { flightPoint, launchSpeed } from '../../domain/engine/arrow-flight';
import { distance } from '../../domain/engine/vec';
import type { Vec3 } from '../../domain/volt-bow.types';
import type { BowHold } from './bow-hold.types';

/** Points of the path of an arrow, one every `everyM` meters or so, until it is under `floorY`. */
export function pathDots({ rest, forward, pull }: BowHold, floorY: number, everyM: number, max: number): Vec3[] {
  const speed = launchSpeed(pull);
  const dots: Vec3[] = [];
  let last = rest;
  for (let t = 0.01; dots.length < max && last.y > floorY; t += 0.01) {
    const at = flightPoint(rest, forward, speed, t);
    if (distance(at, last) < everyM) continue;
    dots.push(at);
    last = at;
  }
  return dots;
}
