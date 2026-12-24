import {
  type AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { MatchSession } from '../../../../../../shared/application/match/match-session';
import { ensureArcadeModelTintComponent } from '../../../../../shared/aframe/aframe-model-tint.helper';
import type { AframeEntity, AframeScene } from '../../../../../shared/aframe/aframe.types';
import { fullscreenStage } from '../../../../../shared/aframe/fullscreen-stage';
import { getThree } from '../../../../../shared/aframe/three-global';
import { isXrPresenting } from '../../../../../shared/aframe/xr-presenting';
import { matte } from '../../../../../shared/scenery/matte';
import type { PongAiDifficulty, PongMode } from '../../domain/pong.types';
import { TABLE_HALF_L } from '../../domain/table-pong.constants';
import type { TablePongState } from '../../domain/table-pong.types';
import type { VolleyFeedback } from '../feedback/volley-feedback';
import type { VolleyStage } from '../feedback/volley-feedback.types';
import { PaddlePointers } from '../input/paddle-pointers';
import { registerVolleyComponents } from '../scene/arena/register-volley-components';
import { TABLE_CENTER_Z } from '../scene/pong-vr-model.constants';
import { projectPointerToTable } from '../scene/pong-vr-model.helper';
import { tableCameraPose } from '../scene/table-camera-pose';
import { OPPONENT_Z, PADDLE_GRIP_TOP } from '../scene/volley-scene.constants';
import type { VolleyStats } from '../volley-stats';
import { panelHeading, panelHint, winnerHeading } from '../volley-texts';
import { VolleyArenaComponent } from './volley-arena/volley-arena.component';
import { VolleyBallComponent } from './volley-ball/volley-ball.component';
import { VolleyOpponentComponent } from './volley-opponent/volley-opponent.component';
import { VolleyPaddleComponent } from './volley-paddle/volley-paddle.component';
import { VolleyScoreboardComponent } from './volley-scoreboard/volley-scoreboard.component';

/** From the finger to the paddle it moves, in pixels. */
const FINGER_LIFT_PX = 36;

/** The 3D table in its arena, seen from a fixed seat or from a headset. */
@Component({
  selector: 'vrmg-volley-scene',
  imports: [
    VolleyArenaComponent,
    VolleyBallComponent,
    VolleyOpponentComponent,
    VolleyPaddleComponent,
    VolleyScoreboardComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './volley-scene.component.html',
  styleUrl: './volley-scene.component.scss',
})
export class VolleySceneComponent implements AfterViewInit, VolleyStage {
  readonly stats = input.required<VolleyStats>();
  readonly feedback = input.required<VolleyFeedback>();
  readonly mode = input.required<PongMode>();
  readonly difficulty = input.required<PongAiDifficulty>();
  readonly tableTopY = input.required<number>();
  readonly vrChange = output<boolean>();
  /** Where the pointer is on the table, or null when it leaves the screen. */
  readonly aim = output<{ x: number; z: number } | null>();
  /** The same for player 2, when two people share a touch screen. */
  readonly rivalAim = output<{ x: number; z: number } | null>();

  protected readonly pointers = new PaddlePointers();
  protected readonly mp = inject(MatchSession);
  protected readonly camera = signal(tableCameraPose(16, 9));
  /** Only while a headset is presenting. */
  protected readonly headset = signal(false);
  protected readonly tableCenterZ = TABLE_CENTER_Z;
  protected readonly tableHalfL = TABLE_HALF_L;
  protected readonly opponentZ = OPPONENT_Z;

  protected readonly opponentName = computed(() => {
    if (this.mp.role()) return this.mp.opponentName();
    return this.mode() === 'ai' ? `CYBER AI · ${this.difficulty().toUpperCase()}` : 'PLAYER 2';
  });
  protected readonly speech = computed(() => this.mp.opponentReaction()?.text || this.feedback().quip());
  protected readonly showPanel = computed(
    () =>
      this.headset() &&
      (this.stats().paused() ||
        this.stats().winner() !== null ||
        this.mp.status() === 'waiting' ||
        this.mp.roomExpired())
  );
  protected readonly panelHeading = computed(() =>
    panelHeading(this.mp, winnerHeading(this.stats().winner(), this.mode(), 'vr', this.mp))
  );
  protected readonly panelHint = computed(() => {
    const { winner, p1Score, p2Score } = this.stats();
    return panelHint(this.mp, winner() ? `${p1Score()} - ${p2Score()}` : null, this.headset());
  });

  private readonly stageRef = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly sceneRef = viewChild.required<ElementRef<AframeScene>>('vrScene');
  private readonly tether = viewChild.required<ElementRef<AframeEntity>>('tether');
  private readonly arena = viewChild.required(VolleyArenaComponent);
  private readonly ball = viewChild.required(VolleyBallComponent);
  private readonly opponent = viewChild.required(VolleyOpponentComponent);
  private readonly ownPaddle = viewChild.required<VolleyPaddleComponent>('ownPaddle');
  private readonly rivalPaddle = viewChild.required<VolleyPaddleComponent>('rivalPaddle');

  constructor() {
    registerVolleyComponents();
    ensureArcadeModelTintComponent();
  }

  get scene(): AframeScene {
    return this.sceneRef().nativeElement;
  }

  ngAfterViewInit(): void {
    this.updateCamera();
  }

  /** Moves everything to the state of the game. `handY` is the height of the hand that holds the paddle. */
  sync(state: TablePongState, now: number, handY: number | null): void {
    this.ownPaddle().moveTo(state.p1X, state.p1Z);
    this.rivalPaddle().moveTo(state.p2X, state.p2Z);
    this.arena().update(this.scene, now);
    this.opponent().follow(state, now);
    this.ball().sync(state, now);
    this.syncTether(state, handY);
  }

  showShockwave(x: number, z: number, color: string, now: number): void {
    this.ball().showShockwave(x, z, color, now);
  }

  cheer(amount: number, isRivalPoint: boolean): void {
    this.arena().cheer(amount);
    this.opponent().feel(isRivalPoint ? 'joy' : 'grief');
  }

  @HostListener('window:resize')
  protected updateCamera(): void {
    const canvas = this.scene.canvas;
    const stage = this.stageRef().nativeElement;
    this.camera.set(
      tableCameraPose(
        canvas?.clientWidth || stage.clientWidth || window.innerWidth,
        canvas?.clientHeight || stage.clientHeight || (window.innerWidth <= 680 ? 230 : 470)
      )
    );
  }

  protected onTableLoaded(event: Event): void {
    matte(getThree(), (event.currentTarget as AframeEntity).getObject3D?.('mesh'));
  }

  protected onVrChange(inVr: boolean): void {
    fullscreenStage(this.scene, this.scene.closest<HTMLElement>('.court-card'));
    this.headset.set(inVr && isXrPresenting(this.scene));
    this.vrChange.emit(inVr);
  }

  protected onPointerDown(event: PointerEvent): void {
    const isShared = this.mode() === '2p' && !this.mp.role();
    this.pointers.press(event, isShared && (this.tableSpot(event, 0)?.z ?? 0) < 0);
    this.onPointerMove(event);
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.stats().paused() || this.stats().winner() || isXrPresenting(this.scene)) return;
    const isSecond = this.pointers.playerOf(event) === 'P2';
    // A finger covers what is under it, so the paddle of player 1 goes a little ahead of it.
    const target = this.tableSpot(event, event.pointerType === 'touch' && !isSecond ? FINGER_LIFT_PX : 0);
    if (target) (isSecond ? this.rivalAim : this.aim).emit(target);
  }

  protected onPointerLeave(event: PointerEvent): void {
    (this.pointers.release(event) === 'P2' ? this.rivalAim : this.aim).emit(null);
  }

  private tableSpot({ clientX, clientY }: PointerEvent, lift: number): { x: number; z: number } | null {
    // Measure the canvas, not the stage: in A-Frame's desktop fullscreen the canvas fills the
    // screen while the stage keeps its embedded size.
    const rect = (this.scene.canvas ?? this.stageRef().nativeElement).getBoundingClientRect();
    return projectPointerToTable(clientX, clientY - lift, rect, this.camera(), this.tableTopY());
  }

  /** Light from the paddle up to the hand, so the link between both reads clearly. */
  private syncTether(state: TablePongState, handY: number | null): void {
    const tether = this.tether().nativeElement.object3D;
    if (!tether) return;
    const length = (handY === null ? 0 : handY - this.tableTopY()) - PADDLE_GRIP_TOP;
    tether.visible = this.headset() && length > 0.04;
    if (!tether.visible) return;
    tether.position.set(state.p1X, PADDLE_GRIP_TOP + length / 2, state.p1Z);
    tether.scale.set(1, length, 1);
  }
}
