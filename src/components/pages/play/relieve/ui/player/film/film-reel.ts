import type { Texture } from 'three';
import { around } from '../../../domain/around';
import { CutWatcher } from '../../../domain/cut-watcher';
import { depthInputSize } from '../../../domain/depth-input-size';
import { FilmClock } from '../../../domain/film/film-clock';
import { viewAspect } from '../../../domain/film/view-aspect';
import { frameOffset } from '../../../domain/frame-offset';
import { nearestTo } from '../../../domain/nearest-to';
import { newestAt } from '../../../domain/newest-at';
import { percentile } from '../../../domain/percentile';
import type { DepthEstimator, DepthReady } from '../../../domain/ports/depth-estimator.port';
import type { QualityLevel } from '../../../domain/quality/quality.types';
import { reliefOf } from '../../../domain/relief-of';
import type { Preparation } from '../../../domain/watched/preparation.types';
import { steadyDelay } from '../../../domain/steady-delay';
import { DepthStore } from '../../scene/depth-store';
import { FrameGlance } from '../../scene/frame-glance';
import { frameSize } from '../../scene/frame-size';
import { FrameStore } from '../../scene/frame-store';
import type { BenchRecorder } from '../measure/bench-recorder';
import { AS_WATCHED } from '../measure/tuning';
import type { DepthSettings, Trial } from '../measure/tuning.types';
import { DelayedAudio } from './delayed-audio';
import type { DepthAhead } from './depth-ahead';
import { DepthFeeder } from './depth-feeder';
import type { FilmReelSettings, ReelFigures } from './film-reel.types';
import type { OpenVideo, VideoSource } from './film.types';
import { FrameWatcher } from './frame-watcher';
import { openAhead } from './open-ahead';
import { loadingWords } from './loading-words';
import type { FilmPicture, Reel, ReelParts, ReelPhase } from './reel.types';

const FRAMES_KEPT = 10;
const LATENCIES_KEPT = 60;
const LIVE_MAPS_KEPT = 6;
/** Beyond the ones ahead, so that going back a little doesn't throw them away. */
const EXTRA_SECONDS = 6;
/** Copies of pictures a graphics chip can keep together. */
const MOST_MAPS = 2000;
/** Every change of shot asks for one more map, and a trailer has many. */
const ROOM_FOR_CUTS = 2;
/** With less depth ready than this the film stops to wait for it. */
const LEAST_MARGIN = 0.3;
const DELAY_EVERY_MS = 1000;
/** With less relief than this a scene looks like 2D. */
const FLAT = 0.2;
const MOST_FLAT = 40;
/** Times the AI may start again in one film before it goes on in 2D. */
const MOST_FAILURES = 5;
const RETRY_MS = 1000;
/** With the depth made ahead, picture and sound still wait this long, so that a picture that arrives late is in time. */
const SLACK_SECONDS = 0.04;
/** Steps of the model the GPU gets at once. One at a time ruins the refresh rate of a Quest 3; between 4 and 16 it depends on the run. */
const BATCH = 16;

/** Plays a film and has the depth of each picture ready in time. */
export class FilmReel implements Reel {
  readonly aspect: number;
  readonly audio: DelayedAudio;
  private readonly video: HTMLVideoElement;
  private readonly depths: DepthStore;
  private readonly watcher: FrameWatcher;
  private readonly glance = new FrameGlance();
  private readonly clock = new FilmClock();
  private readonly latencies: number[] = [];
  private frames: FrameStore;
  private depth: DepthEstimator | null = null;
  private feeder: DepthFeeder | null = null;
  private ahead: DepthAhead | null = null;
  private closeAhead: () => void = () => undefined;
  private ai: DepthReady | null = null;
  private level: QualityLevel;
  private tried = AS_WATCHED;
  wantsPlay = false;
  private isReady = false;
  private isDisposed = false;
  private hasNoPicture = true;
  private lastCapture = -1;
  private delay = 0;
  private delayChanges = 0;
  private delayAt = 0;
  private cuts = 0;
  private readonly flatAt: number[] = [];
  private readonly failures: string[] = [];
  private shown = { frame: -1, map: -1, image: null as Texture | null };
  private last: FilmPicture | null = null;
  /** Ready for the next refresh. */
  private next: FilmPicture | null = null;
  private version = 0;

