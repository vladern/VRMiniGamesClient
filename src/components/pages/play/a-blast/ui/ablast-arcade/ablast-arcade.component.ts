import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  computed,
  input,
  viewChild,
} from '@angular/core';
import type { AblastState } from '../../domain/ablast.types';
import { bossStatus } from '../boss-status';
import type { ScreenPoint } from '../input/aim.types';
import { PointerAimDirective } from '../input/pointer-aim.directive';
import { drawAblastFrame } from '../scene/ablast-canvas-renderer';
import { COURT_HEIGHT, COURT_WIDTH } from '../scene/ablast-canvas.constants';
import { createStarfield } from '../scene/ablast-starfield';

const STARS = 140;

/** The 2D arcade view, with the boss bar and the wave title over it. */
@Component({
  selector: 'vrmg-ablast-arcade',
  hostDirectives: [{ directive: PointerAimDirective, outputs: ['aimAt', 'fire', 'ceaseFire'] }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-arcade.component.html',
  styleUrl: './ablast-arcade.component.scss',
})
export class AblastArcadeComponent {
  readonly state = input.required<AblastState>();

  protected readonly width = COURT_WIDTH;
  protected readonly height = COURT_HEIGHT;
  protected readonly boss = computed(() => bossStatus(this.state().enemies));
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly stars = createStarfield(STARS, COURT_WIDTH, COURT_HEIGHT);

  draw(state: AblastState, reticle: ScreenPoint, locked: boolean, turn: number): void {
    const context = this.canvas().nativeElement.getContext('2d');
    if (!context) return;
    const crosshair = { x: (reticle.x / 100) * COURT_WIDTH, y: (reticle.y / 100) * COURT_HEIGHT, locked };
    drawAblastFrame(context, state, this.stars, crosshair, turn);
  }
}
