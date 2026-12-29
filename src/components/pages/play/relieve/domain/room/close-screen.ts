import type { ScreenShape } from './screen-shape.types';
import type { Stance } from './seat-transform.types';

/** Metres from the eyes: about where the lenses of the headset focus, so eyes aim and focus at much the same place. */
const DISTANCE = 2;

/**
 * The same screen brought up to the eyes, and smaller, so it looks exactly as big. Behind a screen far away there is
 * hardly any room for depth, as the eyes already look nearly straight ahead; behind a near one there is five times more.
 */
export function closeScreen(shape: ScreenShape, { x, y, z }: Pick<Stance, 'x' | 'y' | 'z'>): ScreenShape {
  const scale = DISTANCE / Math.hypot(x - shape.x, z - shape.z);
  const toward = (from: number, to: number): number => from + (to - from) * scale;
  return {
    width: shape.width * scale,
    height: shape.height * scale,
    radius: shape.radius * scale,
    x: toward(x, shape.x),
    centerY: toward(y, shape.centerY),
    z: toward(z, shape.z),
  };
}
