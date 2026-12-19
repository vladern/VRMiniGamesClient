import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatchSession } from '../../../../shared/application/match/match-session';
import { releaseFocus } from '../../../../shared/utils/dom-events';

/** Asks the rival for another round, or accepts theirs. */
@Component({
  selector: 'vrmg-rematch-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rematch-button.component.html',
  styleUrl: './rematch-button.component.scss',
})
export class RematchButtonComponent {
  protected readonly mp = inject(MatchSession);

  protected request(event: Event): void {
    releaseFocus(event);
    this.mp.requestRematch();
  }
}
