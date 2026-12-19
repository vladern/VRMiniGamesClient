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
import { SOUND_PLAYER } from '../../../../../../shared/di/sound-player.token';
import { isTyping } from '../../../../../../shared/utils/dom-events';
import { clearAframeFullscreen } from '../../../../../shared/aframe/clear-fullscreen';
import { XrFrameLoop } from '../../../../../shared/aframe/xr-frame-loop';
import { PocketAceEngine } from '../../domain/pocket-ace.engine';
import type { PocketAceEvent, PocketAceState } from '../../domain/pocket-ace.types';
import { bannerText, hudLine } from '../feedback/pocket-ace-hud';
import { PocketAceSounds } from '../feedback/pocket-ace-sounds';
import { PocketAceSceneComponent } from '../pocket-ace-scene/pocket-ace-scene.component';
import { SHIP_SMOOTHING_S } from '../scene/ship-hold.constants';

/** Seconds after a run ends before the trigger can start another, so a held trigger can't skip the result. */
const RESTART_LOCK_S = 1.5;

/** Pocket Ace page: joins the engine with the hand, the scene and the sounds. Grey-box prototype. */
@Component({
  selector: 'vrmg-pocket-ace-page',
  imports: [RouterLink, PocketAceSceneComponent],
  templateUrl: './pocket-ace-page.component.html',
  styleUrl: './pocket-ace-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PocketAcePageComponent implements AfterViewInit, OnDestroy {
  readonly sound = inject(SOUND_PLAYER);
  private readonly scene = viewChild(PocketAceSceneComponent);
  private readonly engine = new PocketAceEngine(Date.now() % 100000);
  private readonly sounds = new PocketAceSounds(this.sound);
  private readonly frames = new XrFrameLoop(
    () => this.scene()?.scene,
    (time) => this.onFrame(time)
  );
  private lastTime = 0;
  private restartLockS = 0;

  readonly status = signal<PocketAceState['status']>('menu');
  readonly hud = signal(hudLine(this.engine.getState()));
  readonly banner = signal(bannerText(this.engine.getState()));
  readonly wave = signal('');

  constructor() {
    this.sound.setSceneActive(false);
    clearAframeFullscreen();
  }

  ngAfterViewInit(): void {
    this.startFrames();
  }

  ngOnDestroy(): void {
    this.frames.stop();
    clearAframeFullscreen();
  }

  onVrChange(): void {
    if (!this.scene()?.inVr()) clearAframeFullscreen();
    this.startFrames();
  }

  start(): void {
    this.sound.unlockAudio();
    this.restartLockS = 0;
    this.react(this.engine.startGame());
  }

  /** Trigger, click or Space: starts a run, or fires the overdrive during one. */
  onTrigger(): void {
    const { status } = this.engine.getState();
    if (status === 'playing') this.react(this.engine.overdrive());
    else if (this.restartLockS <= 0) this.start();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (isTyping(event) || event.repeat) return;
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    this.onTrigger();
  }

  private startFrames(): void {
    this.lastTime = performance.now();
    this.frames.start();
  }

  private onFrame(time: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (time - this.lastTime) / 1000));
    this.lastTime = time;
    this.followHand(dt);
    this.engine.setHead(this.scene()?.headPosition() ?? null);
    this.react(this.engine.step(dt));
    this.restartLockS = Math.max(0, this.restartLockS - dt);
    const state = this.engine.getState();
    this.scene()?.draw(state, time / 1000, dt);
    this.publish(state);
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
    const hud = hudLine(state);
    const banner = bannerText(state);
    const wave = `${state.wave + 1} / ${state.waveCount}`;
    if (hud !== this.hud()) this.hud.set(hud);
    if (banner !== this.banner()) this.banner.set(banner);
    if (wave !== this.wave()) this.wave.set(wave);
    if (state.status !== this.status()) this.status.set(state.status);
  }

  private react(events: PocketAceEvent[]): void {
    if (events.length === 0) return;
    this.scene()?.react(events);
    for (const event of events) {
      this.sounds.play(event);
      if (event.type === 'ship-hit') this.scene()?.pulse(1, 160);
      if (event.type === 'graze') this.scene()?.pulse(0.15, 20);
      if (event.type === 'gameover' || event.type === 'victory') this.restartLockS = RESTART_LOCK_S;
    }
  }
}
