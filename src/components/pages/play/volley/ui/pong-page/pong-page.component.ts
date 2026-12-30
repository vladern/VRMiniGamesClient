import { NgTemplateOutlet } from '@angular/common';
import {
  type AfterViewInit,
  ChangeDetectionStrategy,
  Component,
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
import type { XrFrame } from '../../../../../shared/aframe/aframe.types';
import { isXrPresenting } from '../../../../../shared/aframe/xr-presenting';
import { XrFrameLoop } from '../../../../../shared/aframe/xr-frame-loop';
import { GameMenus } from '../../../../../shared/vr-menu/game-menus';
import { GameboyShellComponent } from '../../../../../shared/gameboy-shell/gameboy-shell.component';
import type { GameboyDpadEvent } from '../../../../../shared/direction-pad/dpad-tracker.types';
import { prefersHandheldLayout } from '../../../../../shared/gameboy-shell/prefers-handheld-layout';
import { GameLeaderboard } from '../../../../../shared/leaderboard/game-leaderboard';
import { SubmitScoreButtonComponent } from '../../../../../shared/leaderboard/submit-score-button/submit-score-button.component';
import { InviteLink } from '../../../../../shared/online-room/invite-link';
import { OnlineRoomBarComponent } from '../../../../../shared/online-room/online-room-bar/online-room-bar.component';
import { RematchButtonComponent } from '../../../../../shared/online-room/rematch-button/rematch-button.component';
import { RoomOverlayComponent } from '../../../../../shared/online-room/room-overlay/room-overlay.component';
import { RoomSocialPanelComponent } from '../../../../../shared/room-social-panel/room-social-panel.component';
import { StageOverlayComponent } from '../../../../../shared/stage-overlay/stage-overlay.component';
import { PONG_WIDTH } from '../../domain/pong.constants';
import { PongEngine } from '../../domain/pong.engine';
import type { PongAiDifficulty, PongMode } from '../../domain/pong.types';
import { TablePongEngine } from '../../domain/table-pong.engine';
import type { TablePongInput } from '../../domain/table-pong.types';
import { ScoreSounds } from '../feedback/score-sounds';
import { VolleyFeedback } from '../feedback/volley-feedback';
import { isCapturedKey, pressKey, releaseAllKeys, releaseKey } from '../input/volley-keymap';
import { STRIP_PLACE, VOLLEY_CONTROLS } from '../input/volley-controls.constants';
import { VolleyXrHands } from '../input/volley-xr-hands';
import { MatchHeaderComponent } from '../match-header/match-header.component';
import { applyGuestPacket, applyHostPacket, guestPacket, hostPacket, viewAfter } from '../online/volley-packets';
import type { VolleyView } from '../online/volley-view.types';
import { PongCourtComponent } from '../pong-court/pong-court.component';
import { DEFAULT_TABLE_TOP_Y } from '../scene/pong-vr-model.constants';
import { VolleySceneComponent } from '../volley-scene/volley-scene.component';
import { DIFFICULTIES } from '../volley-difficulties.constants';
import { difficultyAfter, difficultyLabel, volleyEnd, volleyResult, volleyStrip } from '../volley-menu';
import { VolleyStats } from '../volley-stats';
import { winnerHeading } from '../volley-texts';

const GAME_ID = 'cyber-pong';
/** Speed of the guest's paddle with keys on the 2D court, in pixels per second. */
const GUEST_KEY_SPEED = 380;
const MAX_FRAME_SECONDS = 0.05;

/** Cyber Volley page: joins the two engines with input, sound, the two views and the online match. */
@Component({
  selector: 'vrmg-pong-page',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    GameboyShellComponent,
    MatchHeaderComponent,
    OnlineRoomBarComponent,
    PongCourtComponent,
    RematchButtonComponent,
    RoomOverlayComponent,
    RoomSocialPanelComponent,
    StageOverlayComponent,
    SubmitScoreButtonComponent,
    VolleySceneComponent,
  ],
  templateUrl: './pong-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './pong-page.component.scss',
})
export class PongPageComponent implements AfterViewInit, OnDestroy {
  private readonly vrScene = viewChild(VolleySceneComponent);
  private readonly court = viewChild(PongCourtComponent);

  private readonly sound = inject(SOUND_PLAYER);
  private readonly route = inject(ActivatedRoute);
  readonly mp = inject(MatchSession);

