import type { ScreenSettings, ScreenShape } from './screen-shape.types';

export const SCREEN_LIMITS = { size: [-2, 2], nearer: [0, 3] } as const;

const WIDTH = 10;
const HEIGHT = 5.63;
const RADIUS = 20;
const BOTTOM = 1.15;
const SIZE_STEP = 0.1;
const NEARER_STEP = 1.2;

/**
 * The largest screen where the picture fits. Its bottom edge always stays at the same height,
 * so it never covers the controls, which are under it.
 */
export function screenShape(aspect: number, { size, nearer }: Pick<ScreenSettings, 'size' | 'nearer'>): ScreenShape {
  const scale = 1 + size * SIZE_STEP;
  const width = Math.min(WIDTH, HEIGHT * aspect) * scale;
  const height = width / aspect;
  return { width, height, radius: RADIUS, x: 0, centerY: BOTTOM + height / 2, z: nearer * NEARER_STEP };
}
