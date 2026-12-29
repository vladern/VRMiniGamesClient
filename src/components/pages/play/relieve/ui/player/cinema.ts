import type { WebGLRenderer } from 'three';
import type { BenchReport, BenchWindow } from '../../domain/bench.types';
import { depthInputSize } from '../../domain/depth-input-size';
import { evaluateBench } from '../../domain/evaluate-bench';
import { frameOffset } from '../../domain/frame-offset';
import { nearestTo } from '../../domain/nearest-to';
import { newestAt } from '../../domain/newest-at';
import { parallaxScale } from '../../domain/parallax-scale';
import { percentile } from '../../domain/percentile';
import type { DepthEstimator, DepthReady } from '../../domain/ports/depth-estimator.port';
import { TARGETS } from '../../domain/targets';
import { createCinemaRoom } from '../scene/cinema-room';
import { DepthStore } from '../scene/depth-store';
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
import { SyntheticStereoLayer } from './synthetic-stereo-layer';
import { VIDEO_LAYER_MODES } from './video-layer-modes';
import type { CinemaEvents, CinemaOptions } from './cinema.types';

const EYE_HEIGHT = 1.2;
const SCREEN_PLANE = 0.85;
const WINDOW_MS = 10_000;
/** The first seconds fill caches and settle the audio delay, so they aren't measured. */
const WARM_UP_MS = 5_000;
const FRAMES_KEPT = 10;
const LATENCIES_KEPT = 60;
/** Without its own engine the film only lights the room, and a few looks per second are enough. */
const LIGHT_EVERY_FRAMES = 4;
/** The headset suggests a size below that of its panels, and it shows as jagged edges. */
const SHARP_SCALE = 1.2;

