import type { DepthEstimator } from '../../../domain/ports/depth-estimator.port';
import type { AheadJob, AheadParts, AheadSettings } from './depth-ahead.types';

/** After running out in the middle of the film, it goes on with this much instead of making the viewer wait for all. */
const REFILL_SECONDS = 15;
/** Share of the time the AI may be busy at the film's own pace and still count as well ahead of it. */
const EASY_LOAD = 0.7;
const FASTEST = 3;
/** Faster than the film, to recover, but not so much that the AI keeps the GPU busy all the time. */
const CATCH_UP = 1.15;
/** A hole this long means that nobody was looking at the frames, for example while the headset view opened. */
const HOLE_SECONDS = 1;

/** Reads the film ahead of the viewer and gives the AI evenly spaced frames, so their depth is ready in time. */
export class DepthAhead {
  /** Times the film ran out of depth and had to stop. */
  waits = 0;
  private readonly sent = new Map<number, AheadJob>();
  private step: number;
  private jobs = 0;
  private next = 0;
  private soughtFor = -1;
  /** Seconds the AI takes with a frame, waits included. */
  private pace = 0.1;
  private done = 0;
  private goal: number;

  constructor(
    private readonly parts: AheadParts,
    private settings: AheadSettings,
  ) {
    this.step = 1 / settings.mapsPerSecond;
    this.goal = settings.seconds;
  }

  /** Seconds of film with their depth ready after `playhead`. Infinite once the end of the film is done. */
  margin(playhead: number): number {
    return this.parts.lead.ended && this.sent.size === 0 ? Infinity : Math.max(0, this.done - playhead);
  }

  isReady(playhead: number): boolean {
    const isEasy = this.pace * this.settings.mapsPerSecond < EASY_LOAD;
    const goal = isEasy ? Math.min(this.goal, this.settings.startSeconds) : this.goal;
    return this.margin(playhead) >= goal - this.step * 2;
  }

  /** The film had to stop. */
  wait(): void {
    this.waits++;
    this.goal = Math.min(this.settings.seconds, REFILL_SECONDS);
  }

  update(playhead: number, isPlaying: boolean, now: number): void {
    this.steer(playhead, isPlaying);
    const { depth, take, grab, mark } = this.parts;
    const time = take();
    if (time === null) return;
    if (time > this.next + HOLE_SECONDS && this.soughtFor !== this.next) {
      this.soughtFor = this.next;
      this.parts.lead.currentTime = this.next;
      return;
    }
    // The clock of the video and the time of its frames may differ by a hair.
    if (time < this.next - 0.001 || !depth.idle) return;
    this.next = time + this.step;
    const frame = grab();
    this.sent.set(++this.jobs, { time, at: now, mark: mark(frame) });
    depth.send(this.jobs, frame);
  }

  /** The job a map belongs to, or undefined if the film jumped since. */
  finish(id: number, now: number): AheadJob | undefined {
    const job = this.sent.get(id);
    if (!job) return undefined;
    this.sent.delete(id);
    this.done = job.time;
    this.pace += ((now - job.at) / 1000 - this.pace) * 0.2;
    return job;
  }

  /** Goes on from another point of the film. False if the depth there was ready already. */
  jump(time: number): boolean {
    const { maps, lead } = this.parts;
    if (maps.length > 0 && time >= maps[0].time - this.step && this.margin(time) > 0) return false;
    this.sent.clear();
    this.next = time;
    this.done = time;
    this.soughtFor = -1;
    this.goal = Math.min(this.settings.seconds, REFILL_SECONDS);
    lead.currentTime = time;
    return true;
  }

  /** Goes on with another AI, for example one that looks at a smaller picture. */
  change(depth: DepthEstimator, mapsPerSecond: number): void {
    this.parts.depth = depth;
    this.settings = { ...this.settings, mapsPerSecond };
    this.step = 1 / mapsPerSecond;
    this.sent.clear();
    if (this.done > 0) this.next = this.done + this.step;
    this.soughtFor = -1;
  }

  private steer(playhead: number, isPlaying: boolean): void {
    const { lead } = this.parts;
    const ahead = this.next - playhead;
    const { seconds } = this.settings;
    if (lead.ended) return;
    if (lead.paused) {
      if (ahead < seconds) void lead.play().catch(() => undefined);
    } else if (ahead > seconds + 1) {
      lead.pause();
    }
    // As fast as the AI can take it without spacing out the frames.
    let rate = Math.min(FASTEST, Math.max(0.5, 0.9 / (this.settings.mapsPerSecond * (this.pace + 0.02))));
    if (isPlaying) rate = ahead < seconds - 2 ? Math.min(CATCH_UP, Math.max(1, rate)) : 1;
    if (Math.abs(rate - lead.playbackRate) > 0.04) lead.playbackRate = rate;
  }
}
