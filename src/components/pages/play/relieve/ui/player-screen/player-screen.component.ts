import { ChangeDetectionStrategy, Component, ElementRef, NgZone, type OnDestroy, computed, effect, inject, output, signal, untracked, viewChild } from '@angular/core';
import { clock } from '../../domain/watched/clock';
import { loadingCard } from '../../domain/watched/loading-card';
import { waitingWords } from '../../domain/watched/waiting-words';
import { LoadingScreenComponent } from '../loading-screen/loading-screen.component';
import { Cinema } from '../player/cinema';
import type { CinemaState } from '../player/cinema.types';
import type { FilmSource } from '../player/film/film.types';
import { loadRoom } from '../scene/room/load-room';
import { isLightDevice } from '../session/is-light-device';
import { RelieveSession } from '../session/relieve-session';
import { WatchParty } from '../session/watch-party';
import { BENCH_REPORTS, DEPTH_ESTIMATORS, KEPT_DEPTH } from '../tokens';
import { ViewingPanelComponent } from './viewing-panel.component';

/** Seconds from where it starts within which nobody has watched it yet. */
const JUST_OPEN = 0.5;
const NOTHING: CinemaState = { phase: 'preparing', wantsPlay: false, position: 0, duration: 0, isInHeadset: false, waited: 0, loading: null, preparation: null, others: '' };
const JUMP_SECONDS = 10;
const IDLE_MS = 3000;
const REMEMBER_MS = 10_000;

