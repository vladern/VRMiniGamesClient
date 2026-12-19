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
import { prefersReducedMotion } from '../../../../../../shared/utils/prefers-reduced-motion';
import { clearAframeFullscreen } from '../../../../../shared/aframe/clear-fullscreen';
import { XrFrameLoop } from '../../../../../shared/aframe/xr-frame-loop';
import type { GameboyDpadEvent } from '../../../../../shared/gameboy-shell/dpad-tracker.types';
import { GameboyShellComponent } from '../../../../../shared/gameboy-shell/gameboy-shell.component';
import { prefersHandheldLayout } from '../../../../../shared/gameboy-shell/prefers-handheld-layout';
import { GameLeaderboard } from '../../../../../shared/leaderboard/game-leaderboard';
import { AblastEngine } from '../../domain/ablast.engine';
import type { AblastEvent, AblastState } from '../../domain/ablast.types';
import { AblastArcadeComponent } from '../ablast-arcade/ablast-arcade.component';
import { AblastHudComponent } from '../ablast-hud/ablast-hud.component';
import { ScorePop } from '../ablast-hud/score-pop';
import { AblastSceneComponent } from '../ablast-scene/ablast-scene.component';
import type { AblastFrame, HandSide } from '../ablast-scene/ablast-scene.types';
import { cloneState, renderKey } from '../ablast-snapshot';
import { ABLAST_MUSIC, provideAblast } from '../composition-root';
import { AblastAnnouncer } from '../feedback/ablast-announcer';
import { EVENT_HAPTICS } from '../feedback/ablast-haptics';
import { AblastMusicDirector } from '../feedback/ablast-music-director';
import { AblastSounds } from '../feedback/ablast-sounds';
import { AblastControls } from '../input/ablast-controls';
import { assistAim, isOnTarget } from '../input/aim-assist';
import type { AimRay, ScreenPoint } from '../input/aim.types';
import { RunOverlayComponent } from '../run-overlay/run-overlay.component';
import { SECTORS } from '../scene/ablast-sectors.constants';
import type { ThreatCue } from '../scene/ablast-threat.types';
import { AblastWeaponAnimator } from '../scene/ablast-weapon-anim.helper';
import type { BlasterSlot } from '../scene/ablast-weapon-anim.types';
import { TelemetryPanelComponent } from '../telemetry-panel/telemetry-panel.component';
import { isFireKey } from '../input/is-fire-key';

const GAME_ID = 'a-blast';
const TOP_SCORES = 8;
const HEAD_HEIGHT = 1.55;
/** Seconds without restarting after a run, so shots still being fired can't skip the result. */
const RESTART_LOCK_S = { victory: 6, gameover: 1.5 };

/** A-Blast page: joins the engine with input, sound and the two views. */
@Component({
  selector: 'vrmg-ablast-page',
  imports: [
    RouterLink,
    AblastArcadeComponent,
    AblastHudComponent,
    AblastSceneComponent,
    GameboyShellComponent,
    RunOverlayComponent,
    TelemetryPanelComponent,
  ],
  templateUrl: './ablast-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideAblast()],
  styleUrl: './ablast-page.component.scss',
})
export class AblastPageComponent implements AfterViewInit, OnDestroy {
  readonly sound = inject(SOUND_PLAYER);
  private readonly scene = viewChild(AblastSceneComponent);
  private readonly arcade = viewChild(AblastArcadeComponent);

  private readonly engine = new AblastEngine();
  private readonly controls = new AblastControls();
  private readonly guns = new AblastWeaponAnimator();
  private readonly sounds = new AblastSounds(this.sound);
  private readonly announcer = new AblastAnnouncer();
  private readonly music = new AblastMusicDirector(this.sound, inject(ABLAST_MUSIC));
  private readonly scorePop = new ScorePop(prefersReducedMotion());
  private readonly frames = new XrFrameLoop(
    () => this.scene()?.scene,
    (time) => this.onFrame(time)
  );
  private lastTime = 0;
  private fireCooldown = 0;
  private runSeconds = 0;
  private restartLockS = 0;
  private isRunSaved = false;
  private lastRenderKey = '';
  private lastHit: AblastFrame['lastHit'] = null;

