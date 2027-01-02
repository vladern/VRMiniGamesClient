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
import { ViewTurn } from '../../../../../shared/aframe/view-turn';
import { XrFrameLoop } from '../../../../../shared/aframe/xr-frame-loop';
import { GameMenus } from '../../../../../shared/vr-menu/game-menus';
import { DirectionPadComponent } from '../../../../../shared/direction-pad/direction-pad.component';
import type { GameboyDpadEvent } from '../../../../../shared/direction-pad/dpad-tracker.types';
import { GameboyShellComponent } from '../../../../../shared/gameboy-shell/gameboy-shell.component';
import { GameLeaderboard } from '../../../../../shared/leaderboard/game-leaderboard';
import { StageOverlayComponent } from '../../../../../shared/stage-overlay/stage-overlay.component';
import { AblastEngine } from '../../domain/ablast.engine';
import type { AblastEvent, AblastState } from '../../domain/ablast.types';
import { AblastArcadeComponent } from '../ablast-arcade/ablast-arcade.component';
import { AblastHudComponent } from '../ablast-hud/ablast-hud.component';
import { ScorePop } from '../ablast-hud/score-pop';
import { AblastSceneComponent } from '../ablast-scene/ablast-scene.component';
import type { AblastFrame, HandGrip, HandSide } from '../ablast-scene/ablast-scene.types';
import { cloneState, renderKey } from '../ablast-snapshot';
import { ABLAST_MUSIC, provideAblast } from '../composition-root';
import { AblastAnnouncer } from '../feedback/ablast-announcer';
import { EVENT_HAPTICS } from '../feedback/ablast-haptics';
import { AblastMusicDirector } from '../feedback/ablast-music-director';
import { AblastSounds } from '../feedback/ablast-sounds';
import { ABLAST_CONTROLS } from '../input/ablast-controls.constants';
import { AblastControls } from '../input/ablast-controls';
import type { DeflectorHand } from '../input/ablast-controls.types';
import { assistAim, isOnTarget } from '../input/aim-assist';
import type { AimRay, ScreenPoint } from '../input/aim.types';
import { fromView, rayThrough } from '../input/flat-view';
import type { FlatView } from '../input/flat-view.types';
import { HeldDeflector } from '../input/held-deflector';
import { nextTarget } from '../input/next-target';
import { RunOverlayComponent } from '../run-overlay/run-overlay.component';
import { SECTORS } from '../scene/ablast-sectors.constants';
import type { ThreatCue } from '../scene/ablast-threat.types';
import { courtView } from '../scene/court-view';
import { AblastWeaponAnimator } from '../scene/ablast-weapon-anim.helper';
import type { BlasterSlot } from '../scene/ablast-weapon-anim.types';
import { TelemetryPanelComponent } from '../telemetry-panel/telemetry-panel.component';
import { momentOf, runEnd } from '../run-end';
import { testWave } from '../test-wave';
import { isFireKey } from '../input/is-fire-key';

const GAME_ID = 'a-blast';
const TOP_SCORES = 8;
/** Enemies come from up to 69° to each side, and wander a bit further. */
const ARENA_REACH = (82 * Math.PI) / 180;

