import { clock } from './clock';
import type { Preparation } from './preparation.types';

const STEP_SECONDS = 5;

/** What to say while the depth of a film is worked out. The time goes in steps, so it doesn't dance. */
export function preparingWords({ share, secondsLeft }: Preparation): string {
  const words = `Getting the 3D ready: ${Math.floor(share * 100)} %`;
  return secondsLeft === null ? words : `${words} · about ${clock(Math.max(1, Math.ceil(secondsLeft / STEP_SECONDS)) * STEP_SECONDS)} left`;
}
