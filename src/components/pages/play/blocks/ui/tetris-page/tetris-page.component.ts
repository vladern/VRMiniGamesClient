import {
  type AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  HostListener,
  type OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatchSession } from '../../../../../../shared/application/match/match-session';
import { LeaderboardFinder } from '../../../../../../shared/application/scores/leaderboard-finder';
import { ScoreSubmitter } from '../../../../../../shared/application/scores/score-submitter';
import { SOUND_PLAYER } from '../../../../../../shared/di/sound-player.token';
import { isTyping, notifyResize, releaseFocus } from '../../../../../../shared/utils/dom-events';
import { ensureResponsiveViewportMeta } from '../../../../../../shared/utils/viewport-meta';
import { XrFrameLoop } from '../../../../../shared/aframe/xr-frame-loop';
import { GameMenus } from '../../../../../shared/vr-menu/game-menus';
import type { GameboyDirection } from '../../../../../shared/direction-pad/dpad-tracker.types';
import { RepeatPressDirective } from '../../../../../shared/direction-pad/repeat-press.directive';
import { GameboyShellComponent } from '../../../../../shared/gameboy-shell/gameboy-shell.component';
import { GameLeaderboard } from '../../../../../shared/leaderboard/game-leaderboard';
import { SubmitScoreButtonComponent } from '../../../../../shared/leaderboard/submit-score-button/submit-score-button.component';
import { InviteLink } from '../../../../../shared/online-room/invite-link';
import { OnlineRoomBarComponent } from '../../../../../shared/online-room/online-room-bar/online-room-bar.component';
import { RematchButtonComponent } from '../../../../../shared/online-room/rematch-button/rematch-button.component';
import { RoomOverlayComponent } from '../../../../../shared/online-room/room-overlay/room-overlay.component';
import { RoomSocialPanelComponent } from '../../../../../shared/room-social-panel/room-social-panel.component';
import { StageOverlayComponent } from '../../../../../shared/stage-overlay/stage-overlay.component';
import { BOARD_COLS } from '../../domain/tetris.constants';
import { bpmOf } from '../../domain/fall-pattern';
import { TetrisEngine } from '../../domain/tetris.engine';
import { crystalsFor } from '../../domain/tetris-board';
import { BlocksRhythm } from '../blocks-rhythm';
import { BLOCKS_MUSIC, provideBlocksMusic } from '../composition-root';
import { BLOCKS_CONTROLS, STRIP_PLACE } from '../input/blocks-controls.constants';
import { BeamCoach } from '../input/beam-coach';
import { BeamGrab } from '../input/beam-grab';
import { isCapturedKey, tetrisActionFor } from '../input/tetris-keymap';
import { TetrisXrControls } from '../input/tetris-xr-controls';
import { TetrisOpponent } from '../online/tetris-opponent';
import { hardDropBeam, pieceMiddle } from '../scene/tetris-beams';
import { TetrisSceneView } from '../scene/tetris-scene.view';
import { TetrisSceneComponent } from '../tetris-scene/tetris-scene.component';
import { blocksStrip } from '../blocks-strip';
import { TetrisStats } from '../tetris-stats';

const GAME_ID = 'neon-tetris';
/** The rival gets the board at least this often, even when nothing moves. */
const HEARTBEAT_MS = 650;

/** Cyber Blocks page: joins the engine with input, sound, the 3D scene and the online match. */
@Component({
  selector: 'vrmg-tetris-page',
  imports: [
    RouterLink,
    GameboyShellComponent,
    OnlineRoomBarComponent,
    RematchButtonComponent,
    RepeatPressDirective,
    RoomOverlayComponent,
    RoomSocialPanelComponent,
    StageOverlayComponent,
    SubmitScoreButtonComponent,
    TetrisSceneComponent,
  ],
  providers: [provideBlocksMusic()],
  templateUrl: './tetris-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './tetris-page.component.scss',
})
export class TetrisPageComponent implements AfterViewInit, OnDestroy {
  private readonly shell = viewChild.required<ElementRef<HTMLElement>>('shell');
  private readonly vrScene = viewChild(TetrisSceneComponent);

  private readonly route = inject(ActivatedRoute);
  private readonly sound = inject(SOUND_PLAYER);
  private readonly music = inject(BLOCKS_MUSIC);
  readonly mp = inject(MatchSession);