  constructor(
    private readonly film: OpenVideo,
    private readonly source: VideoSource,
    private readonly settings: FilmReelSettings,
    private readonly parts: ReelParts,
    private readonly recorder: BenchRecorder,
  ) {
    const { video } = film;
    const { videoWidth, videoHeight } = video;
    this.video = video;
    this.level = settings.level;
    this.aspect = viewAspect(source.layout, videoWidth, videoHeight);
    this.frames = new FrameStore(...frameSize(videoWidth, videoHeight, this.level.pictureSide), FRAMES_KEPT);
    this.depths = new DepthStore(videoWidth, videoHeight, this.room(settings.aheadSeconds));
    this.watcher = new FrameWatcher(video);
    this.audio = new DelayedAudio(video);
    film.onBroken = () => {
      this.wantsPlay = false;
      parts.onBroken('The film stopped arriving. Check the connection and open it again: it goes on from here.');
    };
  }

  get position(): number {
    return this.video.currentTime;
  }

  get duration(): number {
    return Number.isFinite(this.video.duration) ? this.video.duration : 0;
  }

  /** Pictures per second of the film, once it is known. */
  get rate(): number | null {
    return this.watcher.rate;
  }

  get phase(): ReelPhase {
    const { video, wantsPlay } = this;
    if (video.ended) return 'ended';
    if (!this.isReady) return 'preparing';
    if (wantsPlay) return video.paused || video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA ? 'waiting' : 'playing';
    return 'paused';
  }

  /** How far the depth is from being ready to start, or null if the film can play. */
  get preparation(): Preparation | null {
    return this.settings.isStill && this.video.paused && this.isReady && !this.video.ended ? (this.ahead?.preparation(this.position, this.duration) ?? null) : null;
  }

  /** Whether the AI rests while the film plays. */
  get isStill(): boolean {
    return this.settings.isStill;
  }

  /** Plays with the depth there is, without waiting for the rest. */
  startNow(): Promise<void> {
    this.ahead?.hurry();
    return this.play();
  }

  get figures(): ReelFigures {
    const { ai, watcher, ahead, delay, delayChanges, cuts, flatAt, failures } = this;
    return {
      ai, delay, delayChanges, cuts, flatAt, failures,
      shown: watcher.presented,
      dropped: watcher.skipped,
      frameSource: watcher.source,
      margin: ahead?.margin(this.position) ?? null,
      waits: ahead?.waits ?? 0,
    };
  }

  async prepare(): Promise<void> {
    if (this.source.layout === 'mono' && this.parts.newDepth) {
      try {
        const { depthSide, mapsPerSecond } = this.level;
        await this.startDepth({ variant: 'fp16', batch: BATCH, depthSide, maxMapsPerSecond: mapsPerSecond });
        if (this.settings.aheadSeconds > 0) await this.startAhead();
      } catch (error) {
        if (!this.isDisposed) this.loseDepth(error);
      }
    }
    this.isReady = true;
    if (this.wantsPlay && !this.ahead && !this.isDisposed) await this.video.play();
  }

  async play(): Promise<void> {
    if (this.video.ended) this.seek(0);
    this.wantsPlay = true;
    await this.audio.resume();
    // Until there is depth it doesn't start, and with the depth made ahead `keepAhead` starts it when there is enough.
    if (this.isReady && !this.ahead && this.wantsPlay) await this.video.play();
  }

  pause(): void {
    this.wantsPlay = false;
    this.video.pause();
  }

  seek(time: number): void {
    this.video.currentTime = Math.min(Math.max(0, time), Math.max(0, this.duration - 0.1));
    this.jumpTo(this.video.currentTime);
    this.watcher.forget();
  }

  update(now: number, intensity: number, refreshAt = now): FilmPicture | null {
    this.capture();
    this.keepAhead(now);
    this.feeder?.feed(now);
    if (now - this.delayAt > DELAY_EVERY_MS) {
      this.delayAt = now;
      this.adjustDelay();
    }
    return this.pick(refreshAt);
  }

  /** Changes how much work the AI and the picture give, without stopping the film. */
  async setLevel(level: QualityLevel): Promise<void> {
    const { videoWidth, videoHeight } = this.video;
    if (level.pictureSide !== this.level.pictureSide) {
      const { frames } = this;
      this.frames = new FrameStore(...frameSize(videoWidth, videoHeight, level.pictureSide), FRAMES_KEPT);
      this.hasNoPicture = true;
      this.last = null;
      this.next = null;
      frames.dispose();
    }
    const changesSize = level.depthSide !== this.level.depthSide;
    this.level = level;
    if (changesSize && this.ai) await this.restartDepth();
    else this.ahead?.setRate(level.mapsPerSecond);
  }

  /** Leaves a part of the work out for a while, to measure what it costs. */
  set trial(trial: Trial) {
    this.tried = trial;
    this.depths.follows = trial.follows;
  }

