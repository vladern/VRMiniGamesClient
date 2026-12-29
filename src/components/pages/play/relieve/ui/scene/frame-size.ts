/** Size to keep a frame at, no longer than `longSide`. */
export function frameSize(width: number, height: number, longSide: number): [number, number] {
  const shrink = Math.min(1, longSide / Math.max(width, height));
  return [Math.round(width * shrink), Math.round(height * shrink)];
}
