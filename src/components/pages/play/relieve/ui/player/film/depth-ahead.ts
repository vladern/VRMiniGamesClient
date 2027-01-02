import type { Preparation } from '../../../domain/watched/preparation.types';
import type { ShotStart } from '../../../domain/film/shot.types';
import type { DepthEstimator } from '../../../domain/ports/depth-estimator.port';
import { WorkShare } from '../../../domain/quality/work-share';
import { enoughToStart } from '../../../domain/watched/enough-to-start';
import type { AheadFrame, AheadJob, AheadParts, AheadSettings, DepthReading } from './depth-ahead.types';

/** After running out in the middle of the film, it goes on with this much instead of making the viewer wait for all. */
const REFILL_SECONDS = 15;
/** The same after a jump on a headset, where the AI goes slower while the film plays. */
const GENTLE_REFILL_SECONDS = 60;
/** For somebody who doesn't want to wait. */
const HURRY_SECONDS = 3;
/** Share of the time the AI may be busy at the film's own pace and still count as well ahead of it. */
const EASY_LOAD = 0.7;
const FASTEST = 3;
/** With nothing on show the video player of a headset has more to give, and with the film on, less. */
const GENTLE_FASTEST = { stopped: 4, playing: 1.6 };
/** The speed while the film plays changes from one moment to the next. */
const LEAST_TIMED_PLAYING_MS = 20_000;
/** Before this the speed of the AI can't be told. */
const LEAST_TIMED_MS = 2000;
/** Faster than the film, to recover, but not so much that the AI keeps the GPU busy all the time. */
const CATCH_UP = 1.15;
/** With this much ready there is no hurry: the less the AI does while the film plays, the smoother it goes. */
const AMPLE_SECONDS = 20;
/** A hole this long means that nobody was looking at the frames, for example while the headset view opened or the AI got going. */
const HOLE_SECONDS = 0.5;
/** Frames being compared at once. The video player has few to lend. */
const MOST_LOOKED_AT = 2;
/** To find the cuts it isn't necessary to look at every frame, and each one takes its time to upload. */
const LOOK_EVERY_SECONDS = 0.12;
/** While a headset draws the film. Where exactly the cut is, the pictures tell afterwards. */
const GENTLE_LOOK_EVERY_SECONDS = 0.2;

/** Reads the film ahead of the viewer and gives the AI evenly spaced frames, and the first one of every shot, so their depth is ready in time. */
export class DepthAhead implements DepthReading {
  /** Times the film ran out of depth and had to stop. */
  waits = 0;
  private readonly sent = new Map<number, AheadJob>();
  private step: number;
  private jobs = 0;
  private next = 0;
  /** Frames before this one belong to the way to it. */
  private from = 0;
  private lookedAt = 0;
  /** Goes up with every jump, to tell what was asked before it. */
  private trip = 0;
  private lastSeen = 0;
  private waiting: AheadFrame | null = null;
  private shot: ShotStart | null = null;
  /** The next map is the first of another AI, whose values can't be compared with those of the one before. */
  private isAnother = false;
  private soughtFor = -1;
  /** Seconds the AI takes with a frame, waits included. */
  private pace = 0.1;
  private done = 0;
  private goal: number;
  private hasPlayed = false;
  private isPlaying = false;
  private readonly share = new WorkShare();
  /** Where it was when it last began to work without a rest. */
  private since: { at: number; done: number } | null = null;
  /** Seconds of film made ready in each second. */
  private speed = 0;

  constructor(
    private readonly parts: AheadParts,
    private settings: AheadSettings,
  ) {
    this.step = 1 / settings.mapsPerSecond;
    this.goal = this.enough(0);
  }

  /** Seconds of film with their depth ready after `playhead`. Infinite once the end of the film is done. */
  margin(playhead: number): number {
    const isDone = this.parts.lead.ended && this.sent.size === 0 && this.lookedAt === 0 && !this.waiting;
    return isDone ? Infinity : Math.max(0, this.done - playhead);
  }

