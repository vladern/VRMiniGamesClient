import { type AfterViewInit, ChangeDetectionStrategy, Component, HostListener, type OnDestroy, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatchSession } from '../../../../../../shared/application/match/match-session';
import { LeaderboardFinder } from '../../../../../../shared/application/scores/leaderboard-finder';
import { ScoreSubmitter } from '../../../../../../shared/application/scores/score-submitter';
import { SOUND_PLAYER } from '../../../../../../shared/di/sound-player.token';
import { isTyping } from '../../../../../../shared/utils/dom-events';
import { clearAframeFullscreen } from '../../../../../shared/aframe/clear-fullscreen';
import { XrFrameLoop } from '../../../../../shared/aframe/xr-frame-loop';
import { GameMenus } from '../../../../../shared/vr-menu/game-menus';
import type { GameboyDpadEvent } from '../../../../../shared/direction-pad/dpad-tracker.types';
import { GameboyShellComponent } from '../../../../../shared/gameboy-shell/gameboy-shell.component';
import { directionKey } from '../../../../../shared/steering/direction-keys';
import { GameLeaderboard } from '../../../../../shared/leaderboard/game-leaderboard';
import { InviteLink } from '../../../../../shared/online-room/invite-link';
import { OnlineRoomBarComponent } from '../../../../../shared/online-room/online-room-bar/online-room-bar.component';
import { RoomOverlayComponent } from '../../../../../shared/online-room/room-overlay/room-overlay.component';
import { RoomSocialPanelComponent } from '../../../../../shared/room-social-panel/room-social-panel.component';
import type { ArcherPose } from '../../domain/coop/coop.types';
import { BOWLS } from '../../domain/coop/stands.constants';
import { landing } from '../../domain/engine/landing';
import { add, scale } from '../../domain/engine/vec';
import type { VoltBowSound, VoltBowSoundPlace } from '../../domain/ports/volt-bow-sounds.port';
import { FALL_S, GATE_MAX } from '../../domain/volt-bow.constants';
import type { Shot, Vec3, VoltBowEvent, VoltBowState } from '../../domain/volt-bow.types';
import { YARD_Y } from '../../domain/yard.constants';
import { VOLT_BOW_BEST, VOLT_BOW_MUSIC, VOLT_BOW_SAMPLES, VOLT_BOW_SOUNDS, provideVoltBow } from '../composition-root';
import { boardText } from '../feedback/board-text';
import { BowFeel } from '../feedback/bow-feel';
import { hintFor } from '../feedback/hint-for';
import { RECORDED, STEP_OF } from '../feedback/samples.constants';
import { bowStrip, momentOf, runEnd } from '../feedback/run-end';
import { RunResults } from '../feedback/run-results';
import { soundFor } from '../feedback/sound-for';
import { VoltBowMusicDirector } from '../feedback/volt-bow-music-director';
import { WarCries } from '../feedback/war-cries';
import { BOW_CONTROLS, STRIP_PLACE } from '../input/bow-controls.constants';
import { BowHands } from '../input/bow-hands';
import type { BowHold, Side } from '../input/bow-hold.types';
import { FlatBow } from '../input/flat-bow';
import { FINGERS_M } from '../input/hand-axes.constants';
import { pathDots } from '../input/path-dots';
import { CoopRun } from '../online/coop-run';
import { VoltBowSceneComponent } from '../volt-bow-scene/volt-bow-scene.component';

const GAME_ID = 'volt-bow';
const TOP_SCORES = 8;
/** Time that the host needs to save the run of both. */
const SAVED_AFTER_MS = 2500;
/** Only the start of the path is drawn: enough to learn the drop, not to aim for you. */
const DOTS = { everyM: 0.9, max: 13 };

