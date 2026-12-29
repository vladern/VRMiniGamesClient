import type { WebGLRenderer } from 'three';
import { TARGETS } from '../../domain/targets';
import { ROOM_PLAN } from '../../domain/room/room-plan';
import { screenShape } from '../../domain/room/screen-shape';
import type { ScreenSettings } from '../../domain/room/screen-shape.types';
import { BEST_SEAT, seatPlace } from '../../domain/room/seat-place';
import type { Seat } from '../../domain/room/seat.types';
import { seatTransform } from '../../domain/room/seat-transform';
import { FilmLayer } from '../scene/film-layer';
import { StereoScreen } from '../scene/stereo-screen';
import { THREE } from '../scene/three';
import type { FilmReel } from './film/film-reel';
import type { Reel } from './film/reel.types';
import { headStance } from './head-stance';
import type { HeadsetEvents, HeadsetFrame } from './headset-show.types';
import type { SessionMeter } from './measure/session-meter';
import { TUNING_STEPS, tuningLine, tuningName } from './measure/tuning';

/** The film in the cinema, for as long as the headset session lasts. */
export class HeadsetShow {
  isComparing = false;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
  private readonly screen = new StereoScreen();
  private readonly layer: FilmLayer | null;
  private readonly screenSettings: ScreenSettings = { size: 0, nearer: 0 };
  private seat: Seat = BEST_SEAT;
  private isSeated = false;
  private drawn = { version: -1, relief: 0 };

  private constructor(
    private readonly renderer: WebGLRenderer,
    private readonly session: XRSession,
    private readonly floor: XRReferenceSpace,
    private readonly reel: Reel,
    readonly title: string,
    private readonly events: HeadsetEvents,
  ) {
    const shape = screenShape(reel.aspect, this.screenSettings);
    this.screen.setShape(shape);
    this.scene.add(this.screen.group);
    this.layer = FilmLayer.open(renderer, session, floor, reel.aspect, shape);
    session.addEventListener('end', () => {
      this.release();
      events.onEnd();
    });
    // The viewer asked the headset itself to centre the view.
    floor.addEventListener('reset', () => (this.isSeated = false));
  }

  static async enter(renderer: WebGLRenderer, reel: Reel, title: string, events: HeadsetEvents): Promise<HeadsetShow> {
    const { xr } = renderer;
    const session = await navigator.xr!.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['layers', 'hand-tracking'] });
    await xr.setSession(session);
    if (session.supportedFrameRates?.includes(TARGETS.refreshHz)) await session.updateTargetFrameRate(TARGETS.refreshHz).catch(() => undefined);
    return new HeadsetShow(renderer, session, xr.getReferenceSpace()!, reel, title, events);
  }

  get screenWidth(): number {
    return screenShape(this.reel.aspect, this.screenSettings).width;
  }

  get filmSize(): string | null {
    return this.layer?.size ?? null;
  }

  draw({ frame, film, version }: HeadsetFrame): void {
    if (!this.isSeated && frame) this.sit(frame);
    if (film) this.drawFilm(film, version, frame);
    this.renderer.render(this.scene, this.camera);
  }

  /** Measures one window with each of the settings. Leaving the headset ends it and keeps what was measured. */
  async compare(reel: FilmReel, meter: SessionMeter, publish: () => void): Promise<void> {
    this.isComparing = true;
    meter.tuning.length = 0;
    for (const settings of TUNING_STEPS) {
      console.info(tuningName(settings));
      await reel.measure(settings);
      if (!this.renderer.xr.isPresenting) return;
      await reel.play();
      meter.restart();
      const window = await meter.next();
      if (!window) return;
      meter.tuning.push(tuningLine({ settings, window }));
      publish();
    }
    this.isComparing = false;
  }

  dispose(): void {
    void this.session.end().catch(() => undefined);
  }

  private drawFilm(film: NonNullable<HeadsetFrame['film']>, version: number, frame: XRFrame | undefined): void {
    const { layer, drawn } = this;
    if (layer?.ready && frame) {
      if (version !== drawn.version || film.relief !== drawn.relief || layer.needsRedraw) layer.draw(frame, film);
      this.screen.group.visible = false;
      this.drawn = { version, relief: film.relief };
    } else {
      this.screen.show(film);
      this.screen.group.visible = true;
    }
  }

  /** Turns the cinema so that the viewer, wherever they are and look, is in their seat in front of the screen. */
  private sit(frame: XRFrame): void {
    const pose = frame.getViewerPose(this.floor);
    if (!pose) return;
    const place = seatPlace(this.seat);
    const { x, y, z, turn } = seatTransform(headStance(pose.transform), { ...place, y: place.y + ROOM_PLAN.eyeHeight });
    const space = this.floor.getOffsetReferenceSpace(new XRRigidTransform({ x, y, z }, { x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) }));
    this.renderer.xr.setReferenceSpace(space);
    this.layer?.setSpace(space);
    this.isSeated = true;
  }

  private release(): void {
    this.layer?.dispose();
    this.screen.dispose();
  }
}
