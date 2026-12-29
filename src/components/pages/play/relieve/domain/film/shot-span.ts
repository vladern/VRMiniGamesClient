import type { DepthSpan } from './depth-span.types';
import type { ShotStart } from './shot.types';

/** Maps this far in time count a bit over half of what the closest one does. */
const REACH_SECONDS = 2;

/**
 * The span of depth of a shot around `time`, out of its maps both before and after it. What comes later is known already,
 * so a shot has its relief from its first picture on, and it doesn't swell or shrink when something comes near.
 */
export function shotSpan(maps: readonly { time: number; span: DepthSpan; shot: ShotStart | null }[], index: number, time: number): DepthSpan {
  let first = index;
  while (first > 0 && !maps[first].shot) first--;
  let min = 0;
  let max = 0;
  let total = 0;
  for (let i = first; i < maps.length && (i <= index || !maps[i].shot); i++) {
    const { span } = maps[i];
    const weight = Math.exp(-(((maps[i].time - time) / REACH_SECONDS) ** 2) / 2) + 1e-6;
    min += span.min * weight;
    max += span.max * weight;
    total += weight;
  }
  return { min: min / total, max: max / total };
}
