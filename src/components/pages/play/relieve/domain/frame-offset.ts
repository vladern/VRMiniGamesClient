/** Seconds between what is heard and the time a frame should be on screen; zero while it is due. */
export function frameOffset(frames: readonly { time: number }[], shown: { time: number }, heard: number): number {
  let length = Infinity;
  for (let i = 1; i < frames.length; i++) length = Math.min(length, frames[i].time - frames[i - 1].time);
  if (!Number.isFinite(length)) length = 0;
  return Math.max(0, shown.time - heard, heard - (shown.time + length));
}
