import {
  type AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  HostListener,
  type OnDestroy,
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
import type { GameboyDirection } from '../../../../../shared/gameboy-shell/dpad-tracker.types';
import { GameboyShellComponent } from '../../../../../shared/gameboy-shell/gameboy-shell.component';
import { prefersHandheldLayout } from '../../../../../shared/gameboy-shell/prefers-handheld-layout';
import { GameLeaderboard } from '../../../../../shared/leaderboard/game-leaderboard';
import { SubmitScoreButtonComponent } from '../../../../../shared/leaderboard/submit-score-button/submit-score-button.component';
import { InviteLink } from '../../../../../shared/online-room/invite-link';
import { OnlineRoomBarComponent } from '../../../../../shared/online-room/online-room-bar/online-room-bar.component';
import { RematchButtonComponent } from '../../../../../shared/online-room/rematch-button/rematch-button.component';
import { RoomOverlayComponent } from '../../../../../shared/online-room/room-overlay/room-overlay.component';
import { RoomSocialPanelComponent } from '../../../../../shared/room-social-panel/room-social-panel.component';
import { StageOverlayComponent } from '../../../../../shared/stage-overlay/stage-overlay.component';
import { BOARD_COLS, BOARD_ROWS } from '../../domain/tetris.constants';
import { TetrisEngine } from '../../domain/tetris.engine';
import { calculateGarbageToSend } from '../../domain/tetris-board';
import { CELL_SIZE, drawBoard, drawNextPiece, drawOpponentBoard } from '../canvas/tetris-canvas-renderer';
import { isCapturedKey, tetrisActionFor } from '../input/tetris-keymap';
import { TetrisXrControls } from '../input/tetris-xr-controls';
import { TetrisOpponent } from '../online/tetris-opponent';
import { hardDropBeam } from '../scene/tetris-beams';
import { TetrisSceneView } from '../scene/tetris-scene.view';
import { TetrisSceneComponent } from '../tetris-scene/tetris-scene.component';
import { TetrisStats } from '../tetris-stats';

const GAME_ID = 'neon-tetris';
/** The rival gets the board at least this often, even when nothing moves. */
const HEARTBEAT_MS = 650;

/** Cyber Blocks page: joins the engine with input, sound, the two views and the online match. */
@Component({
  selector: 'vrmg-tetris-page',
  imports: [
    RouterLink,
    GameboyShellComponent,
    OnlineRoomBarComponent,
    RematchButtonComponent,
    RoomOverlayComponent,
    RoomSocialPanelComponent,
    StageOverlayComponent,
    SubmitScoreButtonComponent,
    TetrisSceneComponent,
  ],
  templateUrl: './tetris-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './tetris-page.component.scss',
})
export class TetrisPageComponent implements AfterViewInit, OnDestroy {
  private readonly boardCanvas = viewChild<ElementRef<HTMLCanvasElement>>('boardCanvas');
  private readonly nextCanvas = viewChild<ElementRef<HTMLCanvasElement>>('nextCanvas');
  private readonly opponentCanvas = viewChild<ElementRef<HTMLCanvasElement>>('opponentCanvas');
  private readonly vrScene = viewChild(TetrisSceneComponent);

  private readonly route = inject(ActivatedRoute);
  private readonly sound = inject(SOUND_PLAYER);
  readonly mp = inject(MatchSession);

  private readonly engine = new TetrisEngine();
  private readonly xrControls = new TetrisXrControls({
    moveLeft: () => this.moveLeft(),
    moveRight: () => this.moveRight(),
    softDrop: () => this.softDrop(),
    hardDrop: () => this.hardDrop(),
    rotate: () => this.rotate(),
    togglePause: () => this.togglePause(),
    restart: () => this.restart(),
  });
  private readonly frames = new XrFrameLoop(() => this.vrScene()?.scene, (now) => this.onFrame(now));
  private lastTick = 0;
  private wasGameOver = false;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private prevMpStatus = 'idle';
  private lastRematchRound = 0;
  private roundWinRecorded = false;

  readonly boardWidth = BOARD_COLS * CELL_SIZE;
  readonly boardHeight = BOARD_ROWS * CELL_SIZE;
  readonly stats = new TetrisStats();
  readonly sceneView = new TetrisSceneView();
  readonly opponent = new TetrisOpponent();
  readonly viewMode = signal<'vr' | '2d'>(prefersHandheldLayout() ? '2d' : 'vr');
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
    this.sound.setSceneActive(true);
    await this.joinRoomFromUrl();

    this.heartbeat = setInterval(() => {
      if (this.mp.status() === 'connected') this.sendState();
    }, HEARTBEAT_MS);
    this.refresh();
    this.lastTick = performance.now();
    this.frames.start();
    setTimeout(() => {
      ensureResponsiveViewportMeta();
      notifyResize();
    }, 60);

    await this.leaderboard.load();
  }

  ngOnDestroy(): void {
    this.sound.setSceneActive(false);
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
    this.lastTick = performance.now();
    this.frames.start();
  }

  setViewMode(mode: 'vr' | '2d', event?: Event): void {
    releaseFocus(event);
    this.viewMode.set(mode);
    setTimeout(() => {
      ensureResponsiveViewportMeta();
      this.draw();
      this.drawOpponent();
      if (mode === 'vr') notifyResize();
    }, 20);
  }

  toggleMusic(): void {
    this.sound.toggleMusic();
  }

  // Input

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (isTyping(event)) return;
    if (isCapturedKey(event.key) && event.cancelable) event.preventDefault();
    const action = tetrisActionFor(event);
    if (action) this[action]();
  }

  onGameboyDpadTap(dir: GameboyDirection): void {
    if (dir === 'left') this.moveLeft();
    else if (dir === 'right') this.moveRight();
    else if (dir === 'down') this.softDrop();
    else this.rotate();
  }

  moveLeft(event?: Event): void {
    releaseFocus(event);
    if (this.engine.move(-1, 0)) this.sound.playMove(this.activePan());
    this.afterEngineStep();
  }

  moveRight(event?: Event): void {
    releaseFocus(event);
    if (this.engine.move(1, 0)) this.sound.playMove(this.activePan());
    this.afterEngineStep();
  }

  rotate(event?: Event): void {
    releaseFocus(event);
    if (this.engine.rotate()) this.sound.playRotate(this.activePan());
    this.afterEngineStep();
  }

  softDrop(event?: Event): void {
    releaseFocus(event);
    if (!this.isPlaying()) return;
    if (this.engine.softDrop()) this.sound.playSoftDrop(this.activePan());
    this.lastTick = performance.now();
    this.afterEngineStep();
  }

  hardDrop(event?: Event): void {
    releaseFocus(event);
    if (!this.isPlaying()) return;
    const pan = this.activePan();
    const beam = hardDropBeam(this.engine.getState().active, this.engine.getGhostY());
    const dropped = this.engine.hardDrop();
    this.lastTick = performance.now();
    this.sound.playHardDrop(pan);
    if (dropped > 0) this.sceneView.showHardDrop(beam);
    this.afterEngineStep();
  }

  togglePause(event?: Event): void {
    releaseFocus(event);
    this.engine.togglePause();
    this.lastTick = performance.now();
    this.syncSignals();
    this.sound.setSceneActive(this.isPlaying());
  }

  restart(event?: Event): void {
    releaseFocus(event);
    this.vsResult.set(null);
    this.sceneView.clearEffects();
    this.opponent.resetGarbage();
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
  }

  async joinRoom(code: string): Promise<void> {
    this.resetVsTracking();
    await this.mp.joinMatch(code, GAME_ID);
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
    const garbage = this.opponent.receive(packet);
    this.drawOpponent();
    const undecided = !this.stats.gameOver() && this.vsResult() === null;
    if (garbage > 0 && undecided) {
      this.engine.addGarbageLines(garbage);
      this.sound.playHardDrop(0);
      this.refresh();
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
    this.drawOpponent();
  }

  private sendState(): void {
    if (!this.mp.role()) return;
    const packet = this.opponent.packet(this.engine);
    this.mp.sendState(packet, packet.score, packet.gameOver);
  }

  // Game loop

  private onFrame(time: number): void {
    const now = Number.isFinite(time) ? time : performance.now();
    if (this.mp.status() === 'waiting' || this.vsResult() !== null) return;
    const vr = this.vrScene();
    if (vr) this.xrControls.poll(now, vr.scene, vr.isPointingAtButton(), this.stats.gameOver());
    if (now - this.lastTick < this.engine.getDropIntervalMs()) return;
    this.engine.tick();
    this.lastTick = now;
    this.afterEngineStep();
  }

  private startRound(): void {
    this.engine.reset();
    this.wasGameOver = false;
    this.leaderboard.startRun();
    this.lastTick = performance.now();
    this.refresh();
    this.sendState();
    this.sound.setSceneActive(true);
  }

  private afterEngineStep(): void {
    const rows = this.engine.consumeClearedRows();
    if (rows.length > 0) {
      this.opponent.attack(calculateGarbageToSend(rows.length), this.mp.status() !== 'idle');
      this.sound.playLineClear(rows.length);
      this.sceneView.showLineClear(rows);
    }
    this.refresh();
    if (this.stats.gameOver() && !this.wasGameOver) {
      this.wasGameOver = true;
      if (this.mp.status() === 'connected' && this.vsResult() === null) this.finishRound('lose');
      this.sound.playGameOver();
      this.sound.setSceneActive(false);
    }
    this.sendState();
  }

  private isPlaying(): boolean {
    const { paused, gameOver } = this.engine.getState();
    return !paused && !gameOver;
  }

  /** Stereo position of the falling piece, -1 to 1. */
  private activePan(): number {
    const { active } = this.engine.getState();
    return (active.x + active.matrix[0].length / 2) / (BOARD_COLS / 2) - 1;
  }

  private refresh(): void {
    this.syncSignals();
    this.draw();
  }

  private syncSignals(): void {
    this.stats.sync(this.engine.getState());
    this.sceneView.sync(this.engine);
  }

  private draw(): void {
    const state = this.engine.getState();
    drawNextPiece(this.nextCanvas()?.nativeElement, state.nextType);
    drawBoard(this.boardCanvas()?.nativeElement, state, this.engine.getGhostY());
  }

  private drawOpponent(): void {
    drawOpponentBoard(this.opponentCanvas()?.nativeElement, this.opponent.board);
  }
}
