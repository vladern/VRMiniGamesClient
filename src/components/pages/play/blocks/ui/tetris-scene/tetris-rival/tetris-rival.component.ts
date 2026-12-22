import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatchSession } from '../../../../../../../shared/application/match/match-session';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { TetrisOpponent } from '../../online/tetris-opponent';
import { VR_CELL, WELL_HEIGHT, WELL_WIDTH } from '../../scene/tetris-scene.constants';

/** Avatar and live board of the rival, shown on the left in an online match. */
@Component({
  selector: 'a-entity[vrmgTetrisRival]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tetris-rival.component.html',
})
export class TetrisRivalComponent {
  readonly opponent = input.required<TetrisOpponent>();
  readonly showName = input(true);
  protected readonly mp = inject(MatchSession);
  protected readonly color = computed(() => (this.opponent().danger() ? '#ff3355' : '#ff2e97'));
  protected readonly reducedMotion = prefersReducedMotion();
  protected readonly width = WELL_WIDTH;
  protected readonly height = WELL_HEIGHT;
  protected readonly vrCell = VR_CELL;
}