/** Volt Akimbo page: joins the engine with input, sound and the two views. */
@Component({
  selector: 'vrmg-ablast-page',
  imports: [
    RouterLink,
    AblastArcadeComponent,
    AblastHudComponent,
    AblastSceneComponent,
    DirectionPadComponent,
    GameboyShellComponent,
    RunOverlayComponent,
    StageOverlayComponent,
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
  private readonly turn = new ViewTurn(ARENA_REACH);
  private readonly guns = new AblastWeaponAnimator();
  private readonly sounds = new AblastSounds(this.sound);
  private readonly announcer = new AblastAnnouncer();
  private readonly music = new AblastMusicDirector(this.sound, inject(ABLAST_MUSIC));
  private readonly isCalm = prefersReducedMotion();
  private readonly scorePop = new ScorePop(this.isCalm);
  private readonly menus = inject(GameMenus);
  private readonly frames = new XrFrameLoop(
    () => this.scene()?.scene,
    (time) => this.onFrame(time),
    this.menus.gate({
      gameId: GAME_ID,
      controls: ABLAST_CONTROLS,
      gripUse: 'In this game: deflect shots',
      moment: () => momentOf(this.engine.getState().status),
      isPaused: () => this.isPaused(),
      setPaused: (isPaused) => this.setPaused(isPaused),
      play: () => this.startOrRestart(),
      end: () => runEnd(this.engine.getState()),
      canSave: () => !this.isRunSaved && this.engine.getState().score > 0,
      save: () => this.saveRun(),
    })
  );
  private lastTime = 0;
  private fireCooldown = 0;
  private runSeconds = 0;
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
  protected readonly deflector = new HeldDeflector();
  readonly scoreScale = signal(1);
  readonly isPaused = signal(false);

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
    if (!this.scene()?.isImmersed()) {
      clearAframeFullscreen();
      this.setPaused(true);
    } else if (this.scene()?.inVr()) {
      this.setPaused(false);
    }
    this.startFrames();
  }

  toggleViewMode(): void {
    this.viewMode.update((mode) => (mode === '3d' ? '2d' : '3d'));
  }

  toggleMusic(): void {
    this.sound.toggleMusic();
    this.music.sync(this.engine.getState(), this.isPaused());
  }

  startOrRestart(): void {
    this.sound.unlockAudio();
    this.isPaused.set(false);
    const wave = testWave();
    // A run that skips waves never reaches the ranking.
    this.isRunSaved = wave > 1;
    this.fireCooldown = 0;
    this.runSeconds = 0;
    this.guns.reset();
    this.engine.startGame(wave);
    this.snapshot.set(cloneState(this.engine.getState()));
    this.scene()?.cancelJump();
    this.scenery.set(this.engine.getState().sector);
    this.announcer.startRun();
    this.music.sync(this.engine.getState());
  }

  /** The START button of the console. */
  onStart(): void {
    if (this.engine.getState().status === 'playing') this.togglePause();
    else this.startOrRestart();
  }

  togglePause(): void {
    this.setPaused(!this.isPaused());
  }

  private setPaused(isPaused: boolean): void {
    if (this.engine.getState().status !== 'playing') return;
    this.isPaused.set(isPaused);
    this.controls.clear();
    this.music.sync(this.engine.getState(), isPaused);
  }

  // Input

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (document.hidden && !this.scene()?.inVr()) this.setPaused(true);
  }

  @HostListener('window:blur')
  onWindowBlur(): void {
    this.controls.clear();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (isTyping(event)) return;
    const key = event.key.toLowerCase();
    if ((key === 'p' || key === 'escape') && !event.repeat) return this.togglePause();
    this.controls.pressKey(event.key);
    if (!isFireKey(event.key) || this.isPaused()) return;
    event.preventDefault();
    if (event.repeat || this.fireCooldown > 0) return;
    this.firePointer();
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
  }

  /** The B button of the console: the thumbs reach every enemy without covering the screen. */
  aimAtNext(): void {
    const state = this.engine.getState();
    const point = state.status === 'playing' && nextTarget(this.reticle(), state, this.view(), this.turn);
    if (point) this.reticle.set(point);
  }

  onPointerFire(): void {
    this.holdFire('pointer');
  }

  onButtonFire(held: boolean): void {
    if (held) this.holdFire('button');
    else this.controls.setTrigger('button', false);
  }

  private holdFire(trigger: 'pointer' | 'button'): void {
    if (this.engine.getState().status !== 'playing' || this.isPaused()) return;
    this.controls.setTrigger(trigger, true);
    if (this.fireCooldown <= 0) this.firePointer();
  }

  onPointerRelease(): void {
    this.controls.setTrigger('pointer', false);
  }

  onHandPress(side: HandSide): void {
    this.controls.setTrigger(side, true);
    if (this.engine.getState().status === 'playing') this.fireHand(side);
    this.fireCooldown = this.engine.fireCooldown();
  }

  onHandRelease(side: HandSide): void {
    this.controls.setTrigger(side, false);
  }

  onGrip({ side, held }: HandGrip): void {
    this.controls.setGrip(side, held);
  }

  onDeflectButton(held: boolean): void {
    this.controls.setDeflectButton(held);
  }

  /** The hand with the deflector up can't fire. */
  private isDeflecting(hand: DeflectorHand): boolean {
    return this.engine.getState().deflectorUp && this.deflector.hand() === hand;
  }

  // Shots

  /** On a flat screen every shot goes to the crosshair, whatever fires it. */
  private firePointer(): void {
    if (this.engine.getState().status !== 'playing' || this.isDeflecting('desktop')) return;
    this.shootFromGun(this.pointerRay());
    this.fireCooldown = this.engine.fireCooldown();
  }

  private fireHand(side: HandSide): void {
    if (this.isDeflecting(side)) return;
    const ray = this.scene()?.handRay(side);
    if (ray) this.shoot(side, ray);
  }

  private pointerRay(): AimRay {
    return rayThrough(this.reticle(), this.view(), this.turn.right);
  }

  private view(): FlatView {
    const state = this.engine.getState();
    return this.scene()?.flatView(state) ?? courtView(state);
  }

  /** Starts the shot a bit ahead and below the eyes, where the gun is. */
  private shootFromGun(ray: AimRay): void {
    const { x, y, z } = assistAim(ray, this.engine.getState());
    const { origin } = ray;
    this.launch('desktop', { x: origin.x + x * 0.55, y: origin.y - 0.08 + y * 0.55, z: origin.z + z * 0.55 }, { x, y, z });
  }

  private shoot(slot: BlasterSlot, ray: AimRay): void {
    this.launch(slot, ray.origin, assistAim(ray, this.engine.getState()), ray.dir);
  }

  private launch(slot: BlasterSlot, origin: AimRay['origin'], dir: AimRay['dir'], sight = dir): void {
    this.sound.unlockAudio();
    const events = this.engine.firePlayerShot(origin, dir, slot, sight);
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
    const state = this.engine.getState();
    if (this.isPaused()) return this.draw(state, 0);
    this.turnView(dt);
    this.movePlayer(dt);
    this.fireHeld(dt);
    this.moveGuns(state, dt);
    this.engine.setHeadPosition(this.scene()?.headPosition() ?? null);
    this.engine.setHands(this.scene()?.hands() ?? null);
    this.engine.setDeflector(this.deflector.hold(this.controls.deflectorHand(), (hand) => this.rayOf(hand)));
    this.react(this.engine.step(dt));

    this.runSeconds += dt;
    this.announcer.step(dt);
    this.music.sync(state);
    this.draw(state, dt);
    this.updateSnapshot(state);
    // With the headset on, the player saves it from the menu.
    if (momentOf(state.status) === 'over' && !this.isRunSaved && !this.scene()?.inVr()) void this.saveRun();
  }

  private rayOf(hand: DeflectorHand): AimRay | null {
    return hand === 'desktop' ? this.pointerRay() : (this.scene()?.deflectorRay(hand) ?? null);
  }

  private saveRun(): Promise<number | null | false> {
    const { score, wave } = this.engine.getState();
    this.isRunSaved = true;
    return this.leaderboard.save(score, wave);
  }

  private turnView(dt: number): void {
    if (this.scene()?.inVr()) return this.turn.reset();
    const state = this.engine.getState();
    const isPlaying = state.status === 'playing';
    this.turn.follow(isPlaying ? this.reticle().x / 50 - 1 : 0, this.view().halfWidth, dt);
    this.isLocked.set(isPlaying && isOnTarget(this.pointerRay(), state));
  }

  private movePlayer(dt: number): void {
    const { x, z } = this.controls.movement();
    const stick = this.scene()?.sticks() ?? { x: 0, y: 0 };
    const right = x + stick.x;
    const back = z + stick.y;
    if (right === 0 && back === 0) return;
    const move = fromView(right, back, this.turn.right);
    this.engine.movePlayer(move.x, move.z, dt);
  }

  /** Keeps firing while a trigger is held. */
  private fireHeld(dt: number): void {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.fireCooldown > 0 || this.engine.getState().status !== 'playing') return;
    const hands = (['left', 'right'] as const).filter((side) => this.controls.isHeld(side));
    if (this.isPointerDown()) this.firePointer();
    else if (hands.length > 0) hands.forEach((side) => this.fireHand(side));
    else return;
    this.fireCooldown = this.engine.fireCooldown();
  }

  /** The guns and the fingers follow the triggers and the weapon of the player. */
  private moveGuns({ weapon }: AblastState, dt: number): void {
    this.guns.equip(weapon, this.isCalm);
    this.guns.hold('desktop', Number(this.isPointerDown()));
    for (const side of ['left', 'right'] as const) {
      this.guns.hold(side, Math.max(Number(this.controls.isHeld(side)), this.scene()?.handTrigger(side) ?? 0));
    }
    for (const slot of ['desktop', 'left', 'right'] as const) this.guns.deflect(slot, this.isDeflecting(slot));
    this.guns.step(dt);
  }

  private isPointerDown(): boolean {
    return this.controls.isHeld('pointer') || this.controls.isHeld('button') || this.controls.isFireKeyHeld();
  }

  private draw(state: AblastState, dt: number): void {
    const nowS = performance.now() / 1000;
    this.scoreScale.set(this.scorePop.scale(state.score, nowS));
    this.arcade()?.draw(state, this.reticle(), this.isLocked(), this.turn.right);
    this.scene()?.update({
      state,
      dt,
      nowS,
      turn: this.turn.right,
      guns: this.guns,
      deflector: this.deflector.onFlatScreen(),
      lastHit: this.lastHit,
      visor: {
        onForS: this.runSeconds,
        message: this.announcer.message,
        hint: this.announcer.hint,
      },
    });
  }

  /** Renders the templates again only when something they show has changed. */
  private updateSnapshot(state: AblastState): void {
    const key = renderKey(state);
    if (key === this.lastRenderKey) return;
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
      if (event.type === 'gun-webbed' && event.gun !== 'desktop') this.scene()?.pulse(event.gun!, 1, 350);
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
