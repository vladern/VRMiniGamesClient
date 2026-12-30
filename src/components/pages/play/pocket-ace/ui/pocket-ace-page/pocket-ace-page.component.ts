import {
  type AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  HostListener,
  type OnDestroy,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LeaderboardFinder } from '../../../../../../shared/application/scores/leaderboard-finder';
import { ScoreSubmitter } from '../../../../../../shared/application/scores/score-submitter';
import { SOUND_PLAYER } from '../../../../../../shared/di/sound-player.token';
import { isTyping } from '../../../../../../shared/utils/dom-events';
import { clearAframeFullscreen } from '../../../../../shared/aframe/clear-fullscreen';
import { XrFrameLoop } from '../../../../../shared/aframe/xr-frame-loop';
import { GameMenus } from '../../../../../shared/vr-menu/game-menus';
import { DirectionPadComponent } from '../../../../../shared/direction-pad/direction-pad.component';
import { directionKey } from '../../../../../shared/steering/direction-keys';
import type { GameboyDpadEvent } from '../../../../../shared/direction-pad/dpad-tracker.types';
import { GameboyShellComponent } from '../../../../../shared/gameboy-shell/gameboy-shell.component';
import { GameLeaderboard } from '../../../../../shared/leaderboard/game-leaderboard';
import { PocketAceEngine } from '../../domain/pocket-ace.engine';
import type { PocketAceEvent, PocketAceState, RunMode } from '../../domain/pocket-ace.types';
import { POCKET_ACE_MUSIC, POCKET_ACE_SAMPLES, providePocketAce } from '../composition-root';
import { aceStrip } from '../feedback/ace-strip';
import { hudCells, wallLine, wallTitle } from '../feedback/pocket-ace-hud';
import { PocketAceMusicDirector } from '../feedback/pocket-ace-music-director';
import { PocketAceSounds } from '../feedback/pocket-ace-sounds';
import { ShipHaptics } from '../feedback/ship-haptics';
import { menuFor } from '../menu/menu-for';
import type { Menu, MenuAction } from '../menu/menu.types';
import { PocketAceSceneComponent } from '../pocket-ace-scene/pocket-ace-scene.component';
import { BAR_COUNT } from '../scene/dome/dome-shader.constants';
import { ACE_CONTROLS, STRIP_PLACE } from '../input/ace-controls.constants';
import { momentOf, runEnd } from '../run-end';
import { runChoices } from '../run-choices';
import type { RunChoice } from '../run-choices.types';
import { SHIP_SMOOTHING_S } from '../scene/ship-hold.constants';

/** Seconds after a run ends before the trigger can start another, so a held trigger can't skip the result. */
const RESTART_LOCK_S = 1.5;
const TOP_SCORES = 5;

/** Pocket Ace page: joins the engine with the hand, the scene, the menu and the sounds. */
@Component({
  selector: 'vrmg-pocket-ace-page',
  imports: [RouterLink, DirectionPadComponent, GameboyShellComponent, PocketAceSceneComponent],
  templateUrl: './pocket-ace-page.component.html',
  styleUrl: './pocket-ace-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [providePocketAce()],
})
export class PocketAcePageComponent implements AfterViewInit, OnDestroy {
  readonly sound = inject(SOUND_PLAYER);
  private readonly scene = viewChild(PocketAceSceneComponent);
  private readonly engine = new PocketAceEngine(Date.now() % 100000);
  private readonly samples = inject(POCKET_ACE_SAMPLES);
  private readonly sounds = new PocketAceSounds(this.sound, this.samples);
  private readonly music = new PocketAceMusicDirector(this.sound, inject(POCKET_ACE_MUSIC));
  private readonly haptics = new ShipHaptics();
  private readonly menus = inject(GameMenus);
  private readonly frames = new XrFrameLoop(
    () => this.scene()?.scene,
    (time) => this.onFrame(time),
    this.menus.gate({
      gameId: 'pocket-ace',
      controls: ACE_CONTROLS,
      strip: { place: STRIP_PLACE, data: () => aceStrip(this.engine.getState()) },
      moment: () => momentOf(this.engine.getState().status),
      isPaused: () => this.isPaused(),
      setPaused: (isPaused) => this.setPaused(isPaused),
      play: () => this.playChosen(),
      end: () => runEnd(this.engine.getState()),
      option: { label: () => this.chosen().label, next: () => (this.choice += 1) },
      canSave: () => !this.isRunSaved && this.engine.getState().score > 0,
      save: () => this.saveRun(),
    })
  );
  private readonly isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  private lastTime = 0;
  private restartLockS = 0;
  private menuKey = '';
  /** Number of the mode picked on the menu of the headset, see runChoices. */
  private choice = 0;
  private isRunSaved = false;