  private readonly engine = new TetrisEngine();
  private readonly xrControls = new TetrisXrControls({
    moveLeft: () => this.moveLeft(),
    moveRight: () => this.moveRight(),
    softDrop: () => this.softDrop(),
    hardDrop: () => this.hardDrop(),
    rotate: () => this.rotate(),
    rotateBack: () => this.rotateBack(),
  });
  private readonly menus = inject(GameMenus);
  private readonly frames = new XrFrameLoop(
    () => this.vrScene()?.scene,
    (now) => this.onFrame(now),
    this.menus.gate({
      gameId: GAME_ID,
      controls: BLOCKS_CONTROLS,
      strip: { place: STRIP_PLACE, data: () => blocksStrip(this.engine.getState()) },
      moment: () => (this.stats.gameOver() || this.vsResult() ? 'over' : 'playing'),
      isUntouched: () => this.stats.score() === 0,
      isPaused: () => this.stats.paused(),
      setPaused: (isPaused) => !this.stats.gameOver() && !this.vsResult() && this.stats.paused() !== isPaused && this.togglePause(),
      play: () => this.restart(),
      end: () => ({
        title: this.resultHeading(),
        note: this.resultNote() || `Level ${this.stats.level()} · ${this.stats.lines()} lines`,
        score: String(this.stats.score()),
      }),
      canSave: () => this.stats.score() > 0 && !this.leaderboard.submitted(),
      save: () => this.leaderboard.save(this.stats.score(), this.stats.level()),
      room: { leave: () => this.leaveRoom(), again: () => this.menus.rematchLabel(), onAgain: () => this.menus.askRematch() },
    })
  );
  private readonly rhythm = new BlocksRhythm(this.sound, this.music);
  private readonly grab = new BeamGrab();
  private readonly coach = new BeamCoach();
  private wasGameOver = false;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private prevMpStatus = 'idle';
  private lastRematchRound = 0;
  private roundWinRecorded = false;

  readonly stats = new TetrisStats();
  readonly bpm = computed(() => bpmOf(this.stats.level()));
  readonly sceneView = new TetrisSceneView();
  readonly opponent = new TetrisOpponent();
  readonly vsResult = signal<'win' | 'lose' | null>(null);
  readonly leaderboard = new GameLeaderboard(GAME_ID, 5, inject(LeaderboardFinder), inject(ScoreSubmitter));
  readonly invite = new InviteLink('/play/blocks', () => this.mp.roomId());

  constructor() {
    effect(() => {
      const status = this.mp.status();
      if (status === 'connected' && this.prevMpStatus !== 'connected') this.resetForVsMatch();
      this.prevMpStatus = status;
    });

    effect(() => {
      const round = this.mp.rematchRound();
      if (round <= this.lastRematchRound) return;
      this.lastRematchRound = round;
      this.resetForVsMatch();
    });

    effect(() => {
      const packet = this.mp.opponentState();
      if (packet) untracked(() => this.onOpponentPacket(packet));
    });
  }

  async ngAfterViewInit(): Promise<void> {
    // The game has its own music, in time with the falls.
    this.sound.setSceneActive(false);
    await this.joinRoomFromUrl();

    this.heartbeat = setInterval(() => {
      if (this.mp.status() === 'connected') this.sendState();
    }, HEARTBEAT_MS);
    this.syncSignals();
    this.frames.start();
    setTimeout(() => {
      ensureResponsiveViewportMeta();
      notifyResize();
    }, 60);

    await this.leaderboard.load();
  }

  ngOnDestroy(): void {
    this.music.dispose();
    ensureResponsiveViewportMeta();
    this.frames.stop();
    this.mp.leave();
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.sceneView.clearEffects();
    this.opponent.dispose();
    this.invite.clear();
  }

  onVrChange(): void {
    this.xrControls.reset();
    this.grab.letGo();
    this.frames.start();
  }

  toggleMusic(): void {
    this.sound.toggleMusic();
  }

  // Input

  @HostListener('window:pointerdown')
  @HostListener('window:pointerup')
  wakeMusic(): void {
    this.music.wake();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    this.wakeMusic();
    if (isTyping(event)) return;
    if (isCapturedKey(event.key) && event.cancelable) event.preventDefault();
    const action = tetrisActionFor(event);
    if (action) this[action]();
  }