  readonly leaderboard = new GameLeaderboard(GAME_ID, TOP_SCORES, inject(LeaderboardFinder), inject(ScoreSubmitter));
  readonly snapshot = signal<AblastState>(cloneState(this.engine.getState()));
  readonly viewMode = signal<'3d' | '2d'>('3d');
  /** Sector on screen; it changes halfway through the jump. */
  readonly scenery = signal(0);
  readonly reticle = signal<ScreenPoint>({ x: 50, y: 50 });
  readonly isLocked = signal(false);
  readonly scoreScale = signal(1);
  readonly showHandheldDeck = signal(prefersHandheldLayout());

  constructor() {
    this.sound.setSceneActive(false);
    clearAframeFullscreen();
    void this.leaderboard.load();
  }

  ngAfterViewInit(): void {
    this.startFrames();
  }

  ngOnDestroy(): void {
    this.frames.stop();
    this.music.dispose();
    clearAframeFullscreen();
  }

  onVrChange(): void {
    if (!this.scene()?.inVr()) clearAframeFullscreen();
    this.startFrames();
  }

  toggleViewMode(): void {
    this.viewMode.update((mode) => (mode === '3d' ? '2d' : '3d'));
  }

  toggleMusic(): void {
    this.sound.toggleMusic();
    this.music.sync(this.engine.getState());
  }

  startOrRestart(): void {
    this.sound.unlockAudio();
    this.isRunSaved = false;
    this.fireCooldown = 0;
    this.restartLockS = 0;
    this.runSeconds = 0;
    this.guns.reset();
    this.engine.startGame();
    this.snapshot.set(cloneState(this.engine.getState()));
    this.scene()?.cancelJump();
    this.scenery.set(0);
    this.announcer.startRun();
    this.music.sync(this.engine.getState());
  }

  // Input

  @HostListener('window:blur')
  onWindowBlur(): void {
    this.controls.clear();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (isTyping(event)) return;
    this.controls.pressKey(event.key);
    if (!isFireKey(event.key)) return;
    event.preventDefault();
    if (event.repeat || this.fireCooldown > 0) return;
    this.fireCenter();
    this.fireCooldown = this.engine.fireCooldown();
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    this.controls.releaseKey(event.key);
  }

  onDpad(event: GameboyDpadEvent): void {
    this.controls.setPad(event);
  }

  onAim(point: ScreenPoint): void {
    this.reticle.set(point);
    const state = this.engine.getState();
    this.isLocked.set(state.status === 'playing' && isOnTarget(this.pointerRay(), state));
  }

  onPointerFire(): void {
    if (this.engine.getState().status !== 'playing') return;
    this.controls.setTrigger('pointer', true);
    this.firePointer();
    this.fireCooldown = this.engine.fireCooldown();
  }

  onPointerRelease(): void {
    this.controls.setTrigger('pointer', false);
  }

  onHandPress(side: HandSide): void {
    this.controls.setTrigger(side, true);
    if (this.engine.getState().status === 'playing') this.fireHand(side);
    else if (this.restartLockS <= 0) this.startOrRestart();
    this.fireCooldown = this.engine.fireCooldown();
  }

  onHandRelease(side: HandSide): void {
    this.controls.setTrigger(side, false);
  }

  // Shots

  fireCenter(): void {
    const { status } = this.engine.getState();
    if (status !== 'playing') return;
    const ray = this.scene()?.centerRay();
    if (ray) this.shootFromGun(ray);
    else this.shoot('desktop', this.bodyRay({ x: 0, y: 0.04, z: -1 }));
  }

  private firePointer(): void {
    this.shootFromGun(this.pointerRay());
  }

  private fireHand(side: HandSide): void {
    const ray = this.scene()?.handRay(side);
    if (ray) this.shoot(side, ray);
  }

  private pointerRay(): AimRay {
    const { x, y } = this.reticle();
    const ray = this.scene()?.pointerRay({ x, y });
    return ray ?? this.bodyRay({ x: (x / 50 - 1) * 0.85, y: (1 - y / 50) * 0.55 + 0.05, z: -1 });
  }

  /** The 2D view has no camera: shots start at the head of the player. */
  private bodyRay(dir: AimRay['dir']): AimRay {
    const { playerX, playerZ } = this.engine.getState();
    return { origin: { x: playerX, y: HEAD_HEIGHT, z: playerZ }, dir };
  }

  /** Starts the shot a bit ahead and below the eyes, where the gun is. */
  private shootFromGun(ray: AimRay): void {
    const { x, y, z } = assistAim(ray, this.engine.getState());
    const { origin } = ray;
    this.launch('desktop', { x: origin.x + x * 0.55, y: origin.y - 0.08 + y * 0.55, z: origin.z + z * 0.55 }, { x, y, z });
  }

