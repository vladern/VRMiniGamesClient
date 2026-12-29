import { apart, minus, plus, times } from '../snacks/points';
import type { Pose } from './company.types';

/** Share of the way that is left after a second. News come some twenty times a second, and this fills the gaps. */
const LEFT = 1e-7;
/** Metres. Farther than this they changed seats, and nobody flies over the rows. */
const JUMP = 1;

/** Moves a head or a hand a little towards where it was last seen. */
export function easePose(from: Pose, to: Pose, seconds: number): Pose {
  if (apart(from.at, to.at) > JUMP) return to;
  const share = 1 - LEFT ** seconds;
  const dot = from.turn.reduce((sum, value, i) => sum + value * to.turn[i], 0);
  // A turn and its opposite are the same one, and between them there is a short way and a long one.
  const side = dot < 0 ? -1 : 1;
  const turn = from.turn.map((value, i) => value + (to.turn[i] * side - value) * share);
  const size = Math.hypot(...turn) || 1;
  const [x, y, z, w] = turn;
  return { at: plus(from.at, times(minus(to.at, from.at), share)), turn: [x / size, y / size, z / size, w / size] };
}
