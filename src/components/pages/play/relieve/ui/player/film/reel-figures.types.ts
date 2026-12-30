import type { DepthReady } from '../../../domain/ports/depth-estimator.port';
import type { DepthReading } from './depth-ahead.types';
import type { DepthLog } from './depth-log';
import type { FrameWatcher } from './frame-watcher';
import type { LiveDelay } from './live-delay';

/** Where the figures of a film are taken from. */
export interface MeasuredReel {
  ai: DepthReady | null;
  watcher: FrameWatcher;
  ahead: DepthReading | null;
  delay: LiveDelay;
  cuts: number;
  log: DepthLog;
  position: number;
}