  private readonly engine2d = new PongEngine('ai');
  private readonly engine3d = new TablePongEngine('ai');
  private readonly input: TablePongInput = {};
  private readonly hands = new VolleyXrHands({ setTableTop: (y) => this.tableTopY.set(y) });
  private readonly menus = inject(GameMenus);
  private readonly frames = new XrFrameLoop(
    () => this.vrScene()?.scene,
    (time, frame) => this.onFrame(time, frame),
    this.menus.gate({
      gameId: GAME_ID,
      controls: VOLLEY_CONTROLS,
      strip: { place: STRIP_PLACE, data: () => volleyStrip(this.stats, this.mp, this.aiDifficulty()) },
      moment: () => (this.stats.winner() ? 'over' : 'playing'),
      isUntouched: () => this.stats.p1Score() + this.stats.p2Score() === 0,
      isPaused: () => this.stats.paused(),
      setPaused: (isPaused) => !this.stats.winner() && this.stats.paused() !== isPaused && this.togglePause(),
      play: () => this.restart(),
      end: () => volleyEnd(this.stats, this.mp.role() ? this.winnerText() : null),
      option: { label: () => `Difficulty: ${difficultyLabel(this.aiDifficulty())}`, next: () => this.nextDifficulty() },
      canSave: () => this.stats.p1Score() > 0 && !this.leaderboard.submitted(),
      save: () => this.leaderboard.save(this.stats.p1Score(), Math.max(1, this.stats.bestRally())),
      room: { leave: () => this.leaveRoom(), again: () => this.menus.rematchLabel(), onAgain: () => this.menus.askRematch() },
    })
  );
  private readonly courtSounds = new ScoreSounds(this.sound);
  /** The guest gets the 3D match as totals, without events. */
  private readonly guestSounds = new ScoreSounds(this.sound);
  private lastFrame = 0;
  private prevMpStatus = 'idle';
  private lastRematchRound = 0;
  private roundWinRecorded = false;

  readonly feedback = new VolleyFeedback(this.sound, this.hands, () => this.vrScene());
  readonly stats = new VolleyStats();
  readonly leaderboard = new GameLeaderboard(GAME_ID, 5, inject(LeaderboardFinder), inject(ScoreSubmitter));
  readonly invite = new InviteLink('/play/volley', () => this.mp.roomId(), { mode: '2p' });
  readonly viewMode = signal<VolleyView>(prefersHandheldLayout() && !this.menus.isTravelling() ? '2d' : 'vr');
  readonly mode = signal<PongMode>('ai');
  readonly aiDifficulty = signal<PongAiDifficulty>('arcade');
  readonly tableTopY = signal(DEFAULT_TABLE_TOP_Y);
  readonly difficulties = DIFFICULTIES;

  constructor() {
    effect(() => {
      const status = this.mp.status();
      if (status === 'connected' && this.prevMpStatus !== 'connected') this.restart();
      this.prevMpStatus = status;
    });

    effect(() => {
      const round = this.mp.rematchRound();
      if (round <= this.lastRematchRound) return;
      this.lastRematchRound = round;
      this.restart();
    });

    effect(() => {
      const winner = this.stats.winner();
      const role = this.mp.role();
      if (winner && role) this.recordRoundWin(winner, role);
    });

    effect(() => {
      const packet = this.mp.opponentState();
      const role = this.mp.role();
      if (!packet || !role) return;
      const view = viewAfter(packet, role, untracked(this.viewMode), this.inHeadset());
      if (view) untracked(() => this.setViewMode(view));
      if (role === 'host') applyGuestPacket(packet, this.engine3d, this.engine2d);
      else untracked(() => this.onHostPacket(packet));
    });
  }

  async ngAfterViewInit(): Promise<void> {
    await this.joinRoomFromUrl();
    this.sound.setSceneActive(true);
    this.syncStats();
    this.lastFrame = performance.now();
    this.frames.start();
    setTimeout(notifyResize, 60);
    await this.leaderboard.load();
  }

  ngOnDestroy(): void {
    this.sound.setSceneActive(false);
    ensureResponsiveViewportMeta();
    this.frames.stop();
    this.feedback.clear();
    this.invite.clear();
    this.mp.leave();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    ensureResponsiveViewportMeta();
  }

  onVrChange(): void {
    this.engine3d.clearPaddleTarget();
    this.hands.reset();
    this.lastFrame = performance.now();
    this.frames.start();
  }

  winnerText(): string {
    return winnerHeading(this.stats.winner(), this.mode(), this.viewMode(), this.mp);
  }

  resultText(): string {
    return volleyResult(this.stats, this.mp);
  }

  // Controls

