import { around } from '../../../domain/around';
import { depthInputSize } from '../../../domain/depth-input-size';
import { FilmClock } from '../../../domain/film/film-clock';
import type { FrameLayout } from '../../../domain/film/frame-layout.types';
import type { PictureShape } from '../../../domain/film/picture-shape.types';
import { frameOffset } from '../../../domain/frame-offset';
import { nearestTo } from '../../../domain/nearest-to';
import { newestAt } from '../../../domain/newest-at';
import type { DepthEstimator, DepthReady } from '../../../domain/ports/depth-estimator.port';
import type { QualityLevel } from '../../../domain/quality/quality.types';
import type { Preparation } from '../../../domain/watched/preparation.types';
import { DepthStore } from '../../scene/depth-store';
import { frameSize } from '../../scene/frame-size';
import { FrameStore } from '../../scene/frame-store';
import type { BenchRecorder } from '../measure/bench-recorder';
import { AS_WATCHED } from '../measure/tuning';
import type { DepthSettings, Trial } from '../measure/tuning.types';
import { DelayedAudio } from './delayed-audio';
import type { DepthAhead } from './depth-ahead';
import type { DepthReading } from './depth-ahead.types';
import { DepthFeeder } from './depth-feeder';
import { DepthLog } from './depth-log';
import { DepthMemory } from './depth-memory';
import type { FilmReelSettings, ReelFigures } from './film-reel.types';
import type { OpenVideo, VideoSource } from './film.types';
import { FrameWatcher } from './frame-watcher';
import { openAhead } from './open-ahead';
import { LiveDelay } from './live-delay';
import { loadingOf } from './loading-of';
import { mapRoom } from './map-room';
import { PictureFollower } from './picture-follower';
import { PicturePicker } from './picture-picker';
import { DepthSharer } from './depth-sharer';
import { reelFigures } from './reel-figures';
import { SentDepth } from './sent-depth';
import { Together } from './together';
import type { Companion } from './together.types';
import type { PartyGuest } from '../../../application/together/party-guest';
import type { HostPace } from '../../../domain/together/together.types';
import type { FilmPicture, Reel, ReelParts, ReelPhase } from './reel.types';

const FRAMES_KEPT = 10;
/** With less depth ready than this the film stops to wait for it. */
const LEAST_MARGIN = 0.3;
/** Times the AI may start again in one film before it goes on in 2D. */
const MOST_FAILURES = 5;
const RETRY_MS = 1000;
/** With the depth made ahead, picture and sound still wait this long, so that a picture that arrives late is in time. */
const SLACK_SECONDS = 0.04;
/** Steps of the model the GPU gets at once. To hand them over with pauses in between, the pieces have to be small. */
const BATCH = { usual: 16, gentle: 4 };