  onGameboyDpadTap(dir: GameboyDirection): void {
    if (dir === 'left') this.moveLeft();
    else if (dir === 'right') this.moveRight();
    else if (dir === 'down') this.softDrop();
    else this.rotateBack();
  }

  moveLeft(): void {
    if (this.engine.move(-1, 0)) this.sound.playMove(this.activePan());
    this.afterEngineStep();
  }

  moveRight(): void {
    if (this.engine.move(1, 0)) this.sound.playMove(this.activePan());
    this.afterEngineStep();
  }

  rotate(event?: Event): void {
    releaseFocus(event);
    this.turn(1);
  }

  rotateBack(): void {
    this.turn(-1);
  }

  softDrop(): void {
    if (!this.engine.hasPiece) return;
    if (this.engine.softDrop()) this.sound.playSoftDrop(this.activePan());
    this.afterEngineStep();
  }

  hardDrop(event?: Event): void {
    releaseFocus(event);
    if (!this.engine.hasPiece) return;
    const pan = this.activePan();
    const bonus = this.rhythm.bonus(this.stats.level());
    const beam = hardDropBeam(this.engine.getState().active, this.engine.getLandingY());
    const dropped = this.engine.hardDrop(bonus);
    this.sound.playHardDrop(pan);
    if (dropped > 0) this.sceneView.showHardDrop(beam);
    if (bonus > 0) this.sceneView.showNote(`ON BEAT +${bonus}`);
    this.afterEngineStep();
  }

  togglePause(event?: Event): void {
    releaseFocus(event);
    this.engine.togglePause();
    this.syncSignals();
  }

  restart(event?: Event): void {
    releaseFocus(event);
    this.vsResult.set(null);
    this.sceneView.clearEffects();
    this.opponent.resetCrystals();
    this.startRound();
  }

  submitScore(): void {
    void this.leaderboard.submit(this.stats.score(), this.stats.level());
  }

  resultHeading(): string {
    const result = this.vsResult();
    if (!result) return 'Game Over';
    return result === 'win' ? 'Victory!' : 'Defeat';
  }

  resultNote(): string {
    const result = this.vsResult();
    if (!result) return '';
    const outcome = result === 'win' ? 'topped out' : 'wins the round';
    return `${this.mp.opponentName()} ${outcome} · Series ${this.mp.myWins()} - ${this.mp.opponentWins()}`;
  }

  // Online match

  async hostRoom(): Promise<void> {
    this.resetVsTracking();
    await this.mp.hostMatch(GAME_ID);
    this.showGame();
  }

  async joinRoom(code: string): Promise<void> {
    this.resetVsTracking();
    await this.mp.joinMatch(code, GAME_ID);
    if (this.mp.status() !== 'idle') this.showGame();
  }

  /** On a phone the room bar is under the game: go back up once the room is open. */
  private showGame(): void {
    this.shell().nativeElement.scrollIntoView({ block: 'start' });
  }

  leaveRoom(): void {
    this.invite.clear();
    this.mp.leave();
    this.resetVsTracking();
  }

  private async joinRoomFromUrl(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    const room = params.get('room');
    if (!room) return;
    if (params.get('role') === 'guest') await this.mp.joinMatch(room, GAME_ID);
    else if (params.get('role') === 'host') await this.mp.attachRoom(room, GAME_ID, 'host');
  }

  private onOpponentPacket(packet: Record<string, unknown>): void {
    const crystals = this.opponent.receive(packet);
    const undecided = !this.stats.gameOver() && this.vsResult() === null;
    if (crystals > 0 && undecided) {
      this.engine.addCrystals(crystals);
      this.sound.playHardDrop(0);
      this.syncSignals();
    }
    if (packet['gameOver'] === true && !this.stats.gameOver() && this.vsResult() === null) {
      this.finishRound('win');
      if (!this.engine.getState().paused) this.engine.togglePause();
      this.syncSignals();
    }
  }

  private finishRound(result: 'win' | 'lose'): void {
    this.vsResult.set(result);
    const role = this.mp.role();
    if (!role || this.roundWinRecorded) return;
    this.roundWinRecorded = true;
    this.mp.recordRoundWin(result === 'win' ? role : role === 'host' ? 'guest' : 'host');
  }

