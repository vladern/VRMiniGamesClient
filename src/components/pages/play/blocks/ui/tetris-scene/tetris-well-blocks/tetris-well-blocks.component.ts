import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { TetrisSceneView } from '../../scene/tetris-scene.view';
import type { TetrisStats } from '../../tetris-stats';
import { VR_CELL } from '../../scene/tetris-scene.constants';

/** The lit columns where the piece lands and the guide beam. The cubes are in `scene/board/block-field.ts`. */
@Component({
  selector: 'a-entity[vrmgTetrisWellBlocks]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tetris-well-blocks.component.html',
})
export class TetrisWellBlocksComponent {
  readonly view = input.required<TetrisSceneView>();
  readonly stats = input.required<TetrisStats>();
  protected readonly guide = computed(() => this.view().guideBeam());
  protected readonly vrCell = VR_CELL;
}