/** Volt Bow page: joins the engine with the bow in the hands, the scene, the sounds and the vibration. */
@Component({
  selector: 'vrmg-volt-bow-page',
  imports: [
    GameboyShellComponent,
    OnlineRoomBarComponent,
    RoomOverlayComponent,
    RoomSocialPanelComponent,
    RouterLink,
    VoltBowSceneComponent,
  ],
  templateUrl: './volt-bow-page.component.html',
  styleUrl: './volt-bow-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideVoltBow()],
})
export class VoltBowPageComponent implements AfterViewInit, OnDestroy {
  readonly sound = inject(SOUND_PLAYER);
  private readonly voices = inject(VOLT_BOW_SOUNDS);
  private readonly samples = inject(VOLT_BOW_SAMPLES);
  private readonly music = inject(VOLT_BOW_MUSIC);
  private readonly route = inject(ActivatedRoute);
  readonly mp = inject(MatchSession);
  readonly leaderboard = new GameLeaderboard(GAME_ID, TOP_SCORES, inject(LeaderboardFinder), inject(ScoreSubmitter));
  readonly invite = new InviteLink('/play/volt-bow', () => this.mp.roomId());
  private readonly results = new RunResults(inject(VOLT_BOW_BEST), this.leaderboard);
  private readonly director = new VoltBowMusicDirector(this.sound, this.music);
  private readonly cries = new WarCries();
  private readonly scene = viewChild(VoltBowSceneComponent);
  private readonly run = new CoopRun(this.mp);
  private readonly feel = new BowFeel();
  private readonly menus = inject(GameMenus);
  private readonly frames = new XrFrameLoop(
    () => this.scene()?.scene,
    (time) => this.onFrame(time),
    this.menus.gate({
      gameId: GAME_ID,
      controls: BOW_CONTROLS,
      strip: { place: STRIP_PLACE, data: () => bowStrip(this.run.getState(), this.run.seat) },
      moment: () => momentOf(this.run.getState()),
      isPaused: () => this.isPaused(),
      setPaused: (isPaused) => this.setPaused(isPaused),
      play: () => this.playFromMenu(),
      end: () => runEnd(this.run.getState(), this.run.seat, this.results.best(this.run.partner ? 'duo' : 'solo')),
      option: { label: () => `Bow in the ${this.hands.bowHand} hand`, next: () => this.hands.swap(this.hands.freeHand) },
      canSave: () => !this.isRunShared && this.mp.status() === 'idle' && this.run.getState().score > 0,
      save: () => this.shareRun(),
      room: { leave: () => this.leaveRoom(), again: () => (this.run.seat === 0 ? 'Play again' : 'Wait for the host'), onAgain: () => this.playFromMenu() },
    })
  );
  private hold: BowHold | null = null;
  private lastTime = 0;
  private hasShot = false;
  private isRunShared = false;
  private hasLit = false;
  private readonly isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  /** Browsers keep the sound off until the player presses something. */
  private hasPressed = false;

  protected readonly hands = new BowHands();
  protected readonly flat = new FlatBow();
  readonly isPaused = signal(false);
  readonly isRunning = signal(false);
  /** Help on a flat screen; the headset has its own, over the yard. */
  readonly hint = signal('');
  /** The small screen of the console, on phones. */
  readonly lcd = signal({ wave: 0, score: 0, gate: 100, bonus: 'x1' });
  /** Why the room was left, when it was not the player's idea. */
  readonly notice = signal('');

  constructor() {
    this.sound.setSceneActive(false);
    clearAframeFullscreen();
  }

  async ngAfterViewInit(): Promise<void> {
    this.startFrames();
    void this.leaderboard.load();
    const params = this.route.snapshot.queryParamMap;
    const room = params.get('room');
    if (!room) return;
    if (params.get('role') === 'guest') await this.joinRoom(room);
    else if (params.get('role') === 'host') await this.mp.attachRoom(room, GAME_ID, 'host');
  }

  ngOnDestroy(): void {
    this.frames.stop();
    this.music.dispose();
    this.samples.dispose();
    this.invite.clear();
    this.mp.leave();
    clearAframeFullscreen();
  }

  async hostRoom(): Promise<void> {
    this.notice.set('');
    await this.mp.hostMatch(GAME_ID);
  }

  async joinRoom(code: string): Promise<void> {
    this.notice.set('');
    await this.mp.joinMatch(code, GAME_ID);
  }

  leaveRoom(): void {
    this.invite.clear();
    this.isPaused.set(false);
    this.mp.leave();
  }

  onVrChange(): void {
    this.flat.cancel();
    if (!this.scene()?.isImmersed()) {
      clearAframeFullscreen();
      this.setPaused(true);
    }
    this.startFrames();
  }

