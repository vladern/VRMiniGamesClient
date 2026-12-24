import type { ViewTurn } from '../../../../../shared/aframe/view-turn';
import type { Vec3 } from '../../domain/ablast.types';
import type { ScreenPoint, Targets } from './aim.types';
import { onScreen } from './flat-view';
import type { FlatView } from './flat-view.types';
import { insideEdges } from './inside-edges';

/** Targets this close to the crosshair, in percent of the screen, are the one it is already on. */
const SAME = 3;
const STEPS = 12;

/** Where to put the crosshair for the next target to the right, or the first one after the last. */
export function nextTarget(from: ScreenPoint, { enemies, pickups }: Omit<Targets, 'bullets'>, view: FlatView, turn: ViewTurn): ScreenPoint | null {
  const points = [...enemies, ...pickups].flatMap((target) => crosshairOn(target, view, turn) ?? []).sort((a, b) => a.x - b.x);
  return points.find(({ x }) => x > from.x + SAME) ?? points[0] ?? null;
}

/** The view turns with the crosshair, so its place is where both agree: the target moves left as the crosshair goes right. */
function crosshairOn(target: Vec3, view: FlatView, turn: ViewTurn): ScreenPoint | null {
  const seenFrom = (x: number): ScreenPoint | null => onScreen(target, view, turn.angleFor(x / 50 - 1, view.halfWidth));
  let [low, high] = [0, 100];
  for (let i = 0; i < STEPS; i++) {
    const middle = (low + high) / 2;
    const seen = seenFrom(middle)?.x ?? (target.x > view.eye.x ? 100 : 0);
    if (seen > middle) low = middle;
    else high = middle;
  }
  const at = seenFrom(low);
  return at && { x: insideEdges(low), y: insideEdges(at.y) };
}
