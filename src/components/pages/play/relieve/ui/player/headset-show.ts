import type { WebGLRenderer } from 'three';
import type { PictureSettings } from '../../domain/film/picture-settings.types';
import type { Viewing } from '../../domain/parallax.types';
import { closeScreen } from '../../domain/room/close-screen';
import { HOUSE_LIGHTS, dimLights } from '../../domain/room/house-lights';
import { ROOM_PLAN } from '../../domain/room/room-plan';
import { SCREEN_LIMITS, screenShape } from '../../domain/room/screen-shape';
import type { ScreenSettings, ScreenShape } from '../../domain/room/screen-shape.types';
import { BEST_SEAT, seatPlace } from '../../domain/room/seat-place';
import { seatTransform } from '../../domain/room/seat-transform';
import type { Stance } from '../../domain/room/seat-transform.types';
import type { Seat } from '../../domain/room/seat.types';
import { matchingRate } from '../../domain/film/matching-rate';
import { TARGETS } from '../../domain/targets';
import { FilmLayer } from '../scene/film-layer';
import type { PanelAction, PanelView } from '../scene/panel/panel.types';
import { CinemaHall } from '../scene/room/cinema-hall';
import { loadRoom } from '../scene/room/load-room';
import { ScreenLight } from '../scene/screen-light';
import { StereoScreen } from '../scene/stereo-screen';
import { THREE } from '../scene/three';
import { FilmReel } from './film/film-reel';
import type { HallSound } from './film/hall-sound';
import type { Reel } from './film/reel.types';
import { headStance } from './head-stance';
import { HeadsetControls } from './headset-controls';
import type { HeadsetEvents, HeadsetFrame } from './headset-show.types';
import type { SessionMeter } from './measure/session-meter';
import { AS_WATCHED, TUNING_STEPS, tuningLine } from './measure/tuning';

const JUMP_SECONDS = 10;
/** Seconds to go dark, and as many to see again, when the viewer changes seats. */
const BLINK = 0.25;
/** The film has a layer of its own, so the room can lose some detail at the edges of the view. */
const FOVEATION = 0.6;

/** The film in the cinema, for as long as the headset session lasts. */
export class HeadsetShow {
  isComparing = false;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
  private readonly screen = new StereoScreen();
  private readonly screenLight = new ScreenLight();
  private readonly controls: HeadsetControls;
  private readonly layer: FilmLayer | null;
  private readonly sound: HallSound | null;
  private readonly screenSettings: ScreenSettings = { size: 0, nearer: 0, isClose: true };
  private hall: CinemaHall | null = null;
  /** The screen of the room, which the light, the seats and the sound go by. */
  private shape: ScreenShape;
  /** Where the picture really is: there, or near the eyes. */
  private pictureShape: ScreenShape;
  private seat: Seat = BEST_SEAT;
  private nextSeat: Seat | null = BEST_SEAT;
  private space: XRReferenceSpace;
  private view: PanelView = 'main';
  private message = '';
  private lamps: number = HOUSE_LIGHTS.open;
  private fade = 0;
  private drawnAt = 0;
  private drawn = { version: -1, relief: 0, screenPlane: 0, light: 0 };
  private picture!: PictureSettings;
  private isReleased = false;
  /** Whether the refresh rate is already the one that suits the film. */
  private isPaced = false;

  private constructor(
    private readonly renderer: WebGLRenderer,
    private readonly session: XRSession,
    private readonly floor: XRReferenceSpace,
    private readonly reel: Reel,
    private readonly title: string,
    private readonly events: HeadsetEvents,
  ) {
    this.space = floor;
    this.shape = screenShape(reel.aspect, this.screenSettings);
    this.pictureShape = this.placePicture();
    this.screen.setShape(this.pictureShape);
    this.scene.add(this.screen.group);
    this.layer = FilmLayer.open(renderer, session, floor, reel.aspect, this.pictureShape);
    this.sound = reel instanceof FilmReel ? reel.audio.enterHall() : null;
    this.sound?.setScreen(this.shape);
    this.controls = new HeadsetControls(this.scene, session, (action) => this.act(action));
    this.controls.show(performance.now());
    session.addEventListener('end', () => {
      this.release();
      events.onEnd();
    });
    // The viewer asked the headset itself to centre the view.
    floor.addEventListener('reset', () => (this.nextSeat = this.seat));
    void this.furnish();
  }