  onPress(side: Side): void {
    this.sound.unlockAudio();
    this.samples.wake();
    this.hasPressed = true;
    if (this.scene()?.inVr()) return this.hands.press(side);
    if (this.isPaused()) return this.setPaused(false);
    this.flat.press();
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

  /** The A button of the console, or Space. */
  onButtonDraw(isHeld: boolean): void {
    if (isHeld) this.onPress('right');
    else this.onRelease('right');
  }

  onDpad({ direction, active }: GameboyDpadEvent): void {
    this.scene()?.steering.hold(`pad-${direction}`, direction, active);
  }

  /** Flat screen: the arrow goes to the bowl by itself. */
  lightFlat(): void {
    if (this.isPaused() || this.flat.isLit || !this.run.takeCharge()) return;
    this.flat.light();
    this.hasLit = true;
    this.react([{ type: 'charged', at: BOWLS[this.run.seat], archer: this.run.seat }]);
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (!document.hidden) return;
    this.setPaused(true);
    this.director.hush();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (isTyping(event)) return;
    const key = event.key.toLowerCase();
    const direction = directionKey(key);
    if (direction || key === ' ') event.preventDefault();
    if (event.repeat) return;
    if (direction) this.scene()?.steering.hold(key, direction, true);
    if (key === ' ') this.onButtonDraw(true);
    if (key === 'p' || key === 'escape') this.onPause();
    if (key === 'c') this.lightFlat();
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    const direction = directionKey(key);
    if (direction) this.scene()?.steering.hold(key, direction, false);
    if (key === ' ' && !isTyping(event)) this.onButtonDraw(false);
  }

  /** The page gets no "up" events once it loses the focus. */
  @HostListener('window:blur')
  onBlur(): void {
    this.scene()?.steering.release();
    this.flat.cancel();
  }

  private shoot(shot: Shot): void {
    const events = this.run.loose(shot);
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
  }

  private isFighting(): boolean {
    const { status } = this.run.getState();
    return status === 'wave' || status === 'break';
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
    this.hold = scene.inVr() ? this.hands.update(scene.hands(), scene.eye(this.hands.freeHand), isPaused ? 0 : dt) : this.flatHold(isPaused ? 0 : dt);
    if (!isPaused) this.feelBow(dt);
    this.react(this.run.step({ dt, nowS: time / 1000, pose: this.pose(scene), isPaused }));
    if (this.run.isOver || (this.run.seat === 1 && this.mp.status() === 'waiting')) this.loseHost();
    if (this.results.step(dt)) this.play('won');
    const state = this.run.getState();
    const { seat, partner } = this.run;
    const stopped = this.whyStopped();
    const help = stopped ? [] : hintFor(state, this.hold, { isInVr: scene.inVr(), hasShot: this.hasShot, lightKey: this.lightKey(scene.inVr()) });
    this.publish(scene.inVr() ? '' : help.join('. '), state);
    scene.draw({
      state,
      hold: this.hold,
      seat,
      partner,
      board: boardText(state, { stopped, seat, best: this.results.best(partner ? 'duo' : 'solo'), place: this.results.place }),
      cheer: this.results.cheer,
      hint: scene.inVr() ? help : [],
      dots: !scene.inVr() && this.hold?.isDrawing ? pathDots(this.hold, YARD_Y, DOTS.everyM, DOTS.max) : [],
      aim: scene.inVr() && this.hold?.isDrawing ? landing(this.hold, state) : null,
      nowS: time / 1000,
      dt: stopped ? 0 : dt,
    });
    for (const { type, at } of scene.bangs()) this.play(type, { pan: at.x / 14, volume: type === 'rocket' ? 0.4 : 0.7 });
    if (this.hasPressed && !document.hidden) this.director.sync(state, stopped !== null);
    if (!stopped) this.hearRaiders(dt);
  }

  /** Their steps and their cries, each from its place around the player. */
  private hearRaiders(dt: number): void {
    const scene = this.scene();
    if (!scene || !this.hasPressed || !this.sound.sfxEnabled()) return;
    this.samples.listen(scene.ears());
    for (const { kind, at } of scene.footsteps()) this.samples.play(STEP_OF[kind], at);
    const cry = this.cries.next(this.run.getState().raiders, dt);
    if (!cry) return;
    this.samples.play(cry.sample, cry.at);
    scene.shout(cry.raider);
  }

  private flatHold(dt: number): BowHold | null {
    const { fallenS } = this.run.getState();
    const show = this.results.cheer.length > 0 ? 'sky' : fallenS > 0 && fallenS < FALL_S ? 'gate' : null;
    const aim = this.scene()?.flatAim(this.hold?.pull ?? 0, dt, show);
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
    if (!this.scene()?.inVr() || !this.hands.isInBowl(BOWLS[this.run.seat]) || !this.run.takeCharge()) return;
    this.hands.light();
    this.scene()?.pulse(this.hands.freeHand, 0.9, 160);
    this.react([{ type: 'charged', at: BOWLS[this.run.seat], archer: this.run.seat }]);
  }

  private play(sound: VoltBowSound, place?: VoltBowSoundPlace, at?: Vec3): void {
    if (!this.sound.sfxEnabled()) return;
    const sample = RECORDED[sound];
    if (!sample || !this.samples.play(sample, at)) this.voices.play(sound, place);
  }

  /** The host, or the only player, keeps the points of the run that has just ended. True for a new record. */
  private finish(): boolean {
    const { score, wave } = this.run.getState();
    const friend = this.run.crewMate();
    // With the headset on, the player saves it from the menu. In a room it is of both, so it is saved at once.
    this.isRunShared = false;
    if (this.mp.status() !== 'idle' || !this.scene()?.inVr()) void this.shareRun();
    const isRecord = this.results.keep({ score, wave }, friend ? 'duo' : 'solo');
    if (isRecord) this.run.tell({ type: 'record' });
    return isRecord;
  }

  private shareRun(): Promise<number | null | false> {
    const { score, wave } = this.run.getState();
    this.isRunShared = true;
    return this.results.share({ score, wave }, this.run.crewMate());
  }

  /** The first time the gong starts the run, because it teaches the bow. */
  private playFromMenu(): void {
    this.isPaused.set(false);
    if (this.run.getState().status !== 'ready') this.react(this.run.begin());
  }

  /** The guest hears from the host if it was a record. */
  private finishAsGuest(isRecord: boolean): boolean {
    const { score, wave } = this.run.getState();
    this.results.keep({ score, wave }, 'duo');
    setTimeout(() => void this.leaderboard.load(), SAVED_AFTER_MS);
    return isRecord;
  }

  private whyStopped(): readonly string[] | null {
    if (this.isPaused()) return ['PAUSED', this.scene()?.inVr() ? 'X OR Y: MENU' : 'PRESS TO GO ON'];
    if (this.run.isWaiting) return ['WAITING FOR', this.mp.opponentName().toUpperCase()];
    return this.run.isPartnerPaused ? ['PAUSED BY', this.mp.opponentName().toUpperCase()] : null;
  }

  private lightKey(isInVr: boolean): string | null {
    if (isInVr || this.hasLit) return null;
    return this.isTouch ? 'B OR A SECOND FINGER' : 'RIGHT CLICK OR C';
  }

  private loseHost(): void {
    this.notice.set(`${this.mp.opponentName()} has left. You can go on alone.`);
    this.leaveRoom();
  }

  /** What the friend sees of this player. */
  private pose(scene: VoltBowSceneComponent): ArcherPose {
    const { at: eye, ahead } = scene.ears();
    const { hold } = this;
    if (!hold) return { eye, ahead, bow: null };
    const free = scene.inVr() ? scene.hands()[this.hands.freeHand] : null;
    const hand = hold.arrow?.nock ?? (free ? add(free.pos, scale(free.forward, FINGERS_M)) : hold.rest);
    const { rest, forward, up, pull, isCharged, isMirrored, arrow } = hold;
    return { eye, ahead, bow: { rest, forward, up, pull, isCharged, isMirrored, hand, arrow: arrow?.dir ?? null } };
  }

  /** Updates the page only on changes, so Angular does no work on most frames. */
  private publish(hint: string, { wave, score, gate, archers }: VoltBowState): void {
    this.hint.set(hint);
    const { volleys, multiplier } = archers[this.run.seat] ?? archers[0];
    const lcd = { wave, score, gate: Math.ceil((gate / GATE_MAX) * 100), bonus: volleys > 0 ? `TRIPLE ${volleys}` : `x${multiplier}` };
    if (JSON.stringify(lcd) !== JSON.stringify(this.lcd())) this.lcd.set(lcd);
    this.isRunning.set(this.isFighting());
  }

  private react(events: readonly VoltBowEvent[]): void {
    if (events.length === 0) return;
    this.scene()?.react(events);
    const { seat } = this.run;
    const isRecord = events.some(({ type }) => type === 'record');
    for (const event of events) {
      if (event.type === 'gong') this.results.start();
      // The guest gets both at once; for the host the record comes out of the end.
      const isBest = event.type === 'gameover' && (seat === 0 ? this.finish() : this.finishAsGuest(isRecord));
      if (isBest || event.type === 'record') this.results.celebrate(this.run.getState());
      if (event.type === 'gameover') this.play('fall', { pan: 0.8 });
      const voice = soundFor(event, seat);
      if (voice) this.play(...voice, event.at);
      const [strength, forMs] = event.type === 'gameover' ? [1, 700] : event.type === 'gate-hit' ? [0.35, 60] : [0, 0];
      if (strength > 0) for (const side of ['left', 'right'] as const) this.scene()?.pulse(side, strength, forMs);
    }
  }
}
