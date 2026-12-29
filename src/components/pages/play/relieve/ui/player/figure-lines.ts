import type { BenchWindow } from '../../domain/bench.types';

/** The latest figures, one per line, for the panel in the cinema and the page. `delay` is in seconds. */
export function figureLines(last: BenchWindow | undefined, delay: number): string[] {
  if (!last) return ['The first figures take about 15 seconds'];
  const lines = [
    `Refresh: ${last.refreshHz.toFixed(1)} Hz (${(last.missedRefreshRatio * 100).toFixed(1)}% missed)`,
    `Video: ${last.videoFps.toFixed(1)} fps (${(last.droppedVideoRatio * 100).toFixed(1)}% missed)`,
    `Depth: ${last.depthMapsPerSecond.toFixed(1)} maps/s, ${last.inferenceMs.toFixed(0)} ms each`,
    `Delay made up for: ${(delay * 1000).toFixed(0)} ms`,
  ];
  if (last.batteryPercent !== null) lines.push(`Battery: ${last.batteryPercent}%`);
  return lines;
}
