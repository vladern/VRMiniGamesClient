import type { RouteId, Vec3 } from '../volt-bow.types';
import { ROUTES } from '../yard.constants';
import type { RoutePoint } from './route.types';
import { add, along, distance, scale, sub, unit } from './vec';

/** Corners are rounded over this many meters to each side. */
const ROUND_M = 0.9;
const SAMPLES = [-1, -0.6, -0.2, 0.2, 0.6, 1];

const LENGTHS = Object.fromEntries(Object.entries(ROUTES).map(([id, points]) => [id, points.slice(1).reduce((sum, p, i) => sum + distance(points[i], p), 0)])) as Record<RouteId, number>;

export const routeLength = (route: RouteId): number => LENGTHS[route];

/** Where a raider is after walking `at` meters, `lane` meters to the right of the middle of its way, and which way it looks. */
export function routePoint(route: RouteId, at: number, lane: number): RoutePoint {
  const points = SAMPLES.map((share) => straight(route, at + share * ROUND_M));
  const middle = scale(points.reduce(add), 1 / points.length);
  const ahead = sub(points[points.length - 1], points[0]);
  const way = unit({ ...ahead, y: 0 });
  return { pos: { x: middle.x - way.z * lane, y: middle.y, z: middle.z + way.x * lane }, yaw: Math.atan2(way.x, way.z) };
}

/** Beyond both ends it goes on straight. */
function straight(route: RouteId, at: number): Vec3 {
  const points = ROUTES[route];
  let left = at;
  for (let i = 0; ; i++) {
    const long = distance(points[i], points[i + 1]);
    if (left <= long || i === points.length - 2) return along(points[i], points[i + 1], left / long);
    left -= long;
  }
}
