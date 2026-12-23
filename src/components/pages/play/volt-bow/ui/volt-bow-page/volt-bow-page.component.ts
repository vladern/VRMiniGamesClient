import { type AfterViewInit, ChangeDetectionStrategy, Component, HostListener, type OnDestroy, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SOUND_PLAYER } from '../../../../../../shared/di/sound-player.token';
import { isTyping } from '../../../../../../shared/utils/dom-events';
import { clearAframeFullscreen } from '../../../../../shared/aframe/clear-fullscreen';
import { XrFrameLoop } from '../../../../../shared/aframe/xr-frame-loop';
import { BOWL } from '../../domain/volt-bow.constants';
import { VoltBowEngine } from '../../domain/volt-bow.engine';
import type { Shot, VoltBowEvent } from '../../domain/volt-bow.types';
import { YARD_Y } from '../../domain/yard.constants';
import { VOLT_BOW_SOUNDS, provideVoltBow } from '../composition-root';
import { boardText } from '../feedback/board-text';
import { BowFeel } from '../feedback/bow-feel';
import { hintFor } from '../feedback/hint-for';
import { soundFor } from '../feedback/sound-for';
import { BowHands } from '../input/bow-hands';
import type { BowHold, Side } from '../input/bow-hold.types';
import { FlatBow } from '../input/flat-bow';
import { pathDots } from '../input/path-dots';
import { VoltBowSceneComponent } from '../volt-bow-scene/volt-bow-scene.component';

/** Only the start of the path is drawn: enough to learn the drop, not to aim for you. */
const DOTS = { everyM: 0.9, max: 13 };

/** Volt Bow page: joins the engine with the bow in the hands, the scene, the sounds and the vibration. */
@Component({
  selector: 'vrmg-volt-bow-page',
  imports: [RouterLink, VoltBowSceneComponent],
  templateUrl: './volt-bow-page.component.html',
  styleUrl: './volt-bow-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideVoltBow()],
})
export class VoltBowPageComponent implements AfterViewInit, OnDestroy {
  readonly sound = inject(SOUND_PLAYER);
  private readonly voices = inject(VOLT_BOW_SOUNDS);
  private readonly scene = viewChild(VoltBowSceneComponent);
  private readonly engine = new VoltBowEngine();
  private readonly feel = new BowFeel();
  private readonly frames = new XrFrameLoop(
    () => this.scene()?.scene,
    (time) => this.onFrame(time)
  );
  private hold: BowHold | null = null;
  private lastTime = 0;
  private hasShot = false;

  protected readonly hands = new BowHands();
  protected readonly flat = new FlatBow();
  readonly isPaused = signal(false);
  readonly isRunning = signal(false);
  /** Help on a flat screen; the headset has its own, over the yard. */
  readonly hint = signal('');

  constructor() {
    this.sound.setSceneActive(false);
    clearAframeFullscreen();
  }

  ngAfterViewInit(): void {
    this.startFrames();
  }

  ngOnDestroy(): void {
    this.frames.stop();
    this.sound.setSceneActive(false);
    clearAframeFullscreen();
  }

  onVrChange(): void {
    this.flat.cancel();
    if (!this.scene()?.inVr()) {
      clearAframeFullscreen();
      this.setPaused(true);
    }
    this.startFrames();
  }

  onPress(side: Side): void {
    this.sound.unlockAudio();
    if (this.isPaused()) return this.setPaused(false);
    if (this.scene()?.inVr()) this.hands.press(side);
    else this.flat.press();
  }

  onRelease(side: Side): void {
    if (!this.hold) return;
    const isInVr = this.scene()?.inVr();
    const shot = isInVr ? this.hands.release(side) : this.flat.release(this.hold);
    if (shot && !this.isPaused()) this.shoot(shot);
  }

  onPause(): void {
    this.setPaused(!this.isPaused());
  }

