import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatchSession } from '../../../../../../../shared/application/match/match-session';
import type { TetrisOpponent } from '../../online/tetris-opponent';
import type { TetrisStats } from '../../tetris-stats';

/** Series score, own reaction and attack warnings over the board. */
@Component({
  selector: 'a-entity[vrmgTetrisWellMatch]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tetris-well-match.component.html',
})
export class TetrisWellMatchComponent {
  readonly stats = input.required<TetrisStats>();
  readonly opponent = input.required<TetrisOpponent>();
  protected readonly mp = inject(MatchSession);
}
