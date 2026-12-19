import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, input } from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { TetrisSceneView } from '../../scene/tetris-scene.view';
import { HARD_DROP_SPARKS, VR_CELL, WELL_WIDTH } from '../../scene/tetris-scene.constants';

/** Hard drop beam and line clear explosion. */
@Component({
  selector: 'a-entity[vrmgTetrisWellEffects]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tetris-well-effects.component.html',
})
export class TetrisWellEffectsComponent {
  readonly view = input.required<TetrisSceneView>();
  protected readonly reducedMotion = prefersReducedMotion();
  protected readonly hardDropSparks = HARD_DROP_SPARKS;
  protected readonly width = WELL_WIDTH;
  protected readonly vrCell = VR_CELL;
}
