import type { WebGLRenderer } from 'three';
import type { BenchReport, BenchWindow } from '../../domain/bench.types';
import { depthInputSize } from '../../domain/depth-input-size';
import { evaluateBench } from '../../domain/evaluate-bench';
import { frameOffset } from '../../domain/frame-offset';
import { nearestTo } from '../../domain/nearest-to';
import { newestAt } from '../../domain/newest-at';
import { parallaxScale } from '../../domain/parallax-scale';
import { percentile } from '../../domain/percentile';
import { steadyDelay } from '../../domain/steady-delay';
import type { DepthEstimator, DepthReady } from '../../domain/ports/depth-estimator.port';
import { TARGETS } from '../../domain/targets';
import { createCinemaRoom } from '../scene/cinema-room';
import { DepthStore } from '../scene/depth-store';
import { FilmLayer } from '../scene/film-layer';
import { FrameStore } from '../scene/frame-store';
import { ScreenLight } from '../scene/screen-light';
import { SCREEN } from '../scene/screen-shape';
import { StatusPanel } from '../scene/status-panel';
import { StereoScreen } from '../scene/stereo-screen';
import { THREE } from '../scene/three';
import { BenchRecorder } from './bench-recorder';
import { DelayedAudio } from './delayed-audio';
import { DepthFeeder } from './depth-feeder';
import { FrameWatcher } from './frame-watcher';
import { figureLines } from './figure-lines';
import { TUNING_STEPS, tuningLine, tuningName } from './tuning';
import type { CinemaEvents, CinemaOptions } from './cinema.types';
import type { DepthSettings } from './tuning.types';

const EYE_HEIGHT = 1.2;
const SCREEN_PLANE = 0.85;
const WINDOW_MS = 10_000;
/** The first seconds fill caches and settle the audio delay, so they aren't measured. */
const WARM_UP_MS = 5_000;
const FRAMES_KEPT = 10;
const LATENCIES_KEPT = 60;

/** Plays one video in the cinema, in 3D, and measures how it goes. */
export class Cinema {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
  private readonly aspect: number;
  private readonly screen: StereoScreen;
  private readonly light = new ScreenLight();
  private readonly panel = new StatusPanel();
  private readonly frames: FrameStore;
  private readonly depths: DepthStore;
  private readonly watcher: FrameWatcher;
  private readonly audio: DelayedAudio;
  private readonly recorder = new BenchRecorder();
  private readonly latencies: number[] = [];
  private readonly windows: BenchWindow[] = [];

