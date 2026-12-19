import { BAR_COUNT } from './dome-shader.constants';

const BEATS_PER_S = 2;

/** Bars that move to a steady beat, for when there is no music to follow. Low notes first. */
export function idleLevels(nowS: number): number[] {
  const beat = (1 - ((nowS * BEATS_PER_S) % 1)) ** 2;
  return Array.from({ length: BAR_COUNT }, (_, i) => {
    const sway = 0.5 + 0.5 * Math.sin(nowS * (1.3 + i * 0.37) + i * 1.9);
    return 0.12 + sway * 0.35 + beat * 0.35 * (1 - i / BAR_COUNT);
  });
}
