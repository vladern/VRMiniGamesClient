import type { WebGLRenderer } from 'three';
import { Company } from '../../application/together/company';
import type { HatName, PersonName } from '../../domain/company/company.types';
import { captionAt } from '../../domain/captions/caption-at';
import type { Caption } from '../../domain/captions/caption.types';
import type { FrameLayout } from '../../domain/film/frame-layout.types';
import type { PictureSettings } from '../../domain/film/picture-settings.types';
import { parallax } from '../../domain/parallax';
import type { Viewing } from '../../domain/parallax.types';
import { QualityGovernor } from '../../domain/quality/quality-governor';
import { QUALITY_LEVELS, startingLevel } from '../../domain/quality/quality-levels';
import type { QualityChoice } from '../../domain/quality/quality.types';
import { TARGETS } from '../../domain/targets';
import { loadingCard } from '../../domain/watched/loading-card';
import type { Loading } from '../../domain/watched/loading-card.types';
import { restReminder } from '../../domain/watched/rest-reminder';
import { waitingWords } from '../../domain/watched/waiting-words';
import { CaptionPicture } from '../scene/caption-picture';
import { FlatScreen } from '../scene/flat-screen';
import type { FilmView } from '../scene/film-view.types';
import { THREE } from '../scene/three';
import type { CinemaEvents, CinemaOptions, CinemaState } from './cinema.types';
import { FilmReel } from './film/film-reel';
import type { FilmSource } from './film/film.types';
import type { PhotoReel } from './film/photo-reel';
import type { FilmPicture } from './film/reel.types';
import type { Companion } from './film/together.types';
import { HeadsetShow } from './headset-show';
import { SessionMeter } from './measure/session-meter';
import { openReel } from './open-reel';
import { takeSnapshot } from './take-snapshot';

const STATE_EVERY_MS = 250;

/** Shows one film or photo, on the page or in the headset. */
export class Cinema {
  captions: readonly Caption[] = [];
  /** What the panel of the headset calls them, or empty if there are none to choose. */
  captionsName = '';
  private message = '';
  private loading: Loading | null = null;
  private isBroken = false;
  private hasLostDepth = false;
  private hasCompany = false;
  private readonly alone = new Company(() => undefined);
  private company = this.alone;
  /** Seconds of film seen in the headset without leaving it. */
  private seen = 0;
  private drawnAt = 0;
  private waited = 0;
  private readonly meter = new SessionMeter();
  private readonly flat = new FlatScreen();
  private readonly captionPicture = new CaptionPicture();
  private readonly governor: QualityGovernor;
  private reel!: FilmReel | PhotoReel;
  private picture: PictureSettings;
  private headset: HeadsetShow | null = null;
  private stateAt = 0;
  private lastPhase = '';
  private isDisposed = false;
  private readonly onHidden = (): void => {
    // The page stops drawing, so the film would run out of depth unseen.
    if (document.hidden && !this.headset) this.pause();
  };

  private constructor(
    private readonly renderer: WebGLRenderer,
    private readonly source: FilmSource,
    private readonly options: CinemaOptions,
    private readonly events: CinemaEvents,
  ) {
    this.picture = options.picture;
    this.governor = new QualityGovernor(startingLevel(options.quality, options.isLightDevice));
    document.addEventListener('visibilitychange', this.onHidden);
  }

  /** Opens the film. It can be seen at once, and `prepare` gets its depth. */
  static async open(canvas: HTMLCanvasElement, source: FilmSource, options: CinemaOptions, events: CinemaEvents): Promise<Cinema> {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    const cinema = new Cinema(renderer, source, options, events);
    const { newDepth, keptDepth, isLightDevice } = options;
    const parts = {
      renderer,
      newDepth: newDepth && (() => {
        cinema.loading = { share: null };
        return newDepth();
      }),
      keptDepth,
      onLoading: (loading: Loading) => (cinema.loading = loading),
      onBroken: (message: string) => {
        cinema.message = message;
        cinema.isBroken = true;
        events.onBroken(message);
      },
      onDepthLost: (message: string) => {
        cinema.hasLostDepth = true;
        events.onDepthLost(message);
      },
      onLayout: (layout: FrameLayout) => events.onLayout(layout),
    };
    try {
      cinema.reel = await openReel(source, cinema.governor.level, isLightDevice, parts, cinema.meter.recorder);
    } catch (error) {
      cinema.dispose();
      throw error;
    }
    canvas.addEventListener('webglcontextlost', () => !cinema.isDisposed && parts.onBroken('The graphics chip restarted. Open the film again: it goes on from here.'));
    renderer.setAnimationLoop((time, frame) => {
      // An error here would stop the loop, and the film would hang for good.
      try {
        cinema.draw(time, frame);
      } catch (error) {
        console.error('A picture was lost', error);
      }
    });
    return cinema;
  }