  dispose(): void {
    this.isDisposed = true;
    this.wantsPlay = false;
    this.stopAhead();
    this.watcher.dispose();
    this.stopDepth();
    this.audio.dispose();
    this.film.close();
    this.frames.dispose();
    this.depths.dispose();
    this.glance.dispose();
  }

  /** Maps to keep. A short film needs few, and there is no use in taking the memory of a long one. */
  private room(aheadSeconds: number): number {
    const seconds = Math.min(aheadSeconds, this.duration || aheadSeconds) + EXTRA_SECONDS;
    return Math.min(MOST_MAPS, Math.max(LIVE_MAPS_KEPT, Math.ceil(seconds * this.level.mapsPerSecond * ROOM_FOR_CUTS)));
  }

  private async startDepth({ variant, depthSide, maxMapsPerSecond, batch }: DepthSettings): Promise<void> {
    const { videoWidth, videoHeight } = this.video;
    this.stopDepth();
    const depth = this.parts.newDepth!();
    const feeder = new DepthFeeder(depth, maxMapsPerSecond);
    this.depth = depth;
    this.latencies.length = 0;
    this.cuts = 0;
    depth.onMap = (map) => {
      const startsShot = map.cuts > this.cuts;
      this.cuts = map.cuts;
      const early = this.ahead?.finish(map.id, performance.now());
      const job = early ?? feeder.finish(map.id);
      if (!job) return;
      this.depths.add(map, { time: job.time, shot: early ? early.shot : startsShot ? { after: this.depths.maps.at(-1)?.time ?? 0, from: job.time } : null, mark: early?.mark ?? null });
      if (reliefOf(map.data) < FLAT && this.flatAt.length < MOST_FLAT) this.flatAt.push(Math.round(job.time * 10) / 10);
      this.recorder.depthMap(map.inferenceMs, performance.now() - job.at);
      if (early) return;
      // How far the video has gone since that frame, waits included: what the picture and the audio have to be held back.
      this.latencies.push(Math.max(0, (this.video.currentTime - job.time) * 1000));
      if (this.latencies.length > LATENCIES_KEPT) this.latencies.shift();
    };
    const isAhead = this.ahead !== null || (this.settings.aheadSeconds > 0 && !this.isReady);
    this.ai = await depth.start(
      { variant, batch, isAhead, ...depthInputSize(videoWidth, videoHeight, depthSide) },
      (loaded, total) => this.parts.onProgress(loadingWords(loaded, total)),
    );
    // From here on, an error is the graphics chip giving up in the middle of the film.
    depth.onError = (message) => depth === this.depth && void this.recover(message);
    this.feeder = isAhead ? null : feeder;
  }

  private stopDepth(): void {
    this.feeder?.clear();
    this.feeder = null;
    this.depth?.dispose();
    this.depth = null;
    this.ai = null;
  }

  private async restartDepth(): Promise<void> {
    try {
      await this.startAgain();
    } catch (error) {
      if (!this.isDisposed) this.loseDepth(error);
    }
  }

  private async startAgain(): Promise<void> {
    const { depthSide, mapsPerSecond } = this.level;
    await this.startDepth({ variant: 'fp16', batch: BATCH, depthSide, maxMapsPerSecond: mapsPerSecond });
    if (this.depth) this.ahead?.change(this.depth, mapsPerSecond);
  }

  /** One failure isn't the end of the 3D: the AI starts again while the film goes on with the depth that is ready. */
  private async recover(message: string): Promise<void> {
    this.failures.push(`${this.position.toFixed(0)} s: ${message}`.slice(0, 200));
    if (this.failures.length > MOST_FAILURES) {
      this.loseDepth(new Error(message));
      return;
    }
    // The graphics chip may need a moment before it takes the AI again.
    this.stopDepth();
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    if (this.isDisposed) return;
    try {
      await this.startAgain();
    } catch (error) {
      if (!this.isDisposed) await this.recover(error instanceof Error ? error.message : String(error));
    }
  }

  private loseDepth(error: unknown): void {
    this.stopAhead();
    this.stopDepth();
    this.depths.clear();
    this.version++;
    if (this.wantsPlay && this.isReady) void this.video.play().catch(() => undefined);
    this.parts.onDepthLost(error instanceof Error ? error.message : String(error));
  }

