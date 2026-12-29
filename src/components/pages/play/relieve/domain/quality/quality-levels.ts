import type { QualityChoice, QualityLevel } from './quality.types';

/**
 * From best to lightest. Measured against rendered scenes with their real depth, the size matters most (likeness 0.77 at
 * 518, 0.74 at 392, 0.71 at 336, 0.63 at 280 and 0.48 at 196). Under 336 the depth also comes and goes within a shot, which
 * is worse than having little of it, so what goes down from there is how often it is worked out: it follows what moves
 * between one map and the next. Last goes the film itself.
 */
export const QUALITY_LEVELS: readonly QualityLevel[] = [
  { depthSide: 518, mapsPerSecond: 6, pictureSide: 1920 },
  { depthSide: 392, mapsPerSecond: 5, pictureSide: 1920 },
  { depthSide: 336, mapsPerSecond: 3, pictureSide: 1920 },
  { depthSide: 336, mapsPerSecond: 2, pictureSide: 1920 },
  { depthSide: 336, mapsPerSecond: 1, pictureSide: 1920 },
  { depthSide: 336, mapsPerSecond: 1, pictureSide: 1280 },
];

/** Where each choice starts. The two best levels are too much for the graphics chip of a headset. */
export function startingLevel(choice: QualityChoice, isLightDevice: boolean): number {
  if (choice === 'light') return 4;
  if (choice === 'best') return isLightDevice ? 2 : 0;
  return isLightDevice ? 4 : 1;
}
