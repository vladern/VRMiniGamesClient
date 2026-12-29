/** Up to here the picture moves so little that the usual softness is enough. */
const GENTLE = 0.4;
/** As the separation of the views grows with the intensity. */
const CURVE = 0.75;

/** How many times softer the depth has to be with this intensity, so that outlines don't bend more because things move farther. */
export function softness(intensity: number): number {
  return Math.max(1, (intensity / GENTLE) ** CURVE);
}
