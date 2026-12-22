import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { TetrisSceneView } from '../../scene/tetris-scene.view';
import type { TetrisStats } from '../../tetris-stats';
import { CRYSTAL_COLOR } from '../../../domain/tetris.constants';
import { VR_CELL } from '../../scene/tetris-scene.constants';

/** Locked blocks, falling piece, the lit columns where it lands and the guide beam. */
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
  protected readonly crystalMaterial = `color: ${CRYSTAL_COLOR}; emissive: #7fe3ff; emissiveIntensity: 0.55; flatShading: true; roughness: 0.15; metalness: 0.2`;
}
