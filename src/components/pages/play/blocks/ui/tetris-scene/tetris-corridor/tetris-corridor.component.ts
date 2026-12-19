import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component } from '@angular/core';
import { CORRIDOR_PILLARS, WELL_WIDTH } from '../../scene/tetris-scene.constants';

/** Floor, horizon, pillars and the dais under the board. */
@Component({
  selector: 'a-entity[vrmgTetrisCorridor]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tetris-corridor.component.html',
})
export class TetrisCorridorComponent {
  protected readonly corridorPillars = CORRIDOR_PILLARS;
  protected readonly width = WELL_WIDTH;
}