  static async enter(renderer: WebGLRenderer, reel: Reel, title: string, events: HeadsetEvents): Promise<HeadsetShow> {
    const { xr } = renderer;
    const session = await navigator.xr!.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['layers', 'hand-tracking'] });
    await xr.setSession(session);
    xr.setFoveation(FOVEATION);
    if (session.supportedFrameRates?.includes(TARGETS.refreshHz)) await session.updateTargetFrameRate(TARGETS.refreshHz).catch(() => undefined);
    return new HeadsetShow(renderer, session, xr.getReferenceSpace()!, reel, title, events);
  }

  get viewing(): Viewing {
    const { width, x, z } = this.pictureShape;
    const seat = seatPlace(this.seat);
    return { widthMeters: width, distanceMeters: Math.hypot(seat.x - x, seat.z - z) };
  }

  get filmSize(): string | null {
    return this.layer?.size ?? null;
  }

  draw({ now, frame, film, version, picture, captions, message, state }: HeadsetFrame): void {
    if (this.isReleased) return;
    const seconds = Math.min(0.1, (now - this.drawnAt) / 1000);
    this.drawnAt = now;
    this.picture = picture;
    this.keepLight(seconds, state.phase === 'playing');
    this.pace();
    if (this.nextSeat && this.fade === 0 && frame) this.sit(frame, this.nextSeat);
    if (film) this.drawFilm({ ...film, light: this.fade }, version, frame);
    if (frame) {
      const { phase, position, duration, wantsPlay } = state;
      const { isRelief, intensity, swapEyes } = picture;
      const panel = { view: this.view, title: this.title, message: this.message || message, position, duration, wantsPlay, isRelief, intensity, swapEyes, isClose: this.screenSettings.isClose, captions, seat: this.seat };
      this.controls.update(now, frame, this.space, panel, phase === 'preparing' || phase === 'waiting' || this.isComparing);
      this.listen(frame);
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** Asks the headset for a refresh rate at which every picture of the film stays the same time. */
  private pace(): void {
    const { session, reel } = this;
    const rates = session.supportedFrameRates;
    if (this.isPaced || !rates || !(reel instanceof FilmReel) || reel.rate === null) return;
    this.isPaced = true;
    const rate = matchingRate(reel.rate, Array.from(rates), TARGETS.refreshHz);
    if (rate !== session.frameRate) void session.updateTargetFrameRate(rate).catch(() => undefined);
  }

  /** Measures one window of the film as it is watched and with parts of the work left out, and then goes on as always. Leaving the headset ends it and keeps what was measured. */
  async compare(reel: FilmReel, meter: SessionMeter, publish: () => void): Promise<void> {
    this.isComparing = true;
    this.controls.show(performance.now());
    meter.tuning.length = 0;
    for (const [index, trial] of TUNING_STEPS.entries()) {
      this.message = `Test ${index + 1} of ${TUNING_STEPS.length}: ${trial.name}`;
      reel.trial = trial;
      await reel.play();
      meter.restart();
      const window = await meter.next();
      reel.trial = AS_WATCHED;
      if (!window) return;
      meter.tuning.push(tuningLine({ trial, window }));
      publish();
    }
    this.message = 'The test is over. You can take the headset off.';
    this.isComparing = false;
  }

  dispose(): void {
    this.release();
    void this.session.end().catch(() => undefined);
  }

  /** The room comes while the lights are still out. If it can't, there is always the screen in the dark. */
  private async furnish(): Promise<void> {
    try {
      const room = await loadRoom();
      if (this.isReleased) return;
      this.hall = new CinemaHall(this.renderer, room, this.screenLight.texture);
      this.hall.setScreen(this.shape);
      this.hall.setSeat(seatPlace(this.seat));
      this.scene.add(this.hall.group);
    } catch (error) {
      console.warn('The room is not there', error);
    }
  }

  private act(action: PanelAction): void {
    const { reel, picture, screenSettings } = this;
    switch (action.id) {
      case 'play':
        if (reel.wantsPlay && reel.phase !== 'ended') reel.pause();
        else void reel.play();
        return;
      case 'back':
      case 'forward':
        return reel.seek(reel.position + (action.id === 'back' ? -JUMP_SECONDS : JUMP_SECONDS));
      case 'seek':
        return reel.seek(action.value * reel.duration);
      case 'intensity':
        return this.events.onPicture({ ...picture, intensity: action.value });
      case 'relief':
        return this.events.onPicture({ ...picture, isRelief: !picture.isRelief });
      case 'swap':
        return this.events.onPicture({ ...picture, swapEyes: !picture.swapEyes });
      case 'captions':
        return this.events.onNextCaptions();
      case 'smaller':
      case 'larger':
        return this.setScreen({ ...screenSettings, size: screenSettings.size + (action.id === 'larger' ? 1 : -1) });
      case 'nearer':
      case 'farther':
        return this.setScreen({ ...screenSettings, nearer: screenSettings.nearer + (action.id === 'nearer' ? 1 : -1) });
      case 'close':
        return this.setScreen({ ...screenSettings, isClose: !screenSettings.isClose });
      case 'recentre':
        this.nextSeat = this.seat;
        return;
      case 'seat':
        this.nextSeat = action.seat;
        this.view = 'main';
        return;
      case 'view':
        this.view = action.view;
        return;
      case 'leave':
        void this.session.end().catch(() => undefined);
    }
  }

  private setScreen({ size, nearer, isClose }: ScreenSettings): void {
    const within = (value: number, [least, most]: readonly [number, number]): number => Math.min(most, Math.max(least, value));
    Object.assign(this.screenSettings, { size: within(size, SCREEN_LIMITS.size), nearer: within(nearer, SCREEN_LIMITS.nearer), isClose });
    this.shape = screenShape(this.reel.aspect, this.screenSettings);
    this.movePicture();
    this.hall?.setScreen(this.shape);
    this.sound?.setScreen(this.shape);
  }

  private movePicture(): void {
    this.pictureShape = this.placePicture();
    this.screen.setShape(this.pictureShape);
    this.layer?.setShape(this.pictureShape);
  }

  private placePicture(): ScreenShape {
    const { x, y, z } = seatPlace(this.seat);
    return this.screenSettings.isClose ? closeScreen(this.shape, { x, y: y + ROOM_PLAN.eyeHeight, z }) : this.shape;
  }

  /** The lamps go down when the film starts and come back when it stops, and everything goes dark to change seats. */
  private keepLight(seconds: number, isPlaying: boolean): void {
    const { phase, position } = this.reel;
    const goal = isPlaying ? HOUSE_LIGHTS.film : position > 0 && phase !== 'ended' ? HOUSE_LIGHTS.paused : HOUSE_LIGHTS.open;
    this.lamps = dimLights(this.lamps, goal, seconds);
    const step = seconds / BLINK;
    this.fade = this.nextSeat ? Math.max(0, this.fade - step) : Math.min(1, this.fade + step);
    this.hall?.setLight(this.lamps, this.fade);
  }

  private drawFilm(film: NonNullable<HeadsetFrame['film']>, version: number, frame: XRFrame | undefined): void {
    const { layer, drawn } = this;
    const isNew = version !== drawn.version;
    if (isNew) this.screenLight.update(this.renderer, film.image, film.parts[0]);
    if (layer?.ready && frame) {
      if (isNew || film.relief !== drawn.relief || film.screenPlane !== drawn.screenPlane || film.light !== drawn.light || layer.needsRedraw) layer.draw(frame, film);
      this.screen.group.visible = false;
    } else {
      this.screen.show(film);
      this.screen.group.visible = true;
    }
    this.drawn = { version, relief: film.relief, screenPlane: film.screenPlane, light: film.light };
  }

  /** Turns the cinema so that the viewer, wherever they are and look, is in their seat in front of the screen. */
  private sit(frame: XRFrame, seat: Seat): void {
    const pose = frame.getViewerPose(this.floor);
    if (!pose) return;
    const place = seatPlace(seat);
    const eyes: Stance = { ...place, y: place.y + ROOM_PLAN.eyeHeight };
    const { x, y, z, turn } = seatTransform(headStance(pose.transform), eyes);
    this.space = this.floor.getOffsetReferenceSpace(new XRRigidTransform({ x, y, z }, { x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) }));
    this.renderer.xr.setReferenceSpace(this.space);
    this.layer?.setSpace(this.space);
    this.hall?.setSeat(place);
    this.controls.panel.setEyes(eyes.x, eyes.y, eyes.z, eyes.turn);
    this.seat = seat;
    this.nextSeat = null;
    this.movePicture();
  }

  private listen(frame: XRFrame): void {
    const pose = this.sound && frame.getViewerPose(this.space);
    if (!pose) return;
    const { position, matrix: m } = pose.transform;
    this.sound!.setListener({ x: position.x, y: position.y, z: position.z, forward: [-m[8], -m[9], -m[10]], up: [m[4], m[5], m[6]] });
  }

  private release(): void {
    if (this.isReleased) return;
    this.isReleased = true;
    if (this.sound && this.reel instanceof FilmReel) this.reel.audio.leaveHall(this.sound);
    this.layer?.dispose();
    this.screen.dispose();
    this.screenLight.dispose();
    this.controls.dispose();
    this.hall?.dispose();
  }
}