  get state(): CinemaState {
    const { phase, wantsPlay, position, duration } = this.reel;
    const film = this.reel instanceof FilmReel ? this.reel : null;
    return { phase, wantsPlay, position, duration, isInHeadset: this.headset !== null, waited: this.waited, loading: this.loading, preparation: film?.preparation ?? null, others: film?.othersWords ?? '' };
  }

  /** Depth maps it keeps at most. */
  get mapRoom(): number {
    return this.reel instanceof FilmReel ? this.reel.mapRoom : 0;
  }

  /** Watches the film with a room, or alone again. */
  accompany(companion: Companion | null): void {
    this.hasCompany = companion !== null;
    this.company = companion?.company ?? this.alone;
    this.headset?.accompany(this.company);
    if (this.reel instanceof FilmReel) this.reel.accompany(companion);
  }

  /** Who the viewer is, and what they have on their head, while there is nobody else. */
  dress(person: PersonName | null, hat: HatName): void {
    Object.assign(this.alone.me, { person, hat });
  }

  async prepare(): Promise<void> {
    await Promise.all([this.reel.prepare(), this.meter.watchBattery()]);
  }

  play(): Promise<void> {
    return this.reel.play();
  }

  /** Without waiting for the rest of the depth. */
  async startNow(): Promise<void> {
    if (this.reel instanceof FilmReel) await this.reel.startNow();
  }

  pause(): void {
    this.reel.pause();
  }

  seek(time: number): void {
    this.reel.seek(time);
  }

  /** Takes effect on the next frame, whether the film plays or not. */
  setPicture(picture: PictureSettings): void {
    this.picture = picture;
  }

  async setQuality(choice: QualityChoice): Promise<void> {
    this.options.quality = choice;
    this.governor.level = startingLevel(choice, this.options.isLightDevice);
    await this.applyLevel();
  }

  /** Must be called straight from a click: the browser asks for it before showing the headset view. */
  async enterVr(compares = false): Promise<void> {
    const { reel } = this;
    this.headset = await HeadsetShow.enter(this.renderer, reel, this.source.title, {
      onPicture: (picture) => {
        this.picture = picture;
        this.events.onPicture(picture);
      },
      onNextCaptions: () => this.events.onNextCaptions(),
      onToggleCaptions: () => this.events.onToggleCaptions(),
      onPerson: (person) => this.events.onPerson(person),
      onHat: (hat) => this.events.onHat(hat),
      onMic: () => this.events.onMic(),
      onEnd: () => {
        this.headset = null;
        this.meter.stop();
        this.reel.pause();
        this.publish(true);
      },
    }, this.company);
    this.seen = 0;
    this.meter.restart();
    if (compares && reel instanceof FilmReel) await this.headset.compare(reel, this.meter, () => this.publish(false));
    // Among several, each one comes in when they like and then somebody presses play.
    else if (this.hasCompany && reel instanceof FilmReel) await reel.audio.resume();
    else await reel.play();
  }

  /** A small picture of what is on, for the list of films left halfway. */
  snapshot(): Promise<Blob | null> {
    const picture = this.reel.update(performance.now(), this.picture.intensity);
    if (!picture || this.headset || this.isDisposed) return Promise.resolve(null);
    return takeSnapshot(this.renderer, picture.image, this.reel.shape.views[0], this.reel.shape.aspect);
  }

  dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    document.removeEventListener('visibilitychange', this.onHidden);
    this.renderer.setAnimationLoop(null);
    this.headset?.dispose();
    this.reel?.dispose();
    this.captionPicture.dispose();
    this.renderer.dispose();
  }

  private draw(time: number, frame?: XRFrame): void {
    const now = performance.now();
    const { reel, renderer } = this;
    if (this.headset && reel.phase === 'playing') this.seen += (now - this.drawnAt) / 1000;
    this.waited = reel.phase === 'waiting' ? this.waited + (now - this.drawnAt) / 1000 : 0;
    this.drawnAt = now;
    const picture = reel.update(now, this.picture.intensity, time);
    this.captionPicture.write(captionAt(this.captions, reel.position), reel.shape.aspect);
    const session = renderer.xr.getSession();
    if (session && this.headset) {
      this.headset.draw({ now, frame, film: picture && this.view(picture, this.picture.isRelief, this.headset.viewing), version: picture ? picture.version + this.captionPicture.version : 0, picture: this.picture, captions: this.captionsName, hasCaptionsOn: this.captions.length > 0, message: this.words, card: this.isBroken || this.hasLostDepth ? null : loadingCard(this.state), state: this.state });
    } else if (picture && !session) {
      this.flat.draw(renderer, this.view(picture, this.picture.mode !== 'flat', null), reel.shape.aspect, this.picture);
    }
    if (reel instanceof FilmReel) this.measure(now, time, reel, session);
    this.tell(now);
  }

  /** What to say on the panel in place of the title. */
  private get words(): string {
    const { phase, wantsPlay } = this.reel;
    if (this.isBroken) return this.message;
    if (this.hasLostDepth) return "The 3D stopped. Open the film again to get it back.";
    // The card on the screen says it all.
    if (loadingCard(this.state)) return '';
    if (!wantsPlay) return restReminder(this.seen);
    return phase === 'waiting' && wantsPlay ? waitingWords(this.waited) : '';
  }

  private view({ image, depthMap }: FilmPicture, isRelief: boolean, viewing: Viewing | null): FilmView {
    const { intensity, swapEyes } = this.picture;
    const { separation, screenPlane } = parallax({ intensity, screenPlane: this.picture.screenPlane, viewing });
    // A file with both views in it has its own relief; the strength only applies to the one the AI makes.
    const scale = this.reel.shape.layout === 'mono' ? separation : 1;
    return {
      image, depthMap, screenPlane,
      parts: this.reel.shape.views,
      relief: isRelief ? scale * (swapEyes ? -1 : 1) : 0,
      captions: this.captionPicture,
      light: 1,
    };
  }

  private measure(now: number, time: number, reel: FilmReel, session: XRSession | null): void {
    const refreshHz = session?.frameRate ?? (session ? TARGETS.refreshHz : 60);
    const window = this.meter.tick(now, time, refreshHz, reel);
    if (!window || this.headset?.isComparing) return;
    if (session) this.publish(false);
    // What happens while it gets ready says nothing about how it plays.
    if (reel.waitsForDepth && reel.phase !== 'playing') return;
    // On a page the refresh rate of the screen is unknown, so only the depth tells.
    const strain = { missedRefreshRatio: session ? window.missedRefreshRatio : 0, aheadSeconds: reel.waitsForDepth ? null : (window.aheadSeconds ?? null) };
    if (this.options.quality === 'auto' && this.governor.judge(strain)) void this.applyLevel();
  }

  private async applyLevel(): Promise<void> {
    if (this.reel instanceof FilmReel) await this.reel.setLevel(QUALITY_LEVELS[this.governor.level]);
  }

  private publish(hasEnded: boolean): void {
    if (!(this.reel instanceof FilmReel) || (this.meter.windows.length === 0 && this.meter.tuning.length === 0)) return;
    const { depthSide, mapsPerSecond, pictureSide } = QUALITY_LEVELS[this.governor.level];
    const { mode: _mode, ...picture } = this.picture;
    const place = { inHeadset: true, layout: this.reel.shape.layout, filmSize: this.headset?.filmSize ?? null };
    this.events.onReport(this.meter.report({ quality: this.options.quality, depthSide, mapsPerSecond, pictureSide, ...picture }, place, this.reel.figures, hasEnded));
  }

  private tell(now: number): void {
    const { state } = this;
    if (now - this.stateAt < STATE_EVERY_MS && state.phase === this.lastPhase) return;
    this.stateAt = now;
    this.lastPhase = state.phase;
    this.events.onState(state);
  }
}
