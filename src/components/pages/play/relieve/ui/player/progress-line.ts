import type { Progress } from './progress-line.types';

/** What the player is doing, in one line for the panel and the page. */
export function progressLine({ isPreparing, isWaiting, isComparing, isFinished, minutes, total }: Progress): string {
  if (isPreparing) return 'Getting the 3D ready before it plays';
  if (isWaiting) return 'Waiting for more 3D';
  if (isComparing) return 'Keep watching: it moves on by itself';
  if (isFinished) return 'Test finished: you can leave now';
  return minutes === null ? 'Ready to play' : `${minutes.toFixed(1)} of ${total} minutes`;
}