/** Plays the film on the page, and opens the door of the cinema. */
@Component({
  selector: 'vrmg-relieve-player',
  imports: [LoadingScreenComponent, ViewingPanelComponent],
  templateUrl: './player-screen.component.html',
  styleUrl: './player-screen.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKey($event)', '(document:fullscreenchange)': 'onFullscreen()', '(window:pagehide)': 'onPageHide()' },
})
export class PlayerScreenComponent implements OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly reports = inject(BENCH_REPORTS);
  private readonly estimators = inject(DEPTH_ESTIMATORS);
  private readonly keptDepth = inject(KEPT_DEPTH);
  protected readonly session = inject(RelieveSession);
  protected readonly party = inject(WatchParty);
  readonly closed = output<void>();
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly theatre = viewChild.required<ElementRef<HTMLElement>>('theatre');

  protected readonly clock = clock;
  protected readonly state = signal<CinemaState>(NOTHING);
  protected readonly hasHeadset = signal(false);
  protected readonly isFilling = signal(false);
  protected readonly isIdle = signal(false);
  /** Where the viewer is dragging the slider to, or null. */
  protected readonly dragged = signal<number | null>(null);
  protected readonly problem = signal('');
  /** It won't play, and there is nothing to wait for. */
  private readonly isBroken = signal(false);
  /** Its 3D got ready before anybody pressed play. */
  private readonly hasWaited = signal(false);
  /** The film has played since it was opened, here or in the headset. */
  private readonly hasPlayed = signal(false);
  /** Play was pressed before the film was open. */
  private readonly isAsked = signal(false);
  protected readonly position = computed(() => this.dragged() ?? this.state().position);
  protected readonly wantsPlay = computed(() => this.isAsked() || (this.state().wantsPlay && this.state().phase !== 'ended'));
  protected readonly card = computed(() => (this.isBroken() ? null : loadingCard({ ...this.state(), wantsPlay: this.wantsPlay() })));
  protected readonly message = computed(() => {
    const { phase, waited } = this.state();
    return phase === 'waiting' && !this.card() && !this.isBroken() ? waitingWords(waited) : '';
  });
  protected readonly isFresh = computed(() => this.hasWaited() && this.state().phase === 'paused' && !this.wantsPlay() && !this.isBroken());
  /** In a headset, a film that is ready waits for the viewer to go into the cinema. */
  protected readonly isAtDoor = computed(() => this.hasHeadset() && this.session.source()?.kind === 'video' && this.state().phase === 'paused' && !this.hasPlayed() && !this.card() && !this.wantsPlay() && !this.isBroken());
  /** Only on the page: in the headset the AI makes the view jerk, and following something with the eyes would be unpleasant. */
  protected readonly showsGame = computed(() => this.state().preparation !== null && !this.state().isInHeadset);
  private cinema: Cinema | null = null;
  /** The one `cinema` has. */
  private playing: FilmSource | null = null;
  private idleTimer = 0;
  private rememberedAt = 0;

  constructor() {
    void navigator.xr?.isSessionSupported('immersive-vr').then((supported) => {
      this.hasHeadset.set(supported);
      // So the room is there when the viewer goes in.
      return supported ? loadRoom() : null;
    }).catch(() => undefined);
    effect(() => {
      const source = this.session.source();
      if (source) untracked(() => void this.open(source, this.stage().nativeElement));
    });
    effect(() => {
      const picture = this.session.picture();
      this.cinema?.setPicture(picture);
    });
    effect(() => {
      const [person, hat] = [this.session.person(), this.session.hat()];
      this.cinema?.dress(person, hat);
    });
    effect(() => {
      const captions = this.session.captions();
      const name = this.session.captionsName();
      if (this.cinema) Object.assign(this.cinema, { captions, captionsName: name });
    });
    effect(() => {
      this.party.companion();
      untracked(() => this.accompany());
    });
    let quality = this.session.quality();
    effect(() => {
      const chosen = this.session.quality();
      if (chosen !== quality) void this.cinema?.setQuality(chosen);
      quality = chosen;
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.idleTimer);
    this.remember();
    this.stop();
    this.party.show(null);
  }

  protected valueOf({ target }: Event): string {
    return (target as HTMLInputElement).value;
  }

  protected togglePlay(): void {
    const { cinema } = this;
    if (this.session.source()?.kind !== 'video') return;
    if (!cinema) {
      // Still opening: it starts as soon as it can.
      this.isAsked.update((isAsked) => !isAsked);
      return;
    }
    if (this.wantsPlay()) {
      cinema.pause();
      this.remember();
    } else {
      this.run(() => cinema.play());
    }
    this.state.set(cinema.state);
  }

  protected startNow(): void {
    const { cinema } = this;
    if (cinema) this.run(() => cinema.startNow());
  }

  protected onStage(): void {
    // On a touch screen the first tap only brings the controls back.
    if (!this.isFilling() || !this.isIdle()) this.togglePlay();
  }

  protected onSeek(time: number): void {
    this.cinema?.seek(time);
    this.dragged.set(null);
    if (this.cinema) this.state.set(this.cinema.state);
  }

  protected enterVr(compares: boolean): void {
    const { cinema } = this;
    if (cinema) this.run(() => cinema.enterVr(compares));
  }

  protected async toggleFill(): Promise<void> {
    if (this.isFilling()) {
      if (document.fullscreenElement) await document.exitFullscreen();
      this.isFilling.set(false);
      return;
    }
    this.isFilling.set(true);
    this.wake();
    // An iPhone has no full screen for pages, and there covering the window has to do.
    await this.theatre().nativeElement.requestFullscreen?.().catch(() => undefined);
  }

  protected onFullscreen(): void {
    if (!document.fullscreenElement) this.isFilling.set(false);
  }

  protected wake(): void {
    if (this.isIdle()) setTimeout(() => this.isIdle.set(false));
    clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => this.isIdle.set(this.isFilling() && this.wantsPlay()), IDLE_MS);
  }

  protected onKey(event: KeyboardEvent): void {
    const { tagName } = event.target as HTMLElement;
    if (event.ctrlKey || event.metaKey || event.altKey || ['INPUT', 'SELECT'].includes(tagName)) return;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => this.onSeek(this.state().position - JUMP_SECONDS),
      ArrowRight: () => this.onSeek(this.state().position + JUMP_SECONDS),
      d: () => this.toggleRelief(),
      f: () => void this.toggleFill(),
      Escape: () => this.isFilling.set(false),
      ...(!['BUTTON', 'SUMMARY'].includes(tagName) && { ' ': () => this.togglePlay() }),
    };
    const action = actions[event.key];
    if (!action) return;
    if (event.key !== 'Escape') event.preventDefault();
    action();
    this.wake();
  }

  protected remember(): void {
    const { cinema } = this;
    if (!cinema) return;
    this.rememberedAt = performance.now();
    const { position, duration } = cinema.state;
    const { session } = this;
    // The film may be closed by the time its picture is ready, so it has to be asked for now.
    const picture = cinema.snapshot();
    void session.remember(position, duration, picture, !this.wantsPlay());
  }

  /** Headsets and phones may never come back to the page. */
  protected onPageHide(): void {
    this.remember();
    const { cinema, playing } = this;
    if (playing?.kind === 'video' && cinema) playing.report?.('stopped', cinema.state.position, true);
  }

  private stop(): void {
    const { cinema, playing } = this;
    if (playing?.kind === 'video' && cinema) playing.report?.('stopped', cinema.state.position, true);
    cinema?.dispose();
    this.cinema = null;
    this.playing = null;
  }

  /** Between no 3D and the way of watching it had before. */
  private toggleRelief(): void {
    const { mode } = this.session.picture();
    if (mode !== 'flat') this.lastMode = mode;
    this.session.setPicture({ mode: mode === 'flat' ? this.lastMode : 'flat' });
  }
  private lastMode = this.session.picture().mode === 'flat' ? ('red-cyan' as const) : this.session.picture().mode;

  private async open(source: FilmSource, stage: HTMLElement): Promise<void> {
    this.stop();
    this.state.set(NOTHING);
    this.problem.set('');
    this.isBroken.set(false);
    this.hasWaited.set(false);
    this.hasPlayed.set(false);
    // A canvas keeps its graphics context for good, so every film gets a new one.
    const canvas = document.createElement('canvas');
    stage.replaceChildren(canvas);
    try {
      const hasGpu = Boolean(await navigator.gpu?.requestAdapter().catch(() => null));
      if (!hasGpu && source.layout === 'mono' && this.party.role() !== 'guest') this.problem.set("This browser can't make 3D, so you'll see the original picture. Files that are 3D already do work. A recent Chrome or Edge, or the browser of a Quest, can make it.");
      // The cinema draws on every frame, and Angular has nothing to check in most of them.
      const cinema = await this.zone.runOutsideAngular(() =>
        Cinema.open(canvas, source, { picture: this.session.picture(), quality: this.session.quality(), isLightDevice: isLightDevice(), newDepth: hasGpu ? () => this.estimators.take() : null, keptDepth: this.keptDepth }, {
          onState: (state) => this.follow(state),
          onPicture: (picture) => this.session.setPicture(picture),
          onNextCaptions: () => this.session.nextTrack(),
          onToggleCaptions: () => this.session.toggleCaptions(),
          onPerson: (person) => this.session.setPerson(person),
          onHat: (hat) => this.session.setHat(hat),
          onMic: () => this.party.toggleMic(),
          onBroken: (message) => this.giveUp(message),
          onDepthLost: (message) => {
            console.warn('The 3D stopped', message);
            this.problem.set("The 3D couldn't go on, so you're seeing the original picture. Open the film again to try once more.");
          },
          onLayout: (layout) => {
            this.zone.run(() => this.session.findLayout(layout));
            this.startAtOnce();
          },
          onReport: (report) => this.reports.save(report),
        }),
      );
      if (!canvas.isConnected || this.session.source() !== source) {
        cinema.dispose();
        return;
      }
      this.cinema = cinema;
      this.playing = source;
      if (source.kind === 'video') source.report?.('playing', cinema.state.position, true);
      cinema.captions = this.session.captions();
      cinema.captionsName = this.session.captionsName();
      cinema.setPicture(this.session.picture());
      cinema.dress(this.session.person(), this.session.hat());
      this.accompany();
      if (this.isAsked()) this.run(() => cinema.play());
      else if (source.layout !== 'mono') this.startAtOnce();
      this.isAsked.set(false);
      await this.zone.runOutsideAngular(() => cinema.prepare());
    } catch (error) {
      if (this.session.source() === source) this.giveUp(error instanceof Error ? error.message : String(error));
    }
  }

  private giveUp(problem: string): void {
    this.problem.set(problem);
    this.isBroken.set(true);
  }

  /** A film that is 3D already has nothing to get ready, so it just starts. Not with others, nor if it was stopped halfway, nor in a headset, where the cinema comes first. */
  private startAtOnce(): void {
    const { cinema, playing } = this;
    if (!cinema || playing?.kind !== 'video' || this.party.companion() || this.hasHeadset()) return;
    if (cinema.state.wantsPlay || Math.abs(cinema.state.position - playing.start) > JUST_OPEN) return;
    // Some browsers want a click first, and then the button is there.
    this.zone.runOutsideAngular(() => cinema.play()).catch(() => cinema.pause());
  }

  /** Watches what is on with the room, if there is one. */
  private accompany(): void {
    const { cinema, party } = this;
    if (!cinema || !this.playing) return;
    const companion = party.companion();
    if (companion) party.show(this.playing, this.session.tracks(), cinema.mapRoom);
    cinema.accompany(companion);
  }

  private follow(state: CinemaState): void {
    this.state.set(state);
    if (state.phase === 'playing') this.hasPlayed.set(true);
    if (state.preparation) this.hasWaited.set(true);
    else if (state.phase === 'playing') this.hasWaited.set(false);
    if (state.phase === 'ended' || (state.phase === 'playing' && performance.now() - this.rememberedAt > REMEMBER_MS)) this.remember();
  }

  private run(action: () => Promise<void>): void {
    this.zone.runOutsideAngular(action).catch((error: unknown) => this.problem.set(error instanceof Error ? error.message : String(error)));
  }
}
