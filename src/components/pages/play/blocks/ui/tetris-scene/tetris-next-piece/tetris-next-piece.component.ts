import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, input } from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { TetrisSceneView } from '../../scene/tetris-scene.view';
import { WELL_HEIGHT } from '../../scene/tetris-scene.constants';

/** Pedestal with the next piece as a hologram. */
@Component({
  selector: 'a-entity[vrmgTetrisNextPiece]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.animation]': 'hover' },
  templateUrl: './tetris-next-piece.component.html',
})
export class TetrisNextPieceComponent {
  readonly view = input.required<TetrisSceneView>();
  protected readonly reducedMotion = prefersReducedMotion();
  protected readonly height = WELL_HEIGHT;
  protected readonly hover = this.reducedMotion
    ? null
    : 'property: position; from: 1.85 1.83 -3.95; to: 1.85 1.95 -3.95; dir: alternate; loop: true; dur: 2400; easing: easeInOutSine';
}