  /** Both views play the same match, so the score goes along. */
  setViewMode(view: VolleyView, event?: Event): void {
    releaseFocus(event);
    if (this.viewMode() === view) return;
    if (view === '2d') {
      const meta = this.engine3d.getState();
      this.engine2d.syncMatchMeta(meta);
      this.courtSounds.reset(meta);
    } else {
      this.engine3d.syncMatchMeta(this.engine2d.getState());
    }
    this.viewMode.set(view);
    this.syncStats();
    this.updateMusic();
    setTimeout(notifyResize, 20);
  }

  setMode(mode: PongMode, event?: Event): void {
    releaseFocus(event);
    this.mode.set(mode);
    this.engine3d.setMode(mode);
    this.engine2d.setMode(mode);
    this.feedback.clear();
    this.startMatch();
  }

  togglePlayerMode(): void {
    this.setMode(this.mode() === 'ai' ? '2p' : 'ai');
  }

  setDifficulty(difficulty: PongAiDifficulty, event?: Event): void {
    releaseFocus(event);
    this.aiDifficulty.set(difficulty);
    this.engine3d.setDifficulty(difficulty);
    this.engine2d.setDifficulty(difficulty);
    this.restart();
    this.feedback.say(`AI: ${difficulty.toUpperCase()}`);
  }

  /** From the menu of the headset: the match that is on goes on, against a rival of another level. */
  private nextDifficulty(): void {
    this.aiDifficulty.update(difficultyAfter);
    this.engine3d.setDifficulty(this.aiDifficulty());
    this.engine2d.setDifficulty(this.aiDifficulty());
  }

  togglePause(event?: Event): void {
    releaseFocus(event);
    this.engine3d.togglePause();
    const { p1Score, p2Score, bestRally, winner } = this.engine2d.getState();
    this.engine2d.syncMatchMeta({ p1Score, p2Score, bestRally, winner, paused: this.engine3d.getState().paused });
    this.syncStats();
    this.updateMusic();
  }

  restart(event?: Event): void {
    releaseFocus(event);
    this.roundWinRecorded = false;
    this.engine3d.reset();
    this.engine2d.reset();
    this.guestSounds.reset();
    this.startMatch();
  }

  toggleMusic(): void {
    this.sound.toggleMusic();
  }

  submitScore(): void {
    void this.leaderboard.submit(this.stats.p1Score(), Math.max(1, this.stats.bestRally()));
  }