  readonly modes: readonly RunMode[] = ['campaign', 'arcade'];
  /** One board for each mode, because their scores can't be compared. */
  readonly boards: Record<RunMode, GameLeaderboard> = {
    campaign: this.board('pocket-ace'),
    arcade: this.board('pocket-ace-arcade'),
  };
  readonly isPaused = signal(false);
  readonly isPlaying = signal(false);
  readonly hud = signal(hudCells(this.engine.getState()));
  readonly menu = signal<Menu | null>(null);

  constructor() {
    this.sound.setSceneActive(false);
    clearAframeFullscreen();
    for (const board of Object.values(this.boards)) void board.load();
  }

  ngAfterViewInit(): void {
    this.startFrames();
  }

  ngOnDestroy(): void {
    this.frames.stop();
    this.music.dispose();
    this.samples.dispose();
    clearAframeFullscreen();
  }

  onVrChange(): void {
    if (!this.scene()?.isImmersed()) {
      clearAframeFullscreen();
      this.setPaused(true);
    } else if (this.scene()?.inVr()) {
      // The menu of the headset keeps the triggers to itself, so nothing else would load the effects.
      this.wakeAudio();
    }
    this.startFrames();
  }

  choose(action: MenuAction): void {
    this.wakeAudio();
    switch (action) {
      case 'campaign':
        return this.start('campaign');
      case 'arcade':
        return this.start('arcade');
      case 'retry':
        return this.start('campaign', this.engine.getState().sector);
      case 'resume':
        return this.setPaused(false);
      case 'music':
        return this.sound.toggleMusic();
      case 'sound':
        return this.sound.toggleSfx();
      case 'menu':
        this.isPaused.set(false);
        return this.engine.quit();
    }
  }

  /** Click, Space, a second finger or the A button: on a flat screen the menu has its own buttons. */
  onSpecial(): void {
    if (!this.menu()) this.onTrigger();
  }

  /** Trigger, click or Space: fires the special attack. */
  onTrigger(): void {
    this.wakeAudio();
    if (!this.menu()) this.react(this.engine.special());
  }

  onPause(): void {
    this.setPaused(!this.isPaused());
  }

  /** The START button of the console: pauses, or takes the first option of the menu. */
  onStart(): void {
    const menu = this.menu();
    if (!menu) this.onPause();
    else if (this.restartLockS <= 0) this.choose(menu.options[0].action);
  }

