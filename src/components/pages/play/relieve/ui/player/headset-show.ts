import type { WebGLRenderer } from 'three';
import type { PictureSettings } from '../../domain/film/picture-settings.types';
import type { Viewing } from '../../domain/parallax.types';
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
import { LoadingSign } from '../scene/loading/loading-sign';
import type { PanelAction, PanelView } from '../scene/panel/panel.types';
import { CinemaHall } from '../scene/room/cinema-hall';
import { loadRoom } from '../scene/room/load-room';
import { ScreenLight } from '../scene/screen-light';
import { ScreenHole } from '../scene/screen-hole';
import { StereoScreen } from '../scene/stereo-screen';
import { THREE } from '../scene/three';
import { FilmReel } from './film/film-reel';
import type { HallSound } from './film/hall-sound';
import type { Reel } from './film/reel.types';
import { headStance } from './head-stance';
import type { Company } from '../../application/together/company';
import { HeadsetCompany } from './company/headset-company';
import { HeadsetControls } from './headset-controls';
import { HeadsetSnacks } from './headset-snacks';
import { SnackSound } from './snack-sound';
import { personFor } from '../../domain/company/people';
import type { HeadsetEvents, HeadsetFrame } from './headset-show.types';
import type { SessionMeter } from './measure/session-meter';
import { AS_WATCHED, TUNING_STEPS, tuningLine } from './measure/tuning';

const JUMP_SECONDS = 10;
/** Seconds to go dark, and as many to see again, when the viewer changes seats. */
const BLINK = 0.25;
/** The film has a layer of its own, so the room can lose some detail at the edges of the view. */
const FOVEATION = 0.6;
/** What is left of the picture behind the card that tells how long to wait. */
const BEHIND_CARD = 0.22;
/** How long something that went wrong stays on the panel. */
const NOTICE_MS = 7000;

