import { VOLLEY_SPREAD } from '../volt-bow.constants';
import type { Arrow, Shot, Vec3 } from '../volt-bow.types';
import { launchSpeed, tipAtLaunch } from './arrow-flight';
import { add, cross, dot, scale, sub, unit } from './vec';

const UPRIGHT: Vec3 = { x: 0, y: 1, z: 0 };

/** Where three arrows point. They open across the bow: side by side when it is upright, one over the other when it lies flat. */
export function fan(dir: Vec3, up: Vec3 = UPRIGHT): Vec3[] {
  const aim = unit(dir);
  const across = cross(unit(sub(up, scale(aim, dot(up, aim)))), aim);
  return [0, -VOLLEY_SPREAD, VOLLEY_SPREAD].map((turn) => add(scale(aim, Math.cos(turn)), scale(across, Math.sin(turn))));
}

/** The arrows of one shot: one, or three that open like a fan. `nextId` gives each its number. */
export function launch({ pos, dir, up, pull, isCharged, archer = 0 }: Shot, isVolley: boolean, shot: number, nextId: () => number): Arrow[] {
  const speed = launchSpeed(pull);
  return (isVolley ? fan(dir, up) : [unit(dir)]).map((way) => ({
    id: nextId(), pos: tipAtLaunch(pos, way, pull), vel: scale(way, speed), dir: way, turn: { x: 0, y: 0, z: 0 }, isCharged, from: { ...pos }, ageS: 0, shot, archer,
  }));
}