  private async startAhead(): Promise<void> {
    const { aheadSeconds, startSeconds, isStill } = this.settings;
    const mark = (frame: VideoFrame): number => this.depths.mark(this.parts.renderer, frame);
    const cuts = new CutWatcher();
    const isCut = async (frame: VideoFrame): Promise<boolean> => cuts.look(await this.glance.take(this.parts.renderer, frame));
    const { ahead, close } = await openAhead(
      this.source,
      { depth: this.depth!, isCut, mark, maps: this.depths.maps },
      { seconds: aheadSeconds, startSeconds, isStill, mapsPerSecond: this.level.mapsPerSecond },
    );
    if (this.isDisposed) {
      close();
      return;
    }
    if (this.position > 0) ahead.jump(this.position);
    this.ahead = ahead;
    this.closeAhead = close;
    this.delay = SLACK_SECONDS;
    this.audio.setDelay(SLACK_SECONDS);
  }

  private stopAhead(): void {
    if (!this.ahead) return;
    this.closeAhead();
    this.ahead = null;
    this.depths.clear();
  }

  /** Moves the reading ahead on, and plays or stops the film depending on the depth there is. */
  private keepAhead(now: number): void {
    const { ahead, video } = this;
    if (!ahead) return;
    if (this.tried.hasAi) ahead.update(video.currentTime, !video.paused, now);
    else ahead.rest();
    if (!this.wantsPlay || video.ended) return;
    if (video.paused && ahead.isReady(video.currentTime)) {
      void video.play().catch(() => (this.wantsPlay = false));
    } else if (!video.paused && this.tried.hasAi && ahead.margin(video.currentTime) < LEAST_MARGIN) {
      video.pause();
      ahead.wait();
    }
  }

  /** Stores the new frame and offers it to the AI. */
  private capture(): void {
    const { video } = this;
    if (video.seeking || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    // A film that hasn't played yet, or has jumped while paused, may not announce the frame it is on.
    const time = this.watcher.take() ?? (this.hasNoPicture ? video.currentTime : null);
    if (time === null) return;
    // The film started again from the beginning.
    if (time < this.lastCapture) this.jumpTo(time);
    this.lastCapture = time;
    this.hasNoPicture = false;

    const frame = new VideoFrame(video, { timestamp: Math.round(time * 1e6) });
    try {
      this.frames.add(this.parts.renderer, frame, time);
      this.feeder?.offer(frame, time);
    } finally {
      frame.close();
    }
  }

  /** Nothing stored belongs to what comes next, except the depth already made ahead. */
  private jumpTo(time: number): void {
    this.frames.clear();
    if (!this.ahead || this.ahead.jump(time)) this.depths.clear();
    this.feeder?.clear();
    this.lastCapture = -1;
    this.hasNoPicture = true;
  }

  /** The frame that matches what is being heard, with the map closest to it. */
  private pick(refreshAt: number): FilmPicture | null {
    const { video, shown } = this;
    if (video.paused) this.clock.forget();
    const heard = video.paused ? video.currentTime : this.clock.read(video.currentTime, refreshAt) - this.delay - this.audio.outputLatency;
    const frame = newestAt(this.frames.frames, heard);
    // While it jumps, the last picture stays.
    if (!frame) return this.last;
    const isShowing = this.next !== null;
    if (this.next) this.last = this.next;
    this.next = null;
    if (!video.paused) this.recorder.audioOffset(frameOffset(this.frames.frames, frame, heard) * 1000);

    const nearest = nearestTo(this.depths.maps, frame.time);
    const depth = this.ahead ? around(this.depths.maps, frame.time) : nearest && { before: nearest, after: nearest, mix: 0 };
    const map = depth?.after.time ?? -1;
    if (frame.time !== shown.frame || map !== shown.map || frame.texture !== shown.image) {
      if (depth) this.depths.refine(this.parts.renderer, frame.texture, frame.time, depth);
      this.shown = { frame: frame.time, map, image: frame.texture };
      this.version++;
      const picture = { image: frame.texture, depthMap: depth ? this.depths.texture : null, version: this.version };
      if (this.settings.isSpread && this.last) this.next = picture;
      else this.last = picture;
    } else if (depth && !isShowing) {
      this.depths.prepare(this.parts.renderer, depth.after);
    }
    return this.last;
  }

  /** Waits as long as the slowest usual map takes, but never longer than the stored frames last. */
  private adjustDelay(): void {
    if (this.latencies.length < 10) return;
    const { frames } = this.frames;
    const span = frames.length > 2 ? frames[frames.length - 1].time - frames[1].time : 0;
    const delay = steadyDelay(this.delay, percentile(this.latencies, 0.95) / 1000, span - this.audio.outputLatency);
    if (delay === this.delay) return;
    this.delay = delay;
    this.delayChanges++;
    this.audio.setDelay(delay);
  }
}
