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
import { createStarfield } from '../scene/ablast-starfield';

const WIDTH = 760;
const HEIGHT = 460;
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

  protected readonly width = WIDTH;
  protected readonly height = HEIGHT;
  protected readonly boss = computed(() => bossStatus(this.state().enemies));
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly stars = createStarfield(STARS, WIDTH, HEIGHT);

  draw(state: AblastState, reticle: ScreenPoint, locked: boolean): void {
    const context = this.canvas().nativeElement.getContext('2d');
    if (!context) return;
    drawAblastFrame(context, state, this.stars, {
      x: (reticle.x / 100) * WIDTH,
      y: (reticle.y / 100) * HEIGHT,
      locked,
    });
  }
}
