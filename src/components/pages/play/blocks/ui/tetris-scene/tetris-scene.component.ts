import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  HostListener,
  type OnDestroy,
  type ElementRef,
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
import type { TetrisState } from '../../domain/tetris.types';
import { isXrPresenting } from '../../../../../shared/aframe/xr-presenting';
import { getThree } from '../../../../../shared/aframe/three-global';
import type { BeamHand, Holder } from '../input/beam-grab.types';
import { BoardPointerDirective } from '../input/board-pointer.directive';
import type { TetrisOpponent } from '../online/tetris-opponent';
import { BlocksStage } from '../scene/blocks-stage';
import { boardAim } from '../scene/board-aim';
import { currentScreen, sceneLayout } from '../scene/tetris-scene-layout';
import { registerTetrisComponents } from '../scene/aframe-components/register-tetris-components';
import { LaserHands } from '../scene/laser-hands';
import { WELL_Y, WELL_Z } from '../scene/tetris-scene.constants';
import type { TetrisSceneView } from '../scene/tetris-scene.view';
import type { TetrisStats } from '../tetris-stats';
import { TetrisNextPieceComponent } from './tetris-next-piece/tetris-next-piece.component';
import { TetrisRivalComponent } from './tetris-rival/tetris-rival.component';
import { TetrisTelemetryComponent } from './tetris-telemetry/tetris-telemetry.component';
import { TetrisWellBlocksComponent } from './tetris-well-blocks/tetris-well-blocks.component';
import { TetrisWellEffectsComponent } from './tetris-well-effects/tetris-well-effects.component';
import { TetrisWellFrameComponent } from './tetris-well-frame/tetris-well-frame.component';
import { TetrisWellMatchComponent } from './tetris-well-match/tetris-well-match.component';

/** The VR cockpit: corridor, board, next piece and rival board. */
@Component({
  selector: 'vrmg-tetris-scene',
  imports: [
    TetrisNextPieceComponent,
    TetrisRivalComponent,
    TetrisTelemetryComponent,
    TetrisWellBlocksComponent,
    TetrisWellEffectsComponent,
    TetrisWellFrameComponent,
    TetrisWellMatchComponent,
  ],
  hostDirectives: [{ directive: BoardPointerDirective, outputs: ['turnPiece'] }],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tetris-scene.component.html',
  styleUrl: './tetris-scene.component.scss',
})
export class TetrisSceneComponent implements OnDestroy {
  readonly view = input.required<TetrisSceneView>();
  readonly stats = input.required<TetrisStats>();
  readonly opponent = input.required<TetrisOpponent>();
  readonly vrChange = output<boolean>();

  protected readonly wellY = WELL_Y;
  protected readonly wellZ = WELL_Z;
  protected readonly mp = inject(MatchSession);
  /** Only while a headset is presenting. */
  protected readonly inVr = signal(false);
  private readonly board = inject(BoardPointerDirective);
  private readonly screen = signal(currentScreen());
  protected readonly layout = computed(() => sceneLayout(this.inVr() ? 'desktop' : this.screen()));

  private readonly sceneRef = viewChild.required<ElementRef<AframeScene>>('vrScene');
  private readonly laserLeft = viewChild<ElementRef<AframeEntity>>('vrLaserLeft');
  private readonly laserRight = viewChild<ElementRef<AframeEntity>>('vrLaserRight');
  private readonly frame = viewChild(TetrisWellFrameComponent);
  readonly hands = new LaserHands(() => ({
    left: this.laserLeft()?.nativeElement,
    right: this.laserRight()?.nativeElement,
  }));

  private readonly stage = new BlocksStage();

  constructor() {
    registerTetrisComponents();
    ensureArcadeModelTintComponent();
  }

  get scene(): AframeScene {
    return this.sceneRef().nativeElement;
  }

  @HostListener('window:resize')
  onResize(): void {
    this.screen.set(currentScreen());
  }

  get isInVr(): boolean {
    return this.inVr();
  }

  /** What can hold the piece: the controllers, or the mouse or a finger on a flat screen. */
  holders(): BeamHand[] {
    return this.inVr() ? this.hands.read() : [this.pointerHand()];
  }

  ngOnDestroy(): void {
    this.stage.dispose();
  }

  /** Draws a frame: the cubes, the lights of the rails, and the beam between a hand and the middle of the piece. */
  draw(nowMs: number, state: TetrisState, glow: number, holder: Holder | null, piece: { x: number; y: number } | null): void {
    this.frame()?.light(state.level, glow);
    this.stage.update(this.scene, state, glow, nowMs);
    const world = (this.scene as AframeEntity).object3D;
    if (world) this.hands.draw(world, holder, piece);
  }

  private pointerHand(): BeamHand {
    const spot = this.board.pointer.held;
    const three = getThree();
    const { camera, canvas } = this.scene;
    if (!spot || !three || !camera || !canvas) return { hand: 'pointer', isPressed: false, isOnButton: false, aim: null };
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const eye = camera.getWorldPosition(new three.Vector3());
    const x = ((spot.x - left) / width) * 2 - 1;
    const y = 1 - ((spot.y - top) / height) * 2;
    const direction = new three.Vector3(x, y, 0.5).unproject(camera).sub(eye).normalize();
    return { hand: 'pointer', isPressed: true, isOnButton: false, aim: boardAim(eye, direction) };
  }

  /** Without a headset, the same button of A-Frame fills the screen. */
  protected onVrChange(inVr: boolean): void {
    fullscreenStage(this.scene, this.scene.closest<HTMLElement>('.stage-card'));
    this.inVr.set(inVr && isXrPresenting(this.scene));
    this.vrChange.emit(inVr);
  }
}
