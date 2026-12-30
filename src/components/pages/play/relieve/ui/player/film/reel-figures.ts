import type { ReelFigures } from './film-reel.types';
import type { MeasuredReel } from './reel-figures.types';

export function reelFigures({ ai, watcher, ahead, delay, cuts, log: { flatAt, failures }, position }: MeasuredReel): ReelFigures {
  return {
    ai, delay: delay.value, delayChanges: delay.changes, cuts, flatAt, failures,
    shown: watcher.presented,
    dropped: watcher.skipped,
    frameSource: watcher.source,
    margin: ahead?.margin(position) ?? null,
    waits: ahead?.waits ?? 0,
  };
}
