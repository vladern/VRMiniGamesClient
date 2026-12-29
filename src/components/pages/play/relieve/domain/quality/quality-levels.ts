import type { QualityChoice, QualityLevel } from './quality.types';

/** From best to lightest. What goes down first is the depth, then how often it is worked out, and last the film itself. */
export const QUALITY_LEVELS: readonly QualityLevel[] = [
  { depthSide: 392, mapsPerSecond: 8, pictureSide: 1920 },
  { depthSide: 280, mapsPerSecond: 6, pictureSide: 1920 },
  { depthSide: 196, mapsPerSecond: 5, pictureSide: 1920 },
  { depthSide: 196, mapsPerSecond: 3, pictureSide: 1920 },
  { depthSide: 196, mapsPerSecond: 3, pictureSide: 1280 },
];

/** Where each choice starts. A Quest 3 misses the fewest refreshes at 196 pixels. */
export function startingLevel(choice: QualityChoice, isLightDevice: boolean): number {
  if (choice === 'best') return 0;
  if (choice === 'light') return 3;
  return isLightDevice ? 2 : 1;
}