  isReady(playhead: number): boolean {
    const isEasy = !this.settings.isGentle && this.pace * this.settings.mapsPerSecond < EASY_LOAD;
    const goal = isEasy ? Math.min(this.goal, this.settings.startSeconds) : this.goal;
    return this.margin(playhead) >= goal - this.step * 2 || this.isFull(playhead);
  }

  /** The film had to stop. */
  wait(playhead: number): void {
    this.waits++;
    this.goal = this.settings.isGentle ? this.enough(playhead) : this.refill;
  }

  /** Starts with what there is. */
  hurry(): void {
    this.goal = HURRY_SECONDS;
  }

  /** How far it is from being ready, or null if it is. */
  preparation(playhead: number, duration: number): Preparation | null {
    if (this.isReady(playhead)) return null;
    const total = Math.max(this.step, Math.min(this.goal, duration - playhead));
    const left = Math.max(0, total - this.margin(playhead));
    return { share: 1 - left / total, secondsLeft: this.speed > 0 ? left / this.speed : null };
  }

  update(playhead: number, isPlaying: boolean, now: number, refreshAt = now): void {
    if (this.settings.isGentle) {
      if (isPlaying) this.share.refresh(refreshAt);
      this.parts.depth.ease(isPlaying ? this.share.rest : null);
    }
    this.hasPlayed ||= isPlaying;
    // It goes at another speed.
    if (isPlaying !== this.isPlaying) this.since = null;
    this.isPlaying = isPlaying;
    if (this.isFull(playhead)) {
      this.rest();
      return;
    }
    this.steer(playhead, isPlaying);
    this.sendWaiting(now);
    const time = this.parts.take();
    if (time === null) return;
    if (time > this.next + HOLE_SECONDS && this.soughtFor !== this.next && !this.waiting && this.lookedAt === 0) {
      this.soughtFor = this.next;
      this.parts.lead.currentTime = this.next;
      return;
    }
    // The clock of the video and the time of its frames may differ by a hair.
    if (time < this.from - 0.001 || this.lookedAt === MOST_LOOKED_AT) return;
    if (time < this.next - 0.001 && Math.abs(time - this.lastSeen) < (isPlaying && this.settings.isGentle ? GENTLE_LOOK_EVERY_SECONDS : LOOK_EVERY_SECONDS)) return;
    const frame = this.parts.grab();
    if (frame) void this.look({ frame, time }, now);
  }

  /** Stops reading until the next update. */
  rest(): void {
    this.since = null;
    if (!this.parts.lead.paused) this.parts.lead.pause();
  }

  /** Lets go of the frames it holds. */
  dispose(): void {
    this.forget();
  }

  /** The job a map belongs to, or undefined if the film jumped since. */
  finish(id: number, now: number): AheadJob | undefined {
    const job = this.sent.get(id);
    if (!job) return undefined;
    this.sent.delete(id);
    this.done = job.time;
    this.pace += ((now - job.at) / 1000 - this.pace) * 0.2;
    this.since ??= { at: now, done: this.done };
    const worked = now - this.since.at;
    const speed = ((this.done - this.since.done) * 1000) / worked;
    if (worked > LEAST_TIMED_MS) this.speed = speed;
    if (this.isPlaying && worked > LEAST_TIMED_PLAYING_MS) this.settings.playSpeed.keep(speed);
    return job;
  }

  /** Goes on from another point of the film. False if the depth there was ready already. */
  jump(time: number): boolean {
    const { maps, lead } = this.parts;
    if (maps.length > 0 && time >= maps[0].time - this.step && this.margin(time) > 0) return false;
    this.forget();
    this.next = time;
    this.from = time;
    this.lastSeen = time;
    this.done = time;
    this.soughtFor = -1;
    this.since = null;
    // A film that goes on from another day is only beginning.
    this.goal = this.hasPlayed ? this.refill : this.enough(time);
    lead.currentTime = time;
    return true;
  }

  /** The depth up to `time` was made on another day, so it goes on from there. */
  resume(time: number): void {
    this.forget();
    this.done = time;
    this.next = time + this.step;
    this.from = this.next;
    this.lastSeen = time;
    this.soughtFor = -1;
    this.isAnother = true;
    this.parts.lead.currentTime = this.next;
  }