  private resetVsTracking(): void {
    this.roundWinRecorded = false;
    this.vsResult.set(null);
    this.opponent.reset();
  }

  private resetForVsMatch(): void {
    this.resetVsTracking();
    this.startRound();
  }

  private sendState(): void {
    if (!this.mp.role()) return;
    const packet = this.opponent.packet(this.engine);
    this.mp.sendState(packet, packet.score, packet.gameOver);
  }

  // Game loop

  private onFrame(time: number): void {
    const now = Number.isFinite(time) ? time : performance.now();
    const isWaiting = this.mp.status() === 'waiting' || this.vsResult() !== null;
    const falls = this.rhythm.frame(now, this.engine.getState(), isWaiting);
    const vr = this.vrScene();
    if (vr && !isWaiting) this.xrControls.poll(now, vr.scene, this.grab.holding !== null);
    if (vr) this.followBeam(now, vr, isWaiting);
    for (let i = 0; i < falls; i++) this.engine.tick();
    if (falls > 0) {
      this.afterEngineStep();
      const hand = this.grab.holding;
      if (hand) vr?.hands.pulse(hand, 0.12, 12);
    }
    const state = this.engine.getState();
    vr?.draw(now, state, this.rhythm.glow, this.grab.holding, this.engine.hasPiece ? pieceMiddle(state.active) : null);
  }

  /** The beam of a controller, the mouse or a finger takes the falling piece, carries it and slams it. */
  private followBeam(now: number, vr: TetrisSceneComponent, isWaiting: boolean): void {
    const { hands } = vr;
    const { active } = this.engine.getState();
    const from = active.x;
    const step = this.grab.poll(now, vr.holders(), this.engine.hasPiece && !isWaiting ? active : null, from);
    if (step.column !== null) {
      while (active.x !== step.column && this.engine.move(Math.sign(step.column - active.x), 0));
    }
    const hand = this.grab.holding;
    if (step.event === 'slam') {
      this.hardDrop();
      this.feel(0.9, 70);
    } else if (hand && step.event === 'grab') {
      hands.pulse(hand, 0.4, 30);
    } else if (hand && active.x !== from) {
      hands.pulse(hand, 0.2, 15);
      this.sound.playMove(this.activePan());
      this.syncSignals();
    }
    if (vr.isInVr) this.coach.watch(step, active.x !== from);
    this.sceneView.hint.set(this.engine.hasPiece ? this.coach.hint : '');
  }

  private feel(intensity: number, durationMs: number): void {
    const vr = this.vrScene();
    if (!vr?.isInVr) return;
    for (const hand of ['left', 'right'] as const) vr.hands.pulse(hand, intensity, durationMs);
  }

  turn(direction: 1 | -1): void {
    if (this.engine.rotate(direction)) this.sound.playRotate(this.activePan());
    this.grab.regrip(this.engine.getState().active.x);
    this.afterEngineStep();
  }

  private startRound(): void {
    this.engine.reset();
    this.wasGameOver = false;
    this.leaderboard.startRun();
    this.rhythm.restart();
    this.syncSignals();
    this.sendState();
  }

  private afterEngineStep(): void {
    const rows = this.engine.consumeClearedRows();
    if (rows.length > 0) {
      this.opponent.attack(crystalsFor(rows.length), this.mp.status() !== 'idle');
      this.sound.playLineClear(rows.length);
      this.feel(1, 160);
      this.sceneView.showLineClear(rows);
    }
    const level = this.stats.level();
    this.syncSignals();
    if (this.stats.level() > level) this.sceneView.showNote(`LEVEL ${this.stats.level()}`);
    if (this.stats.gameOver() && !this.wasGameOver) {
      this.wasGameOver = true;
      if (this.mp.status() === 'connected' && this.vsResult() === null) this.finishRound('lose');
      this.sound.playGameOver();
    }
    this.sendState();
  }

  /** Stereo position of the falling piece, -1 to 1. */
  private activePan(): number {
    const { active } = this.engine.getState();
    return (active.x + active.matrix[0].length / 2) / (BOARD_COLS / 2) - 1;
  }

  private syncSignals(): void {
    this.stats.sync(this.engine.getState());
    this.sceneView.sync(this.engine);
  }
}