  /** Flat screen: the arrow goes to the bowl by itself. */
  lightFlat(): void {
    if (this.isPaused() || this.flat.isLit || !this.engine.takeCharge()) return;
    this.flat.light();
    this.react([{ type: 'charged', at: BOWL }]);
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (document.hidden) this.setPaused(true);
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (isTyping(event) || event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'p' || key === 'escape') this.onPause();
    if (key === 'c') this.lightFlat();
  }

  private shoot(shot: Shot): void {
    const events = this.engine.loose(shot);
    if (events.length === 0) return;
    this.hasShot = true;
    this.hands.spend();
    this.flat.spend();
    this.feel.shoot(shot.pull);
    this.react(events);
  }

  private setPaused(isPaused: boolean): void {
    if (isPaused && !this.isFighting()) return;
    this.isPaused.set(isPaused);
    this.syncMusic();
  }

  private isFighting(): boolean {
    const { status } = this.engine.getState();
    return status === 'wave' || status === 'break';
  }

  private syncMusic(): void {
    this.sound.setSceneActive(this.isFighting() && !this.isPaused());
  }

  private startFrames(): void {
    this.lastTime = performance.now();
    this.frames.start();
  }

  private onFrame(time: number): void {
    const scene = this.scene();
    if (!scene) return;
    const dt = Math.min(0.05, Math.max(0.001, (time - this.lastTime) / 1000));
    this.lastTime = time;
    const isPaused = this.isPaused();
    this.hold = scene.inVr() ? this.hands.update(scene.hands(), scene.eye(), isPaused ? 0 : dt) : this.flatHold(isPaused ? 0 : dt);
    if (!isPaused) this.feelBow(dt);
    if (!isPaused) this.react(this.engine.step(dt));
    const state = this.engine.getState();
    const help = isPaused ? [] : hintFor(state, this.hold, scene.inVr(), this.hasShot);
    this.publish(scene.inVr() ? '' : help.join('. '));
    scene.draw({
      state,
      hold: this.hold,
      board: boardText(state, isPaused),
      hint: scene.inVr() ? help : [],
      dots: !scene.inVr() && this.hold?.isDrawing ? pathDots(this.hold, YARD_Y, DOTS.everyM, DOTS.max) : [],
      nowS: time / 1000,
      dt: isPaused ? 0 : dt,
    });
  }

  private flatHold(dt: number): BowHold | null {
    const aim = this.scene()?.flatAim(this.hold?.pull ?? 0, dt);
    return aim ? this.flat.update(aim.eye, aim.ray, aim.rest, dt) : null;
  }

  /** The ticks of the string, and the bowl that lights the arrow. */
  private feelBow(dt: number): void {
    const { hold } = this;
    if (!hold) return;
    const { pulses, sounds } = this.feel.next(hold, dt);
    for (const { hand, intensity, durationMs } of pulses) {
      this.scene()?.pulse(hand === 'bow' ? this.hands.bowHand : this.hands.freeHand, intensity, durationMs);
    }
    for (const sound of sounds) this.play(...sound);
    if (!this.scene()?.inVr() || !this.hands.isInBowl() || !this.engine.takeCharge()) return;
    this.hands.light();
    this.scene()?.pulse(this.hands.freeHand, 0.9, 160);
    this.react([{ type: 'charged', at: BOWL }]);
  }

  private play(...[sound, place]: Parameters<typeof this.voices.play>): void {
    if (this.sound.sfxEnabled()) this.voices.play(sound, place);
  }

  /** Updates the page only on changes, so Angular does no work on most frames. */
  private publish(hint: string): void {
    this.hint.set(hint);
    this.isRunning.set(this.isFighting());
  }

  private react(events: readonly VoltBowEvent[]): void {
    if (events.length === 0) return;
    this.scene()?.react(events);
    for (const event of events) {
      const voice = soundFor(event);
      if (voice) this.play(...voice);
      if (event.type === 'gate-hit') for (const side of ['left', 'right'] as const) this.scene()?.pulse(side, 0.35, 60);
      if (event.type === 'gong' || event.type === 'gameover' || event.type === 'victory') this.syncMusic();
    }
  }
}