/** Plays one video in the cinema with one of the engines and measures how it goes. */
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
  /** Only the own engine delays the sound. The others leave the video alone, as a headset layer may need. */
  private readonly audio: DelayedAudio | null;
  private readonly recorder = new BenchRecorder();
  private readonly feeder: DepthFeeder | null;
  private readonly latencies: number[] = [];
  private readonly windows: BenchWindow[] = [];

  private ai: DepthReady | null = null;
  private synthetic: SyntheticStereoLayer | null = null;
  private relief = true;
  private layerMode = 0;
  private layerError = '';
  private delay = 0;
  private lastCapture = -1;
  private captures = 0;
  private cuts = 0;
  private shown = { frame: -1, map: -1 };
  private startedAt = 0;
  private windowAt = 0;
  private statusAt = 0;
  private battery: { level: number } | null = null;
  private report: BenchReport | null = null;
  private finished = false;
  private inHeadset = false;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly video: HTMLVideoElement,
    private readonly options: CinemaOptions,
    private readonly events: CinemaEvents,
    /** Only the own engine has one. */
    private readonly depth: DepthEstimator | null,
  ) {
    const { videoWidth, videoHeight } = video;
    this.aspect = videoWidth / videoHeight;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local-floor');
    if (options.sharp) this.renderer.xr.setFramebufferScaleFactor(SHARP_SCALE);
    this.camera.position.set(0, EYE_HEIGHT, 0);

    const shrink = Math.min(1, 1920 / Math.max(videoWidth, videoHeight));
    this.frames = new FrameStore(Math.round(videoWidth * shrink), Math.round(videoHeight * shrink), options.engine === 'own' ? FRAMES_KEPT : 2);
    this.depths = new DepthStore(videoWidth, videoHeight);
    this.screen = new StereoScreen(this.aspect);
    this.panel.mesh.visible = false;
    this.scene.add(createCinemaRoom(this.light.texture, this.aspect), this.screen.group, this.panel.mesh);

    this.feeder = depth && new DepthFeeder(depth, options.maxMapsPerSecond);
    this.watcher = new FrameWatcher(video);
    this.audio = depth && new DelayedAudio(video);
  }

  /** Loads the AI, if this engine uses it, and starts drawing on the page. */
  async prepare(): Promise<void> {
    if (this.depth) {
      const { videoWidth, videoHeight } = this.video;
      this.events.onLoading('Getting the AI ready…');
      this.ai = await this.depth.start({ variant: this.options.variant, ...depthInputSize(videoWidth, videoHeight, this.options.depthSide) }, (loaded, total) =>
        this.events.onLoading(total ? `Downloading the model: ${Math.round((loaded / total) * 100)}%` : 'Downloading the model…'),
      );
      this.depth.onMap = (map) => {
        const job = this.feeder?.finish(map.id);
        if (!job) return;
        this.cuts = map.cuts;
        this.depths.add(map, job.time);
        // How far the video has gone since that frame, waits included: what the picture and the audio have to be held back.
        this.latencies.push(Math.max(0, (this.video.currentTime - job.time) * 1000));
        if (this.latencies.length > LATENCIES_KEPT) this.latencies.shift();
        this.recorder.depthMap(map.inferenceMs, performance.now() - job.at);
      };
      this.depth.onError = (message) => this.events.onError(message);
    }
    const { getBattery } = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
    this.battery = (await getBattery?.call(navigator).catch(() => null)) ?? null;
    this.renderer.setAnimationLoop((time) => this.draw(time));
  }

  async play(): Promise<void> {
    await this.audio?.resume();
    await this.video.play();
    this.startedAt = performance.now() + WARM_UP_MS;
    this.windowAt = this.startedAt;
    this.windows.length = 0;
    this.finished = false;
    this.report = null;
  }

  /** Must be called straight from a click: the browser asks for it before showing the headset view. */
  async enterVr(): Promise<void> {
    const session = await navigator.xr!.requestSession('immersive-vr', {
      requiredFeatures: ['local-floor'],
      optionalFeatures: ['layers', 'hand-tracking'],
    });
    await this.renderer.xr.setSession(session);
    this.inHeadset = true;
    this.renderer.xr.setFoveation(this.options.sharp ? 0 : 0.6);
    if (session.supportedFrameRates?.includes(TARGETS.refreshHz)) await session.updateTargetFrameRate(TARGETS.refreshHz);
    session.addEventListener('select', () => this.toggleRelief());
    session.addEventListener('squeeze', () => (this.panel.mesh.visible = !this.panel.mesh.visible));
    session.addEventListener('end', () => {
      this.video.pause();
      this.finish();
      this.synthetic = null;
      this.screen.group.visible = true;
    });
    if (this.options.engine === 'browser') this.useBrowserEngine(session);
    await this.play();
  }

  toggleRelief(): void {
    if (this.synthetic) this.showLayer((this.layerMode + 1) % VIDEO_LAYER_MODES.length);
    else this.relief = !this.relief;
  }

  finish(): void {
    if (this.finished || this.windows.length === 0) return;
    this.finished = true;
    this.publish(true);
  }

  dispose(): void {
    this.video.pause();
    void this.renderer.xr.getSession()?.end();
    this.renderer.setAnimationLoop(null);
    this.watcher.dispose();
    this.feeder?.clear();
    this.depth?.dispose();
    this.audio?.dispose();
    this.frames.dispose();
    this.depths.dispose();
    this.light.dispose();
    this.renderer.dispose();
  }

  private useBrowserEngine(session: XRSession): void {
    const space = this.renderer.xr.getReferenceSpace();
    const room = this.renderer.xr.getBaseLayer();
    if (typeof XRMediaBinding === 'undefined' || !space || !room || !session.renderState.layers?.length) {
      this.events.onError('This browser has no video layers in VR, so you will see the video in 2D.');
      return;
    }
    this.synthetic = new SyntheticStereoLayer(session, space, room, this.video, this.aspect);
    this.screen.group.visible = false;
    this.panel.mesh.visible = true;
    this.showLayer(0);
    if (!this.synthetic.understood) this.events.onError('This browser has no automatic 3D: it needs Meta Quest Browser 158 or later.');
  }

  /** The browser may refuse one kind of layer and accept the next, so a failure is shown and doesn't stop the rest. */
  private showLayer(mode: number): void {
    this.layerMode = mode;
    this.layerError = '';
    try {
      this.synthetic?.show(VIDEO_LAYER_MODES[mode]);
    } catch (error) {
      this.layerError = error instanceof Error ? error.message : String(error);
    }
    this.statusAt = 0;
  }

  private draw(time: number): void {
    const session = this.renderer.xr.getSession();
    const now = performance.now();
    this.recorder.frame(time, 1000 / (session?.frameRate ?? (session ? TARGETS.refreshHz : 60)));
    this.capture();
    this.feeder?.feed(now);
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
      this.feeder?.clear();
    }
    this.lastCapture = time;
    this.captures++;
    if (this.options.engine === 'browser' && this.captures % LIGHT_EVERY_FRAMES !== 0) return;
    if (this.synthetic && !VIDEO_LAYER_MODES[this.layerMode].lightsRoom) return;

    const frame = new VideoFrame(this.video);
    try {
      const texture = this.frames.add(this.renderer, frame, time);
      if (this.feeder) this.feeder.offer(frame, time);
      else this.light.update(this.renderer, texture);
    } finally {
      frame.close();
    }
  }

  /** Shows the frame that matches what is being heard, with the map closest to it. */
  private present(): void {
    const heard = this.video.currentTime - this.delay - (this.audio?.outputLatency ?? 0);
    const frame = this.depth ? newestAt(this.frames.frames, heard) : (this.frames.frames.at(-1) ?? null);
    if (!frame) return;
    const map = nearestTo(this.depths.maps, frame.time);
    if (this.depth && !this.video.paused) this.recorder.audioOffset(frameOffset(this.frames.frames, frame, heard) * 1000);

    if (frame.time !== this.shown.frame || (map?.time ?? -1) !== this.shown.map) {
      if (map) this.depths.refine(this.renderer, frame.texture, map.texture);
      if (this.depth && frame.time !== this.shown.frame) this.light.update(this.renderer, frame.texture);
      this.screen.show(frame.texture, map ? this.depths.texture : null);
      this.shown = { frame: frame.time, map: map?.time ?? -1 };
    }
    const { intensity, swapEyes } = this.options;
    const scale = parallaxScale({ intensity, screenPlane: SCREEN_PLANE, screenWidthMeters: SCREEN.width });
    this.screen.setRelief(this.relief ? scale * (swapEyes ? -1 : 1) : 0, SCREEN_PLANE);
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
    this.windows.push(this.recorder.close(now, second, video, this.battery ? Math.round(this.battery.level * 100) : null));
    if (second >= this.options.minutes * 60) {
      this.panel.mesh.visible = true;
      this.finish();
    } else {
      this.publish(false);
    }
  }

  /** Waits as long as the slowest usual map takes, but never longer than the stored frames last. */
  private adjustDelay(): void {
    if (!this.audio || this.latencies.length < 10) return;
    const { frames } = this.frames;
    const span = frames.length > 2 ? frames[frames.length - 1].time - frames[1].time : 0;
    const wanted = Math.min(percentile(this.latencies, 0.95) / 1000, Math.max(0, span - this.audio.outputLatency));
    if (Math.abs(wanted - this.delay) < 0.025) return;
    this.delay = wanted;
    this.audio.setDelay(wanted);
  }

  private publish(finished: boolean): void {
    const checks = evaluateBench(this.windows, this.options.engine, this.synthetic?.understood ?? false);
    const { engine, ...settings } = this.options;
    const started = new Date(performance.timeOrigin + this.startedAt);
    this.report = {
      id: `${started.toISOString().slice(0, 19).replace(/:/g, '-')}-${engine}`,
      startedAt: started.toISOString(),
      finished: finished && this.windows[this.windows.length - 1].second >= this.options.minutes * 60,
      seconds: this.windows[this.windows.length - 1].second,
      engine,
      settings,
      device: {
        browser: navigator.userAgent,
        gpu: this.ai?.gpu ?? null,
        graphCapture: this.ai?.graphCapture ?? null,
        modelLoadMs: this.ai ? Math.round(this.ai.loadMs) : null,
        inHeadset: this.inHeadset,
        frameSource: this.watcher.source,
        syntheticStereoUnderstood: this.synthetic?.understood ?? null,
        videoLayer: this.synthetic && `${VIDEO_LAYER_MODES[this.layerMode].name} ${this.layerError}`.trim(),
        video: `${this.video.videoWidth}x${this.video.videoHeight}`,
        shotCuts: this.cuts,
      },
      windows: [...this.windows],
      checks,
      passed: checks.every((check) => check.passed),
    };
    const { report } = this;
    this.events.onReport(report);
  }

  private statusLines(now: number): string[] {
    const last = this.windows.at(-1);
    const elapsed = this.startedAt ? Math.max(0, now - this.startedAt) / 60_000 : 0;
    const names = { own: 'Relieve 3D', browser: 'Browser 3D', flat: '2D only' };
    const lines = [
      `${names[this.options.engine]}${this.relief && (this.ai || (this.synthetic?.understood && VIDEO_LAYER_MODES[this.layerMode].stereo)) ? ' · 3D' : ' · 2D'}`,
      this.finished ? 'Test finished: you can leave now' : `${elapsed.toFixed(1)} of ${this.options.minutes} minutes`,
    ];
    if (this.synthetic) lines.push(VIDEO_LAYER_MODES[this.layerMode].name, this.layerError || 'Trigger: next way to show it');
    if (!last) return [...lines, 'The first figures take about 15 seconds'];
    lines.push(`Refresh: ${last.refreshHz.toFixed(1)} Hz (${(last.missedRefreshRatio * 100).toFixed(1)}% missed)`);
    lines.push(`Video: ${last.videoFps.toFixed(1)} fps (${(last.droppedVideoRatio * 100).toFixed(1)}% missed)`);
    if (this.depth) {
      lines.push(`Depth: ${last.depthMapsPerSecond.toFixed(1)} maps/s, ${last.inferenceMs.toFixed(0)} ms each`);
      lines.push(`Delay made up for: ${(this.delay * 1000).toFixed(0)} ms`);
    }
    if (last.batteryPercent !== null) lines.push(`Battery: ${last.batteryPercent}%`);
    return lines;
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