  private shoot(slot: BlasterSlot, ray: AimRay): void {
    this.launch(slot, ray.origin, assistAim(ray, this.engine.getState()));
  }

  private launch(slot: BlasterSlot, origin: AimRay['origin'], dir: AimRay['dir']): void {
    this.sound.unlockAudio();
    const events = this.engine.firePlayerShot(origin, dir);
    if (events.length > 0) this.guns.triggerFire(slot);
    this.react(events);
  }

  // Game loop

  private startFrames(): void {
    this.lastTime = performance.now();
    this.frames.start();
  }

  private onFrame(time: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (time - this.lastTime) / 1000));
    this.lastTime = time;
    this.movePlayer(dt);
    this.fireHeld(dt);
    this.guns.step(dt);
    this.engine.setHeadPosition(this.scene()?.headPosition() ?? null);
    this.react(this.engine.step(dt));

    const state = this.engine.getState();
    this.runSeconds += dt;
    this.restartLockS = Math.max(0, this.restartLockS - dt);
    this.announcer.step(dt);
    this.music.sync(state);
    this.draw(state, dt);
    this.updateSnapshot(state);
    if ((state.status === 'gameover' || state.status === 'victory') && !this.isRunSaved) {
      this.isRunSaved = true;
      this.restartLockS = RESTART_LOCK_S[state.status];
      void this.leaderboard.submit(state.score, state.wave);
    }
  }

  private movePlayer(dt: number): void {
    const { x, z } = this.controls.movement();
    const stick = this.scene()?.sticks() ?? { x: 0, y: 0 };
    const right = x + stick.x;
    const back = z + stick.y;
    if (right !== 0 || back !== 0) this.engine.movePlayer(right, back, dt);
  }

  /** Keeps firing while a trigger is held. */
  private fireHeld(dt: number): void {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.fireCooldown > 0 || this.engine.getState().status !== 'playing') return;
    const hands = (['left', 'right'] as const).filter((side) => this.controls.isHeld(side));
    if (this.controls.isHeld('pointer')) this.firePointer();
    else if (this.controls.isFireKeyHeld()) this.fireCenter();
    else if (hands.length > 0) hands.forEach((side) => this.fireHand(side));
    else return;
    this.fireCooldown = this.engine.fireCooldown();
  }

  private draw(state: AblastState, dt: number): void {
    const nowS = performance.now() / 1000;
    this.scoreScale.set(this.scorePop.scale(state.score, nowS));
    this.arcade()?.draw(state, this.reticle(), this.isLocked());
    this.scene()?.update({
      state,
      dt,
      nowS,
      guns: this.guns,
      lastHit: this.lastHit,
      visor: {
        onForS: this.runSeconds,
        canRestart: this.restartLockS <= 0,
        message: this.announcer.message,
        hint: this.announcer.hint,
      },
    });
  }

  /** Renders the templates again only when something they show has changed. */
  private updateSnapshot(state: AblastState): void {
    const key = renderKey(state);
    // Explosions are drawn from their age, so they need every frame.
    if (key === this.lastRenderKey && state.explosions.length === 0) return;
    this.lastRenderKey = key;
    this.snapshot.set(cloneState(state));
  }

  // Feedback

  onThreat({ side, urgency }: ThreatCue): void {
    this.sound.playThreatWarning(side, urgency);
    this.scene()?.pulse(side < 0 ? 'left' : 'right', 0.25 + 0.55 * urgency, 45 + 60 * urgency);
  }

  private react(events: AblastEvent[]): void {
    if (events.length === 0) return;
    this.announcer.react(events, this.engine.getState());
    for (const event of events) {
      this.sounds.play(event);
      const haptic = EVENT_HAPTICS[event.type];
      if (haptic) {
        this.scene()?.pulse('left', haptic.intensity, haptic.durationMs);
        this.scene()?.pulse('right', haptic.intensity, haptic.durationMs);
      }
      if (event.type === 'sector-change') this.jumpToSector(this.engine.getState().sector);
      if (event.from) this.lastHit = { from: event.from, atS: performance.now() / 1000 };
    }
  }

  private jumpToSector(sector: number): void {
    const arrive = (): void => this.scenery.set(sector);
    const scene = this.scene();
    if (scene) scene.jump(SECTORS[sector].accent, arrive);
    else arrive();
  }
}
