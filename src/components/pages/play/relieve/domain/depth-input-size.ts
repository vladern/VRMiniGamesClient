/** The depth model works on 14-pixel patches. */
const PATCH = 14;

export function depthInputSize(videoWidth: number, videoHeight: number, longSide: number): { width: number; height: number } {
  const scale = longSide / Math.max(videoWidth, videoHeight);
  const snap = (value: number): number => Math.max(PATCH, Math.round(value / PATCH) * PATCH);
  return { width: snap(videoWidth * scale), height: snap(videoHeight * scale) };
}
