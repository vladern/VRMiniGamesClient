import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatchSession } from '../../../../shared/application/match/match-session';
import { releaseFocus } from '../../../../shared/utils/dom-events';
import type { InviteLink } from '../invite-link';

/** Bar over a game to create, join and leave an online room. */
@Component({
  selector: 'vrmg-online-room-bar',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './online-room-bar.component.html',
  styleUrl: './online-room-bar.component.scss',
  host: { class: 'card mono', '[class.pink-title]': "accent() === 'pink'" },
})
export class OnlineRoomBarComponent {
  readonly accent = input<'cyan' | 'pink'>('cyan');
  readonly heading = input.required<string>();
  readonly hostLabel = input.required<string>();
  readonly leaveLabel = input.required<string>();
  /** They play on the same side: a friend instead of a rival, and no series. */
  readonly isCoop = input(false);
  /** Shown next to the rival's name, such as their points. */
  readonly rivalNote = input('');
  readonly invite = input.required<InviteLink>();
  readonly hostRoom = output<void>();
  readonly joinRoom = output<string>();
  readonly leaveRoom = output<void>();

  protected readonly mp = inject(MatchSession);
  protected readonly code = signal('');

  protected host(event: Event): void {
    releaseFocus(event);
    this.hostRoom.emit();
  }

  protected join(event: Event): void {
    releaseFocus(event);
    this.joinRoom.emit(this.code());
  }

  protected copy(event: Event): void {
    releaseFocus(event);
    void this.invite().copy();
  }

  protected leave(event: Event): void {
    releaseFocus(event);
    this.code.set('');
    this.leaveRoom.emit();
  }
}