  onDpad({ direction, active }: GameboyDpadEvent): void {
    this.scene()?.steering.hold(`pad-${direction}`, direction, active);
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (document.hidden) this.setPaused(true);
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (isTyping(event)) return;
    const direction = directionKey(event.key);
    if (direction && !this.menu()) {
      event.preventDefault();
      this.scene()?.steering.hold(event.key.toLowerCase(), direction, true);
    }
    if (event.repeat) return;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') return this.onPause();
    // With a menu open these keys press its focused button.
    if ((event.key !== ' ' && event.key !== 'Enter') || this.menu()) return;
    event.preventDefault();
    this.onTrigger();
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp({ key }: KeyboardEvent): void {
    const direction = directionKey(key);
    if (direction) this.scene()?.steering.hold(key.toLowerCase(), direction, false);
  }

  @HostListener('window:blur')
  onBlur(): void {
    this.scene()?.steering.release();
  }

  private board(gameId: string): GameLeaderboard {
    return new GameLeaderboard(gameId, TOP_SCORES, inject(LeaderboardFinder), inject(ScoreSubmitter));
  }

  private wakeAudio(): void {
    this.sound.unlockAudio();
    this.samples.wake();
  }

  private start(mode: RunMode, sector = 0): void {
    this.wakeAudio();
    this.restartLockS = 0;
    this.isRunSaved = false;
    this.isPaused.set(false);
    this.boards[mode].startRun();
    this.react(this.engine.startGame(mode, sector));
  }

  private setPaused(isPaused: boolean): void {
    if (this.engine.getState().status !== 'playing' || isPaused === this.isPaused()) return;
    this.isPaused.set(isPaused);
    if (!isPaused) this.engine.resume();
  }

  private startFrames(): void {
    this.lastTime = performance.now();
    this.frames.start();
  }

  private onFrame(time: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (time - this.lastTime) / 1000));
    this.lastTime = time;
    this.scene()?.steer(dt, this.engine.getState().status === 'playing' && !this.isPaused());
    this.followHand(dt);
    this.engine.setHead(this.scene()?.headPosition() ?? null);
    if (!this.isPaused()) this.react(this.engine.step(dt));
    this.restartLockS = Math.max(0, this.restartLockS - dt);
    const state = this.engine.getState();
    const pulse = this.haptics.next(state.ship.pos, state.status === 'playing' && !this.isPaused(), dt);
    if (pulse) this.scene()?.pulse(pulse.intensity, pulse.durationMs);
    this.music.sync(state, this.isPaused());
    this.publish(state);
    this.scene()?.draw(
      {
        state,
        nowS: time / 1000,
        dt: this.isPaused() ? 0 : dt * this.engine.timeScale(),
        levels: this.music.levels(BAR_COUNT),
        hud: this.scene()?.inVr() ? '' : wallLine(state),
        title: wallTitle(state, this.isPaused(), this.specialKey()),
      }
    );
  }

  /** What the hints call the button of the special attack on this device. */
  private specialKey(): string {
    if (this.scene()?.inVr()) return 'PULL THE TRIGGER';
    return this.isTouch ? 'PRESS A' : 'CLICK OR SPACE';
  }

  /** Eases the ship towards the hand, so tremor doesn't shake it but it never lags behind. */
  private followHand(dt: number): void {
    const target = this.scene()?.shipTarget();
    if (!target) return;
    const { pos } = this.engine.getState().ship;
    const k = 1 - Math.exp(-dt / SHIP_SMOOTHING_S);
    const eased = {
      x: pos.x + (target.pos.x - pos.x) * k,
      y: pos.y + (target.pos.y - pos.y) * k,
      z: pos.z + (target.pos.z - pos.z) * k,
    };
    this.engine.setShip(eased, target.dir, target.up);
  }

  /** Updates the texts only when they change, so Angular does no work on most frames. */
  private publish(state: PocketAceState): void {
    const hud = hudCells(state);
    if (hud.some(({ value }, i) => value !== this.hud()[i].value) || hud[2].label !== this.hud()[2].label) this.hud.set(hud);
    this.isPlaying.set(state.status === 'playing');
    const menu = menuFor({
      state,
      isPaused: this.isPaused(),
      isMusicOn: this.sound.musicEnabled(),
      isSoundOn: this.sound.sfxEnabled(),
    });
    const key = JSON.stringify(menu);
    if (key === this.menuKey) return;
    this.menuKey = key;
    this.menu.set(menu);
  }

  private react(events: PocketAceEvent[]): void {
    if (events.length === 0) return;
    this.scene()?.react(events);
    const state = this.engine.getState();
    for (const event of events) {
      this.sounds.play(event, state.head);
      this.haptics.hit(event.type);
      if (event.type !== 'gameover' && event.type !== 'victory') continue;
      this.restartLockS = RESTART_LOCK_S;
      // A new run starts where the last one got to.
      this.choice = 0;
      // With the headset on, the player saves it from the menu.
      if (!this.scene()?.inVr()) void this.saveRun();
    }
  }

  private saveRun(): Promise<number | null | false> {
    const { mode, score, wave } = this.engine.getState();
    this.isRunSaved = true;
    return this.boards[mode].save(score, wave + 1);
  }

  private chosen(): RunChoice {
    const choices = runChoices(this.engine.getState());
    return choices[this.choice % choices.length];
  }

  private playChosen(): void {
    const { mode, sector } = this.chosen();
    this.choice = 0;
    this.start(mode, sector);
  }
}
