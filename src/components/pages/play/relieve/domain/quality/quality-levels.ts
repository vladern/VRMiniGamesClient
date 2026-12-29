import type { QualityChoice, QualityLevel } from './quality.types';

/**
 * From best to lightest. Measured against rendered scenes with their real depth, the size matters most (likeness 0.77 at
 * 518, 0.74 at 392, 0.71 at 336, 0.63 at 280 and 0.48 at 196). As the depth follows what moves, 2 maps per second are
 * nearly as good as 3. What goes down first is the depth, then how often it is worked out, and last the film itself.
 */
export const QUALITY_LEVELS: readonly QualityLevel[] = [
  { depthSide: 518, mapsPerSecond: 6, pictureSide: 1920 },
  { depthSide: 392, mapsPerSecond: 5, pictureSide: 1920 },
  { depthSide: 336, mapsPerSecond: 3, pictureSide: 1920 },
  { depthSide: 336, mapsPerSecond: 2, pictureSide: 1920 },
  { depthSide: 280, mapsPerSecond: 2, pictureSide: 1920 },
  { depthSide: 196, mapsPerSecond: 2, pictureSide: 1920 },
  { depthSide: 196, mapsPerSecond: 2, pictureSide: 1280 },
];

/**
 * Where each choice starts. The two best levels are too much for the graphics chip of a headset. By itself it starts
 * there at 196 pixels, the size that ran smoothly on a Quest 3: while the AI looks at a picture, nothing else is drawn.
 */
export function startingLevel(choice: QualityChoice, isLightDevice: boolean): number {
  if (choice === 'light') return 5;
  if (choice === 'best') return isLightDevice ? 2 : 0;
  return isLightDevice ? 5 : 1;
}