/** The film in the cinema, for as long as the headset session lasts. */
export class HeadsetShow {
  isComparing = false;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
  private readonly screen = new StereoScreen();
  private readonly hole = new ScreenHole();
  private readonly sign = new LoadingSign();
  private readonly screenLight = new ScreenLight();
  private readonly controls: HeadsetControls;
  private readonly snacks: HeadsetSnacks;
  private readonly people: HeadsetCompany;
  private readonly layer: FilmLayer | null;
  private readonly sound: HallSound | null;
  private readonly screenSettings: ScreenSettings = { size: 0, nearer: 0 };
  private hall: CinemaHall | null = null;
  private shape: ScreenShape;
  /** Proportions of the picture the screen was made for. */
  private aspect: number;
  private seat: Seat = BEST_SEAT;
  private nextSeat: Seat | null;
  private space: XRReferenceSpace;
  private view: PanelView = 'main';
  private message = '';
  private notice = { text: '', until: 0 };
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
    company: Company,
  ) {
    this.space = floor;
    this.aspect = reel.shape.aspect;
    this.shape = screenShape(this.aspect, this.screenSettings);
    this.screen.setShape(this.shape);
    this.hole.setShape(this.shape);
    this.sign.setShape(this.shape);
    this.scene.add(this.screen.group, this.hole.mesh, this.sign.mesh);
    this.people = new HeadsetCompany(this.scene, this.screenLight.texture, company);
    this.nextSeat = this.people.seat;
    this.layer = FilmLayer.open(renderer, session, floor, Math.min(reel.shape.aspect, reel.shape.fullAspect), this.shape);
    this.sound = reel instanceof FilmReel ? reel.audio.enterHall() : null;
    this.sound?.setScreen(this.shape);
    this.snacks = new HeadsetSnacks(this.scene, session, this.screenLight.texture, this.sound && new SnackSound(this.sound.context, this.sound.context.destination));
    this.controls = new HeadsetControls(this.scene, session, (action) => this.act(action), (source) => this.snacks.has(source));
    this.controls.show(performance.now());
    session.addEventListener('end', () => {
      this.release();
      events.onEnd();
    });
    // The viewer asked the headset itself to centre the view.
    floor.addEventListener('reset', () => (this.nextSeat = this.seat));
    void this.furnish();
  }

  static async enter(renderer: WebGLRenderer, reel: Reel, title: string, events: HeadsetEvents, company: Company): Promise<HeadsetShow> {
    const { xr } = renderer;
    const session = await navigator.xr!.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['layers', 'hand-tracking'] });
    await xr.setSession(session);
    xr.setFoveation(FOVEATION);
    if (session.supportedFrameRates?.includes(TARGETS.refreshHz)) await session.updateTargetFrameRate(TARGETS.refreshHz).catch(() => undefined);
    return new HeadsetShow(renderer, session, xr.getReferenceSpace()!, reel, title, events, company);
  }

  get viewing(): Viewing {
    const { width, z } = this.shape;
    return { widthMeters: width, distanceMeters: seatPlace(this.seat).z - z };
  }

  /** Others came in, or the viewer is alone again. */
  accompany(company: Company): void {
    this.people.company = company;
  }

  get filmSize(): string | null {
    return this.layer?.size ?? null;
  }

  draw({ now, frame, film, version, picture, captions, hasCaptionsOn, message, card, state }: HeadsetFrame): void {
    if (this.isReleased) return;
    const seconds = Math.min(0.1, (now - this.drawnAt) / 1000);
    this.drawnAt = now;
    this.picture = picture;
    if (this.reel.shape.aspect !== this.aspect) this.fitScreen();
    // A film that only waits for the network for a moment stays in the dark.
    this.keepLight(seconds, state.phase === 'playing' || (state.phase === 'waiting' && state.wantsPlay && !state.preparation));
    this.pace();
    // Somebody else was in that seat.
    if (!this.nextSeat && this.people.seat !== this.seat) this.nextSeat = this.people.seat;
    if (this.nextSeat && this.fade === 0 && frame) this.sit(frame, this.nextSeat);
    this.sign.show(this.isComparing ? null : card, this.fade);
    if (film) this.drawFilm({ ...film, light: this.fade * (this.sign.mesh.visible ? BEHIND_CARD : 1) }, version, frame);
    if (frame) {
      const { phase, position, duration, wantsPlay } = state;
      const { isRelief, intensity, swapEyes } = picture;
      const { me, others, id } = this.people.company;
      const neighbours = [...others.values()].map(({ name, here }) => ({ name, seat: here.seat }));
      const panel = {
        view: this.view, title: this.title, message: (now < this.notice.until && this.notice.text) || this.message || message, position, duration, wantsPlay, isRelief, intensity, swapEyes, captions, hasCaptionsOn,
        canStart: state.preparation !== null || state.others !== '', seat: this.seat, hasSnacks: this.snacks.isOn, person: personFor(me.person, id), hat: me.hat, hasMic: neighbours.length > 0 ? me.hasMic : null, others: neighbours,
      };
      if (this.nextSeat === null) this.people.update(frame, this.space, this.session.inputSources, seconds, this.controls.isVisible && this.view === 'look', (source) => this.snacks.heldBy(source));
      this.snacks.update(frame, this.space, this.session.inputSources, seconds);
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
      case 'start':
        if (reel instanceof FilmReel) void reel.startNow();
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
      case 'captions-on':
        return this.events.onToggleCaptions();
      case 'smaller':
      case 'larger':
        return this.setScreen({ ...screenSettings, size: screenSettings.size + (action.id === 'larger' ? 1 : -1) });
      case 'nearer':
      case 'farther':
        return this.setScreen({ ...screenSettings, nearer: screenSettings.nearer + (action.id === 'nearer' ? 1 : -1) });
      case 'snacks':
        this.snacks.isOn = !this.snacks.isOn;
        return;
      case 'person':
        return this.events.onPerson(action.person);
      case 'hat':
        return this.events.onHat(action.hat);
      case 'mic':
        void this.events.onMic().catch((error: Error) => (this.notice = { text: error.message, until: performance.now() + NOTICE_MS }));
        return;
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

  private setScreen({ size, nearer }: ScreenSettings): void {
    const within = (value: number, [least, most]: readonly [number, number]): number => Math.min(most, Math.max(least, value));
    Object.assign(this.screenSettings, { size: within(size, SCREEN_LIMITS.size), nearer: within(nearer, SCREEN_LIMITS.nearer) });
    this.fitScreen();
  }

  /** The screen takes the shape of the picture. */
  private fitScreen(): void {
    this.aspect = this.reel.shape.aspect;
    this.shape = screenShape(this.aspect, this.screenSettings);
    this.screen.setShape(this.shape);
    this.hole.setShape(this.shape);
    this.sign.setShape(this.shape);
    this.layer?.setShape(this.shape);
    this.hall?.setScreen(this.shape);
    this.sound?.setScreen(this.shape);
    // What is on the layer was drawn for another shape.
    this.drawn.version = -1;
  }

  /** The lamps go down when the film starts and come back when it stops, and everything goes dark to change seats. */
  private keepLight(seconds: number, isPlaying: boolean): void {
    const { phase, position } = this.reel;
    const goal = isPlaying ? HOUSE_LIGHTS.film : position > 0 && phase !== 'ended' ? HOUSE_LIGHTS.paused : HOUSE_LIGHTS.open;
    this.lamps = dimLights(this.lamps, goal, seconds);
    const step = seconds / BLINK;
    this.fade = this.nextSeat ? Math.max(0, this.fade - step) : Math.min(1, this.fade + step);
    this.hall?.setLight(this.lamps, this.fade);
    this.snacks.setLight(this.lamps, this.fade);
    this.people.setLight(this.lamps, this.fade);
  }

  private drawFilm(film: NonNullable<HeadsetFrame['film']>, version: number, frame: XRFrame | undefined): void {
    const { layer, drawn } = this;
    const isNew = version !== drawn.version;
    if (isNew) this.screenLight.update(this.renderer, film.image, film.parts[0]);
    if (layer?.ready && frame) {
      if (isNew || film.relief !== drawn.relief || film.screenPlane !== drawn.screenPlane || film.light !== drawn.light || layer.needsRedraw) layer.draw(frame, film);
      this.screen.group.visible = false;
      this.hole.mesh.visible = true;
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
    this.snacks.setSeat(place);
    this.controls.panel.setEyes(eyes.x, eyes.y, eyes.z, eyes.turn);
    this.seat = seat;
    this.people.company.me.seat = seat;
    this.nextSeat = null;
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
    this.hole.dispose();
    this.sign.dispose();
    this.people.dispose();
    this.screenLight.dispose();
    this.controls.dispose();
    this.snacks.dispose();
    this.hall?.dispose();
  }
}
