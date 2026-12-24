import { VOLLEY_SPREAD } from '../volt-bow.constants';
import type { Arrow, Shot } from '../volt-bow.types';
import { launchSpeed, tipAtLaunch } from './arrow-flight';
import { scale, unit } from './vec';

/** The arrows of one shot: one, or three that open like a fan. `nextId` gives each its number. */
export function launch({ pos, dir, pull, isCharged, archer = 0 }: Shot, isVolley: boolean, shot: number, nextId: () => number): Arrow[] {
  const aim = unit(dir);
  const speed = launchSpeed(pull);
  return (isVolley ? [0, -VOLLEY_SPREAD, VOLLEY_SPREAD] : [0]).map((turn) => {
    const way = unit({ x: aim.x * Math.cos(turn) - aim.z * Math.sin(turn), y: aim.y, z: aim.z * Math.cos(turn) + aim.x * Math.sin(turn) });
    return { id: nextId(), pos: tipAtLaunch(pos, way, pull), vel: scale(way, speed), dir: way, turn: { x: 0, y: 0, z: 0 }, isCharged, from: { ...pos }, ageS: 0, shot, archer };
  });
}