  setRate(mapsPerSecond: number): void {
    this.settings = { ...this.settings, mapsPerSecond };
    this.step = 1 / mapsPerSecond;
  }

  /** Goes on with another AI, for example one that looks at a smaller picture. */
  change(depth: DepthEstimator, mapsPerSecond: number): void {
    this.parts.depth = depth;
    this.setRate(mapsPerSecond);
    this.forget();
    this.isAnother = true;
    if (this.done > 0) this.next = this.done + this.step;
    this.from = this.next;
    this.soughtFor = -1;
  }

  /** Another map would throw away one that hasn't been seen: a film with many cuts needs more of them. */
  private isFull(playhead: number): boolean {
    const { maps, room } = this.parts;
    return maps.length >= room - this.sent.size && maps.length > 1 && maps[1].time > playhead;
  }

  private enough(from: number): number {
    const { isGentle, enoughSeconds, playSpeed } = this.settings;
    return isGentle ? enoughToStart(this.parts.lead.duration - from, playSpeed.read(), enoughSeconds) : enoughSeconds;
  }

  private get refill(): number {
    return Math.min(this.settings.enoughSeconds, this.settings.isGentle ? GENTLE_REFILL_SECONDS : REFILL_SECONDS);
  }

  /** Picks the frames whose turn it is and those that start a shot. */
  private async look(picked: AheadFrame, now: number): Promise<void> {
    const { trip } = this;
    this.lookedAt++;
    // A film whose frames can't be compared still has its depth.
    const isCut = await this.parts.isCut(picked.frame).catch(() => false);
    if (trip !== this.trip) {
      picked.frame.close();
      return;
    }
    this.lookedAt--;
    if (isCut) this.shot = { after: this.shot?.after ?? this.lastSeen, from: picked.time };
    this.lastSeen = picked.time;
    const isTurn = picked.time >= this.next - 0.001 && !this.waiting;
    if (!isCut && !isTurn) {
      picked.frame.close();
      return;
    }
    this.waiting?.frame.close();
    this.waiting = picked;
    this.sendWaiting(now);
  }

  private sendWaiting(now: number): void {
    const { waiting } = this;
    const { depth, mark } = this.parts;
    if (!waiting || !depth.idle) return;
    const { frame, time } = waiting;
    const shot = this.shot ?? (this.isAnother ? { after: this.done, from: time } : null);
    this.isAnother = false;
    this.waiting = null;
    this.shot = null;
    this.next = time + this.step;
    this.sent.set(++this.jobs, { time, at: now, mark: mark(frame), shot });
    depth.send(this.jobs, frame, shot !== null);
  }

  private forget(): void {
    this.trip++;
    this.lookedAt = 0;
    this.sent.clear();
    this.waiting?.frame.close();
    this.waiting = null;
    this.shot = null;
  }

  private steer(playhead: number, isPlaying: boolean): void {
    const { lead } = this.parts;
    const ahead = this.next - playhead;
    const { seconds, isGentle, mapsPerSecond } = this.settings;
    if (lead.ended) return;
    if (lead.paused) {
      if (ahead < seconds) void lead.play().catch(() => undefined);
    } else if (ahead > seconds + 1) {
      lead.pause();
    }
    // As fast as the AI can take it without spacing out the frames, once it has got going.
    const fastest = isGentle ? GENTLE_FASTEST[isPlaying ? 'playing' : 'stopped'] : FASTEST;
    let rate = this.done === this.from ? 1 : Math.min(fastest, Math.max(isGentle ? 0.25 : 0.5, 0.9 / (mapsPerSecond * (this.pace + 0.02))));
    if (isPlaying && !isGentle) rate = ahead < Math.min(AMPLE_SECONDS, seconds - 2) ? Math.min(CATCH_UP, Math.max(1, rate)) : 1;
    if (Math.abs(rate - lead.playbackRate) > 0.04) lead.playbackRate = rate;
  }
}
