import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { MatchSession } from '../../../../shared/application/match/match-session';
import { releaseFocus } from '../../../../shared/utils/dom-events';
import { StageOverlayComponent } from '../../stage-overlay/stage-overlay.component';
import type { InviteLink } from '../invite-link';

/** Covers the game while the room waits for a rival or after it expired. */
@Component({
  selector: 'vrmg-room-overlay',
  imports: [StageOverlayComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './room-overlay.component.html',
})
export class RoomOverlayComponent {
  readonly accent = input<'cyan' | 'pink'>('cyan');
  readonly eyebrow = input.required<string>();
  /** They play on the same side: a friend instead of a rival. */
  readonly isCoop = input(false);
  readonly invite = input.required<InviteLink>();
  readonly hostRoom = output<void>();
  readonly leaveRoom = output<void>();

  protected readonly mp = inject(MatchSession);

  protected copy(event: Event): void {
    releaseFocus(event);
    void this.invite().copy();
  }
}