/** Plays a film and has the depth of each picture ready in time. */
export class FilmReel implements Reel {
  /** Depth maps it keeps at most. */
  readonly mapRoom: number;
  readonly audio: DelayedAudio;
  private readonly video: HTMLVideoElement;
  private readonly depths: DepthStore;
  private readonly watcher: FrameWatcher;
  private readonly follower: PictureFollower;
  private readonly clock = new FilmClock();
  private readonly delay = new LiveDelay();
  private readonly picker: PicturePicker;
  private frames: FrameStore;
  private depth: DepthEstimator | null = null;
  private feeder: DepthFeeder | null = null;
  private ahead: DepthReading | null = null;
  /** The same, when the AI is here and not at the host's. */
  private own: DepthAhead | null = null;
  private companion: Companion | null = null;
  private together: Together | null = null;
  private sharer: DepthSharer | null = null;
  private memory: DepthMemory | null = null;
  private closeAhead: () => void = () => undefined;
  private ai: DepthReady | null = null;
  private level: QualityLevel;
  private tried = AS_WATCHED;
  wantsPlay = false;
  private isReady = false;
  private isDisposed = false;
  private hasNoPicture = true;
  private lastCapture = -1;
  private cuts = 0;
  private readonly log = new DepthLog();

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
    this.follower = new PictureFollower(parts.renderer, video, source, (layout) => this.turnTo(layout));
    this.frames = new FrameStore(...frameSize(videoWidth, videoHeight, this.level.pictureSide), FRAMES_KEPT);
    this.mapRoom = mapRoom(settings.aheadSeconds, video.duration, this.level.mapsPerSecond);
    this.depths = new DepthStore(videoWidth, videoHeight, this.mapRoom);
    this.picker = new PicturePicker(this.depths, parts.renderer, settings.isSpread);
    this.watcher = new FrameWatcher(video);
    this.audio = new DelayedAudio(video);
    film.onBroken = () => {
      this.wantsPlay = false;
      parts.onBroken('The film stopped arriving. Check the connection and open it again: it goes on from here.');
    };
  }

  get shape(): PictureShape {
    return this.follower.shape;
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
    return this.waitsForDepth && this.video.paused && this.isReady && !this.video.ended ? (this.ahead?.preparation(this.position, this.duration) ?? null) : null;
  }

  /** Whether the film gets a good stretch of depth ready before it starts. */
  get waitsForDepth(): boolean {
    return this.settings.isGentle || this.companion?.role === 'guest';
  }

  /** Plays with the depth there is, without waiting for the rest. */
  async startNow(): Promise<void> {
    if (this.together?.asks({ do: 'start-now' })) return;
    this.ahead?.hurry();
    await this.play();
  }

  /** What the film waits for, if it is the others. */
  get othersWords(): string {
    return this.phase === 'waiting' && this.ahead?.isReady(this.position) !== false ? (this.companion?.words ?? '') : '';
  }

  /** Watches it with a room, or alone again. */
  accompany(companion: Companion | null): void {
    if (companion === this.companion) return;
    this.together?.end();
    this.companion = companion;
    this.sharer = companion?.role === 'host' ? new DepthSharer(this.depths, this.parts.renderer, companion) : null;
    this.together = companion && new Together(companion, {
      video: this.video,
      play: () => void this.play(),
      pause: () => this.pause(),
      startNow: () => void this.startNow(),
      seek: (time) => this.moveTo(time),
      setWantsPlay: (wantsPlay) => (this.wantsPlay = wantsPlay),
      isReady: () => this.canPlay,
      pace: () => this.pace,
    });
    // Without depth to wait for, nobody else would start it again.
    if (!companion && !this.ahead && this.isReady && this.wantsPlay) void this.video.play().catch(() => (this.wantsPlay = false));
  }

  get figures(): ReelFigures {
    const { ai, watcher, ahead, delay, cuts, log, position } = this;
    return reelFigures({ ai, watcher, ahead, delay, cuts, log, position });
  }

  async prepare(): Promise<void> {
    if (this.shape.layout === 'mono' && this.companion?.role === 'guest') {
      this.receiveDepth(this.companion);
    } else if (this.shape.layout === 'mono' && this.parts.newDepth) {
      const { parts: { keptDepth, renderer }, depths, source, settings: { aheadSeconds } } = this;
      if (aheadSeconds > 0) this.memory = new DepthMemory({ kept: keptDepth, depths, renderer, film: source.id, aheadSeconds }, this.position);
      try {
        await this.startAi();
        if (this.memory) await this.startAhead();
      } catch (error) {
        if (this.needsDepth) this.loseDepth(error);
      }
    }
    this.isReady = true;
    if (this.wantsPlay && !this.ahead && !this.together && !this.isDisposed) await this.video.play();
  }

  async play(): Promise<void> {
    await this.audio.resume();
    if (this.together?.asks({ do: 'play' })) return;
    if (this.video.ended) this.moveTo(0);
    this.wantsPlay = true;
    // Until there is depth it doesn't start, and with the depth made ahead or with others `keepGoing` starts it when it can.
    if (this.isReady && !this.ahead && !this.together) await this.video.play();
  }

  pause(): void {
    if (this.together?.asks({ do: 'pause' })) return;
    this.wantsPlay = false;
    this.video.pause();
  }

  seek(time: number): void {
    if (!this.together?.asks({ do: 'seek', time })) this.moveTo(time);
  }

  private moveTo(time: number): void {
    this.video.currentTime = Math.min(Math.max(0, time), Math.max(0, this.duration - 0.1));
    this.jumpTo(this.video.currentTime);
    this.watcher.forget();
  }

  update(now: number, intensity: number, refreshAt = now): FilmPicture | null {
    this.capture();
    this.keepGoing(now, refreshAt);
    this.feeder?.feed(now);
    if (this.delay.adjust(now, () => this.frames.span - this.audio.outputLatency)) this.audio.setDelay(this.delay.value);
    return this.pick(refreshAt);
  }

  /** Changes how much work the AI and the picture give, without stopping the film. */
  async setLevel(level: QualityLevel): Promise<void> {
    const { videoWidth, videoHeight } = this.video;
    if (level.pictureSide !== this.level.pictureSide) {
      const { frames } = this;
      this.frames = new FrameStore(...frameSize(videoWidth, videoHeight, level.pictureSide), FRAMES_KEPT);
      this.hasNoPicture = true;
      this.picker.forget();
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
    this.follower.dispose();
  }

  private async startDepth({ variant, depthSide, maxMapsPerSecond, batch }: DepthSettings): Promise<void> {
    const { videoWidth, videoHeight } = this.video;
    this.stopDepth();
    const depth = this.parts.newDepth!();
    const feeder = new DepthFeeder(depth, maxMapsPerSecond);
    this.depth = depth;
    this.delay.clear();
    this.cuts = 0;
    depth.onMap = (map) => {
      const startsShot = map.cuts > this.cuts;
      this.cuts = map.cuts;
      const early = this.own?.finish(map.id, performance.now());
      const job = early ?? feeder.finish(map.id);
      if (!job) return;
      this.depths.add(map, { time: job.time, shot: early ? early.shot : startsShot ? { after: this.depths.maps.at(-1)?.time ?? 0, from: job.time } : null, mark: early?.mark ?? null });
      this.log.map(map.data, job.time);
      this.recorder.depthMap(map.inferenceMs, performance.now() - job.at);
      if (early) return;
      // How far the video has gone since that frame, waits included: what the picture and the audio have to be held back.
      this.delay.add((this.video.currentTime - job.time) * 1000);
    };
    const isAhead = this.own !== null || (this.settings.aheadSeconds > 0 && !this.isReady);
    this.ai = await depth.start(
      { variant, batch, isAhead, ...depthInputSize(videoWidth, videoHeight, depthSide) },
      (loaded, total) => this.parts.onLoading(loadingOf(loaded, total)),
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
      await this.startAi();
    } catch (error) {
      if (this.needsDepth) this.loseDepth(error);
    }
  }

  private async startAi(): Promise<void> {
    const { depthSide, mapsPerSecond } = this.level;
    await this.startDepth({ variant: 'fp16', batch: BATCH[this.settings.isGentle ? 'gentle' : 'usual'], depthSide, maxMapsPerSecond: mapsPerSecond });
    if (this.depth) this.own?.change(this.depth, mapsPerSecond);
  }

  /** One failure isn't the end of the 3D: the AI starts again while the film goes on with the depth that is ready. */
  private async recover(message: string): Promise<void> {
    this.log.failure(message, this.position);
    if (this.log.failures.length > MOST_FAILURES) {
      this.loseDepth(new Error(message));
      return;
    }
    // The graphics chip may need a moment before it takes the AI again.
    this.stopDepth();
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    if (!this.needsDepth) return;
    try {
      await this.startAi();
    } catch (error) {
      if (this.needsDepth) await this.recover(error instanceof Error ? error.message : String(error));
    }
  }

  private loseDepth(error: unknown): void {
    this.dropDepth();
    this.parts.onDepthLost(error instanceof Error ? error.message : String(error));
  }

  /** The file has both views in it: the AI has nothing to do. */
  private turnTo(layout: FrameLayout): void {
    this.dropDepth();
    this.parts.onLayout(layout);
  }

  /** The film goes on without the depth of the AI. */
  private dropDepth(): void {
    this.stopAhead();
    this.stopDepth();
    this.depths.clear();
    this.picker.renew();
    if (this.wantsPlay && this.isReady && !this.together) void this.video.play().catch(() => undefined);
  }

  private get needsDepth(): boolean {
    return !this.isDisposed && this.shape.layout === 'mono';
  }

  private async startAhead(): Promise<void> {
    const { source, parts: { renderer }, depth, depths, follower, memory, settings, level } = this;
    const { ahead, close } = await openAhead(source, { renderer, depth: depth!, depths, follower, memory: memory!, position: () => this.position }, { ...settings, level });
    if (this.isDisposed) {
      close();
      return;
    }
    this.own = ahead;
    this.closeAhead = close;
    this.startWith(ahead);
  }

  /** The host of the room makes the depth. */
  private receiveDepth(guest: PartyGuest): void {
    const { depths, parts } = this;
    this.startWith(new SentDepth(guest, { maps: depths.maps, add: (depth) => depths.addArrived(parts.renderer, depth), clear: () => depths.clear() }));
  }

  private startWith(ahead: DepthReading): void {
    this.ahead = ahead;
    this.delay.value = SLACK_SECONDS;
    this.audio.setDelay(SLACK_SECONDS);
  }

  private stopAhead(): void {
    if (!this.ahead) return;
    this.closeAhead();
    this.ahead = null;
    this.own = null;
    this.depths.clear();
  }

  /** Moves the depth on, and plays or stops the film depending on what there is and on the others. */
  private keepGoing(now: number, refreshAt: number): void {
    const { ahead, video, together, tried: { hasAi } } = this;
    if (hasAi) ahead?.update(video.currentTime, !video.paused, now, refreshAt);
    else ahead?.rest();
    const mayRun = together?.update(now) ?? true;
    if ((ahead || together) && !video.ended && this.isReady) {
      if (video.paused) {
        if (this.wantsPlay && mayRun && ahead?.isReady(video.currentTime) !== false) void video.play().catch(() => (this.wantsPlay = false));
      } else if (ahead && hasAi && ahead.margin(video.currentTime) < LEAST_MARGIN) {
        video.pause();
        ahead.wait(video.currentTime);
      } else if (!mayRun) {
        video.pause();
      }
    }
    this.sharer?.update();
    this.memory?.update();
    together?.tell(now);
  }

  /** Whether it is only up to the others. */
  private get canPlay(): boolean {
    const { video, ahead } = this;
    if (!this.isReady || video.seeking || video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) return false;
    return !ahead || (video.paused ? ahead.isReady(video.currentTime) : ahead.margin(video.currentTime) > LEAST_MARGIN);
  }

  /** For the others, when this is the host. */
  private get pace(): HostPace {
    const { video, ahead, isReady, wantsPlay, position } = this;
    const hasDepth = ahead !== null || (!isReady && this.shape.layout === 'mono' && this.parts.newDepth !== null);
    const isDone = ahead?.margin(position) === Infinity && !this.sharer?.isLate;
    return { wantsPlay, runs: !video.paused && !video.ended, position, preparation: this.preparation, hasDepth, isDone };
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
      const picture = this.frames.add(this.parts.renderer, frame, time);
      if (!video.paused) this.follower.show(picture, time);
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
    const { video, picker } = this;
    if (video.paused) this.clock.forget();
    const heard = video.paused ? video.currentTime : this.clock.read(video.currentTime, refreshAt) - this.delay.value - this.audio.outputLatency;
    const frame = newestAt(this.frames.frames, heard);
    // While it jumps, the last picture stays.
    if (!frame) return picker.last;
    const isShowing = picker.turn();
    if (!video.paused) this.recorder.audioOffset(frameOffset(this.frames.frames, frame, heard) * 1000);

    const nearest = nearestTo(this.depths.maps, frame.time);
    const depth = this.ahead ? around(this.depths.maps, frame.time) : nearest && { before: nearest, after: nearest, mix: 0 };
    return picker.pick(frame, depth, isShowing);
  }
}