  private depth: DepthEstimator;
  private feeder: DepthFeeder;
  private ai: DepthReady | null = null;
  /** In a headset with layers, where the film goes instead of the screen of the room. */
  private film: FilmLayer | null = null;
  private relief = true;
  private delay = 0;
  private delayChanges = 0;
  private lastCapture = -1;
  private cuts = 0;
  private shown = { frame: -1, map: -1, relief: 0 };
  private startedAt = 0;
  private windowAt = 0;
  private statusAt = 0;
  private battery: { level: number } | null = null;
  private report: BenchReport | null = null;
  private finished = false;
  private inHeadset = false;
  private filmSize = 'none';
  /** What is being compared, or empty in a normal session. */
  private stage = '';
  private readonly tuning: string[] = [];
  private isDisposed = false;
  private onWindow: ((window: BenchWindow | null) => void) | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly video: HTMLVideoElement,
    private readonly options: CinemaOptions,
    private readonly events: CinemaEvents,
    private readonly newDepth: () => DepthEstimator,
  ) {
    const { videoWidth, videoHeight } = video;
    this.aspect = videoWidth / videoHeight;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local-floor');
    this.camera.position.set(0, EYE_HEIGHT, 0);

    const shrink = Math.min(1, 1920 / Math.max(videoWidth, videoHeight));
    this.frames = new FrameStore(Math.round(videoWidth * shrink), Math.round(videoHeight * shrink), FRAMES_KEPT);
    this.depths = new DepthStore(videoWidth, videoHeight);
    this.screen = new StereoScreen(this.aspect);
    this.panel.mesh.visible = false;
    this.scene.add(createCinemaRoom(this.light.texture, this.aspect), this.screen.group, this.panel.mesh);

    this.depth = newDepth();
    this.feeder = new DepthFeeder(this.depth, options.maxMapsPerSecond);
    this.watcher = new FrameWatcher(video);
    this.audio = new DelayedAudio(video);
  }

  /** Loads the AI and starts drawing on the page. */
  async prepare(): Promise<void> {
    this.events.onLoading('Getting the AI ready…');
    await this.startDepth(this.options);
    const { getBattery } = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
    this.battery = (await getBattery?.call(navigator).catch(() => null)) ?? null;
    this.renderer.setAnimationLoop((time) => this.draw(time));
  }

  async play(): Promise<void> {
    await this.audio.resume();
    await this.video.play();
    this.restart();
  }

  private restart(): void {
    this.startedAt = performance.now() + WARM_UP_MS;
    this.windowAt = this.startedAt;
    this.windows.length = 0;
    this.finished = false;
    this.report = null;
  }

  /** Must be called straight from a click: the browser asks for it before showing the headset view. */
  async enterVr(compares = false): Promise<void> {
    const session = await navigator.xr!.requestSession('immersive-vr', {
      requiredFeatures: ['local-floor'],
      optionalFeatures: ['layers', 'hand-tracking'],
    });
    await this.renderer.xr.setSession(session);
    this.inHeadset = true;
    this.renderer.xr.setFoveation(0.4);
    if (session.supportedFrameRates?.includes(TARGETS.refreshHz)) await session.updateTargetFrameRate(TARGETS.refreshHz);
    session.addEventListener('select', () => this.toggleRelief());
    session.addEventListener('squeeze', () => (this.panel.mesh.visible = !this.panel.mesh.visible));
    session.addEventListener('end', () => {
      this.video.pause();
      this.finish();
      this.film?.dispose();
      this.film = null;
      this.screen.group.visible = true;
    });
    const { filmLayer } = this.options;
    if (filmLayer !== 'off') this.film = FilmLayer.open(this.renderer, session, this.aspect, this.video.videoWidth, filmLayer);
    await this.play();
    if (compares) await this.compare();
  }

  toggleRelief(): void {
    this.relief = !this.relief;
  }

  finish(): void {
    this.onWindow?.(null);
    if (this.finished || this.windows.length === 0) return;
    this.finished = true;
    this.publish(true);
  }

  dispose(): void {
    this.onWindow?.(null);
    this.isDisposed = true;
    this.video.pause();
    void this.renderer.xr.getSession()?.end();
    this.renderer.setAnimationLoop(null);
    this.watcher.dispose();
    this.feeder.clear();
    this.depth.dispose();
    this.audio.dispose();
    this.frames.dispose();
    this.depths.dispose();
    this.light.dispose();
    this.renderer.dispose();
  }

  /** Puts a new AI to work with these settings, in place of the one there was. */
  private async startDepth({ variant, depthSide, maxMapsPerSecond }: DepthSettings): Promise<void> {
    const { videoWidth, videoHeight } = this.video;
    if (this.ai) {
      this.feeder.clear();
      this.depth.dispose();
      this.depth = this.newDepth();
      this.latencies.length = 0;
    }
    this.feeder = new DepthFeeder(this.depth, maxMapsPerSecond);
    this.depth.onMap = (map) => {
      const job = this.feeder.finish(map.id);
      if (!job) return;
      this.cuts = map.cuts;
      this.depths.add(map, job.time);
      // How far the video has gone since that frame, waits included: what the picture and the audio have to be held back.
      this.latencies.push(Math.max(0, (this.video.currentTime - job.time) * 1000));
      if (this.latencies.length > LATENCIES_KEPT) this.latencies.shift();
      this.recorder.depthMap(map.inferenceMs, performance.now() - job.at);
    };
    this.depth.onError = (message) => this.events.onError(message);
    this.ai = await this.depth.start({ variant, ...depthInputSize(videoWidth, videoHeight, depthSide) }, (loaded, total) =>
      this.events.onLoading(total ? `Downloading the model: ${Math.round((loaded / total) * 100)}%` : 'Downloading the model…'),
    );
  }

  /** Measures one window with each of the settings. Leaving the headset ends it and keeps what was measured. */
  private async compare(): Promise<void> {
    this.panel.mesh.visible = true;
    this.tuning.length = 0;
    for (const [index, settings] of TUNING_STEPS.entries()) {
      this.stage = `Test ${index + 1} of ${TUNING_STEPS.length}: ${tuningName(settings)}`;
      await this.startDepth(settings);
      if (this.isDisposed || !this.renderer.xr.isPresenting) break;
      this.restart();
      const window = await new Promise<BenchWindow | null>((resolve) => (this.onWindow = resolve));
      this.onWindow = null;
      if (!window) break;
      this.tuning.push(tuningLine({ settings, window }));
      this.publish(false);
    }
    this.stage = '';
    this.finished = true;
  }

  private draw(time: number): void {
    const session = this.renderer.xr.getSession();
    const now = performance.now();
    this.recorder.frame(time, 1000 / (session?.frameRate ?? (session ? TARGETS.refreshHz : 60)));
    this.capture();
    this.feeder.feed(now);
    this.present();
    this.measure(now);
    if (session) this.renderer.render(this.scene, this.camera);
    else this.renderPage();
  }

  /** Stores the new frame and offers it to the AI. */
  private capture(): void {
    const time = this.watcher.take();
    if (time === null || this.video.readyState < 2) return;
    if (time < this.lastCapture) {
      // The video looped or jumped back, so nothing stored belongs to what comes next.
      this.frames.clear();
      this.depths.clear();
      this.feeder.clear();
    }
    this.lastCapture = time;

    const frame = new VideoFrame(this.video);
    try {
      this.frames.add(this.renderer, frame, time);
      this.feeder.offer(frame, time);
    } finally {
      frame.close();
    }
  }

  /** Shows the frame that matches what is being heard, with the map closest to it. */
  private present(): void {
    const heard = this.video.currentTime - this.delay - this.audio.outputLatency;
    const frame = newestAt(this.frames.frames, heard);
    if (!frame) return;
    const map = nearestTo(this.depths.maps, frame.time);
    if (!this.video.paused) this.recorder.audioOffset(frameOffset(this.frames.frames, frame, heard) * 1000);

    const { intensity, swapEyes } = this.options;
    const scale = parallaxScale({ intensity, screenPlane: SCREEN_PLANE, screenWidthMeters: SCREEN.width });
    const relief = this.relief ? scale * (swapEyes ? -1 : 1) : 0;
    const mapTime = map?.time ?? -1;
    const isNewPicture = frame.time !== this.shown.frame || mapTime !== this.shown.map;
    if (isNewPicture) {
      if (map) this.depths.refine(this.renderer, frame.texture, map.texture);
      if (frame.time !== this.shown.frame) this.light.update(this.renderer, frame.texture);
    }
    const depthMap = map ? this.depths.texture : null;
    const xrFrame = this.renderer.xr.getFrame();
    if (this.film?.ready && xrFrame) {
      if (isNewPicture || relief !== this.shown.relief || this.film.needsRedraw || this.screen.group.visible) {
        this.film.draw(xrFrame, frame.texture, depthMap, relief, SCREEN_PLANE);
        this.filmSize = this.film.size;
      }
      this.screen.group.visible = false;
    } else {
      this.screen.show(frame.texture, depthMap);
      this.screen.setRelief(relief, SCREEN_PLANE);
    }
    this.shown = { frame: frame.time, map: mapTime, relief };
  }

  private measure(now: number): void {
    if (now - this.statusAt > 1000) {
      this.statusAt = now;
      this.adjustDelay();
      const lines = this.statusLines(now);
      this.panel.write(lines);
      this.events.onStatus(lines);
    }
    if (this.finished || this.startedAt === 0 || this.video.paused) return;
    const video = { shown: this.watcher.presented, dropped: this.watcher.skipped };
    if (now < this.startedAt) {
      this.recorder.open(now, video);
      this.windowAt = now;
      return;
    }
    if (now - this.windowAt < WINDOW_MS) return;
    this.windowAt = now;
    const second = (now - this.startedAt) / 1000;
    const window = this.recorder.close(now, second, video, this.battery ? Math.round(this.battery.level * 100) : null);
    this.windows.push(window);
    if (this.onWindow) {
      this.onWindow(window);
      return;
    }
    if (second >= this.options.minutes * 60) {
      this.panel.mesh.visible = true;
      this.finish();
    } else {
      this.publish(false);
    }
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

  private publish(finished: boolean): void {
    const checks = evaluateBench(this.windows);
    const started = new Date(performance.timeOrigin + this.startedAt);
    this.report = {
      id: `${started.toISOString().slice(0, 19).replace(/:/g, '-')}`,
      startedAt: started.toISOString(),
      finished: finished && this.windows[this.windows.length - 1].second >= this.options.minutes * 60,
      seconds: this.windows[this.windows.length - 1].second,
      settings: { ...this.options },
      device: {
        browser: navigator.userAgent,
        gpu: this.ai?.gpu ?? null,
        graphCapture: this.ai?.graphCapture ?? null,
        modelLoadMs: this.ai ? Math.round(this.ai.loadMs) : null,
        inHeadset: this.inHeadset,
        frameSource: this.watcher.source,
        filmSize: this.filmSize,
        pictureDelayMs: Math.round(this.delay * 1000),
        delayChanges: this.delayChanges,
        video: `${this.video.videoWidth}x${this.video.videoHeight}`,
        shotCuts: this.cuts,
      },
      tuning: [...this.tuning],
      windows: [...this.windows],
      checks,
      passed: checks.every((check) => check.passed),
    };
    const { report } = this;
    this.events.onReport(report);
  }

  private statusLines(now: number): string[] {
    const minutes = this.startedAt ? Math.max(0, now - this.startedAt) / 60_000 : 0;
    const title = this.stage || `Relieve · ${this.relief ? '3D' : '2D'}`;
    let progress = `${minutes.toFixed(1)} of ${this.options.minutes} minutes`;
    if (this.stage) progress = 'Keep watching: it moves on by itself';
    else if (this.finished) progress = 'Test finished: you can leave now';
    return [title, progress, ...figureLines(this.windows.at(-1), this.delay)];
  }

  /** On the page, both eyes side by side, to check the relief without a headset. */
  private renderPage(): void {
    const canvas = this.renderer.domElement;
    const { clientWidth, clientHeight } = canvas;
    if (canvas.width !== clientWidth || canvas.height !== clientHeight) this.renderer.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / 2 / Math.max(1, clientHeight);
    this.camera.updateProjectionMatrix();
    this.renderer.setScissorTest(true);
    for (const eye of [0, 1]) {
      const x = (eye * clientWidth) / 2;
      this.camera.layers.set(0);
      this.camera.layers.enable(eye + 1);
      this.renderer.setViewport(x, 0, clientWidth / 2, clientHeight);
      this.renderer.setScissor(x, 0, clientWidth / 2, clientHeight);
      this.renderer.render(this.scene, this.camera);
    }
    this.renderer.setScissorTest(false);
    this.camera.layers.set(0);
  }
}
