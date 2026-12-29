import type { DepthEstimator } from '../../../domain/ports/depth-estimator.port';
import type { DepthJobInfo } from './depth-feeder.types';

/** Keeps the newest frame at hand and gives it to the AI as soon as it is free, without going over the wanted rate. */
export class DepthFeeder {
  private readonly sent = new Map<number, DepthJobInfo>();
  private readonly period: number;
  private waiting: { frame: VideoFrame; time: number } | null = null;
  private jobs = 0;
  private nextJobAt = 0;

  constructor(
    private readonly depth: DepthEstimator,
    maxPerSecond: number,
  ) {
    this.period = 1000 / maxPerSecond;
  }

  /** Copies the reference to the frame, so the caller still has to close its own. */
  offer(frame: VideoFrame, time: number): void {
    this.waiting?.frame.close();
    this.waiting = { frame: frame.clone(), time };
  }

  feed(now: number): void {
    if (!this.waiting || !this.depth.idle || now < this.nextJobAt) return;
    const { frame, time } = this.waiting;
    this.waiting = null;
    // Counting from when it was due, not from now, keeps the average rate with any video.
    this.nextJobAt = Math.max(this.nextJobAt + this.period, now - this.period);
    this.sent.set(++this.jobs, { time, at: now });
    this.depth.send(this.jobs, frame);
  }

  /** The job a map belongs to, or undefined if the video jumped since. */
  finish(id: number): DepthJobInfo | undefined {
    const job = this.sent.get(id);
    this.sent.delete(id);
    return job;
  }

  clear(): void {
    this.sent.clear();
    this.waiting?.frame.close();
    this.waiting = null;
  }
}
