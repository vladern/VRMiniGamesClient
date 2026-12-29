import type { BenchWindow } from '../../../domain/bench.types';
import { mean } from '../../../domain/mean';
import { percentile } from '../../../domain/percentile';

/** Anything longer is the headset being taken off or a paused page, not a slow frame. */
const INTERRUPTION_MS = 2000;

/** Gathers raw samples and turns them into one summary per measuring window. */
export class BenchRecorder {
  private frames: number[] = [];
  private inferences: number[] = [];
  private latencies: number[] = [];
  private offsets: number[] = [];
  private missed = 0;
  private lastFrame = 0;
  private openedAt = 0;
  private video = { shown: 0, dropped: 0 };

  frame(time: number, periodMs: number): void {
    const elapsed = time - this.lastFrame;
    if (this.lastFrame > 0 && elapsed > 0 && elapsed < INTERRUPTION_MS) {
      this.frames.push(elapsed);
      this.missed += Math.max(0, Math.round(elapsed / periodMs) - 1);
    }
    this.lastFrame = time;
  }

  depthMap(inferenceMs: number, latencyMs: number): void {
    this.inferences.push(inferenceMs);
    this.latencies.push(latencyMs);
  }

  audioOffset(milliseconds: number): void {
    this.offsets.push(milliseconds);
  }

  open(now: number, video: { shown: number; dropped: number }): void {
    this.frames = [];
    this.inferences = [];
    this.latencies = [];
    this.offsets = [];
    this.missed = 0;
    this.openedAt = now;
    this.video = { ...video };
  }

  close(now: number, second: number, video: { shown: number; dropped: number }, batteryPercent: number | null): BenchWindow {
    const seconds = Math.max(0.001, (now - this.openedAt) / 1000);
    const active = this.frames.reduce((sum, value) => sum + value, 0) / 1000;
    const shown = video.shown - this.video.shown;
    const dropped = video.dropped - this.video.dropped;
    const result: BenchWindow = {
      second: Math.round(second),
      refreshHz: active > 0 ? this.frames.length / active : 0,
      missedRefreshRatio: this.frames.length > 0 ? this.missed / (this.frames.length + this.missed) : 0,
      worstFrameMs: this.frames.reduce((worst, value) => Math.max(worst, value), 0),
      videoFps: shown / seconds,
      droppedVideoRatio: shown + dropped > 0 ? dropped / (shown + dropped) : 0,
      depthMapsPerSecond: this.inferences.length / seconds,
      inferenceMs: mean(this.inferences),
      inferenceP95Ms: percentile(this.inferences, 0.95),
      depthLatencyMs: percentile(this.latencies, 0.95),
      audioVideoOffsetMs: mean(this.offsets),
      batteryPercent,
    };
    this.open(now, video);
    return result;
  }
}
