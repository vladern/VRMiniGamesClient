import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component } from '@angular/core';
import { WELL_HEIGHT, WELL_WIDTH } from '../../scene/tetris-scene.constants';

/** Walls and neon rails of the board. */
@Component({
  selector: 'a-entity[vrmgTetrisWellFrame]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tetris-well-frame.component.html',
})
export class TetrisWellFrameComponent {
  protected readonly width = WELL_WIDTH;
  protected readonly height = WELL_HEIGHT;
}