  // Input

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (isTyping(event)) return;
    if (isCapturedKey(event.key) && event.cancelable) event.preventDefault();
    pressKey(this.input, event.key, this.mode() === '2p' && !this.mp.role());
    this.engine3d.clearPaddleTarget();
    if (event.repeat) return;
    if (event.key === ' ') this.togglePause();
    if (event.key.toLowerCase() === 'r') this.restart();
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    releaseKey(this.input, event.key);
  }

  /** Keys that are down when the page loses the focus never tell that they went up. */
  @HostListener('window:blur')
  onBlur(): void {
    releaseAllKeys(this.input);
  }

  setTouchKey(key: keyof TablePongInput, active: boolean): void {
    this.input[key] = active;
  }

  onGameboyDpad({ direction, active }: GameboyDpadEvent): void {
    const keys = { up: 'p1Up', down: 'p1Down', left: 'p1Left', right: 'p1Right' } as const;
    this.input[keys[direction]] = active;
  }

  onAim(target: { x: number; z: number } | null): void {
    if (target) this.engine3d.setPaddleTarget(target.x, target.z);
    else this.engine3d.clearPaddleTarget();
  }

  /** Player 2 on the same touch screen, at the far end of the table. */
  onRivalAim(target: { x: number; z: number } | null): void {
    if (target) this.engine3d.setOpponentPaddle(target.x, target.z);
    else this.engine3d.clearOpponentPaddle();
  }

  onRivalCourtPointer(y: number): void {
    const { paused, winner } = this.engine2d.getState();
    if (!paused && !winner) this.engine2d.setP2Y(y);
  }

  onCourtPointer(y: number): void {
    const state = this.engine2d.getState();
    if (state.paused || state.winner) return;
    if (this.mp.role() === 'guest') state.p2Y = y;
    else state.p1Y = y;
  }

  // Online match

  async hostRoom(): Promise<void> {
    this.setMode('2p');
    await this.mp.hostMatch(GAME_ID);
  }

  async joinRoom(code: string): Promise<void> {
    this.setMode('2p');
    await this.mp.joinMatch(code, GAME_ID);
  }

  leaveRoom(): void {
    this.invite.clear();
    this.mp.leave();
  }

  private async joinRoomFromUrl(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    const room = params.get('room');
    if (room || params.get('mode') === '2p') this.setMode('2p');
    if (!room) return;
    if (params.get('role') === 'guest') await this.mp.joinMatch(room, GAME_ID);
    else if (params.get('role') === 'host') await this.mp.attachRoom(room, GAME_ID, 'host');
  }

  private onHostPacket(packet: Record<string, unknown>): void {
    const updated = applyHostPacket(packet, this.engine3d, this.engine2d);
    if (updated.table) {
      const state = this.engine3d.getState();
      const scorer = this.guestSounds.update(state, 0, state.ballVz < 0);
      if (scorer) this.feedback.cheer(scorer === 'P1');
    }
    if (updated.court && this.viewMode() === '2d') this.playCourtSounds();
    this.syncStats();
  }

  private recordRoundWin(winner: 'P1' | 'P2', role: 'host' | 'guest'): void {
    if (this.roundWinRecorded) return;
    this.roundWinRecorded = true;
    // On the 3D table everyone is P1 on their own side; on the flat court the host is P1.
    const p1 = this.viewMode() === 'vr' ? role : 'host';
    const p2 = p1 === 'host' ? 'guest' : 'host';
    this.mp.recordRoundWin(winner === 'P1' ? p1 : p2);
  }

  // Game loop

  private onFrame(time: number, frame?: XrFrame): void {
    const now = Number.isFinite(time) ? time : performance.now();
    const dt = Math.min(MAX_FRAME_SECONDS, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    try {
      const online = this.mp.status() === 'connected' ? this.mp.role() : null;
      if (this.mp.status() !== 'waiting') {
        if (online === 'guest') this.stepGuest(dt, frame);
        else this.stepMatch(dt, now, frame);
        if (online === 'host') this.sendMatch();
      }
      this.drawView(now);
    } catch {
      // Never allow transient A-Frame WebXR DOM readiness states to abort the game loop
    }
  }

  private stepMatch(dt: number, now: number, frame?: XrFrame): void {
    if (this.viewMode() === 'vr') {
      this.followHand(frame);
      const events = this.engine3d.step(dt, this.input);
      const { p1Score, winner } = this.engine3d.getState();
      this.feedback.play(events, p1Score, this.mode() === 'ai' && !this.mp.role(), now);
      if (winner) this.sound.setSceneActive(false);
    } else {
      const { p1Up = false, p1Down = false, p2Up = false, p2Down = false } = this.input;
      this.engine2d.step(dt, { p1Up, p1Down, p2Up, p2Down });
      this.playCourtSounds();
    }
    this.syncStats();
  }

  /** The guest only moves its paddle; the host runs the match. */
  private stepGuest(dt: number, frame?: XrFrame): void {
    if (this.viewMode() === 'vr') {
      this.followHand(frame);
      this.engine3d.stepLocalPaddle(dt, this.input);
    } else {
      const { p1Up, p1Down, p2Up, p2Down } = this.input;
      const direction = Number(Boolean(p1Down || p2Down)) - Number(Boolean(p1Up || p2Up));
      if (direction) this.engine2d.setP2Y(this.engine2d.getState().p2Y + direction * GUEST_KEY_SPEED * dt);
    }
    this.syncStats();
    this.mp.sendState(guestPacket(this.engine3d, this.engine2d, this.inHeadset()));
  }

  private inHeadset(): boolean {
    return isXrPresenting(this.vrScene()?.scene);
  }

  private sendMatch(): void {
    const finished = Boolean(this.engine3d.getState().winner || this.engine2d.getState().winner);
    this.mp.sendState(hostPacket(this.engine3d, this.engine2d, this.viewMode()), this.stats.p1Score(), finished);
  }

  private followHand(frame?: XrFrame): void {
    const target = this.hands.poll(this.vrScene()?.scene, frame);
    if (target) this.engine3d.setPaddleTarget(target.x, target.z);
  }

  private drawView(now: number): void {
    this.vrScene()?.sync(this.engine3d.getState(), now, this.hands.handY);
    this.court()?.draw(this.engine2d.getState());
  }

  private playCourtSounds(): void {
    const state = this.engine2d.getState();
    this.courtSounds.update(state, (state.ballX / PONG_WIDTH) * 2 - 1, state.ballVX > 0);
    if (state.winner) this.sound.setSceneActive(false);
  }

  private startMatch(): void {
    releaseAllKeys(this.input);
    this.court()?.clearTrail();
    this.courtSounds.reset();
    this.leaderboard.startRun();
    this.syncStats();
    this.sound.setSceneActive(true);
  }

  private syncStats(): void {
    this.stats.sync(this.viewMode() === 'vr' ? this.engine3d.getState() : this.engine2d.getState());
  }

  private updateMusic(): void {
    this.sound.setSceneActive(!this.stats.paused() && !this.stats.winner());
  }
}
