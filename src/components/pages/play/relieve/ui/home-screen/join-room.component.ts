import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { WatchParty } from '../session/watch-party';

/** For who has the code of a room, or came through its link. */
@Component({
  selector: 'vrmg-relieve-join-room',
  templateUrl: './join-room.component.html',
  styleUrl: './join-room.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JoinRoomComponent {
  protected readonly party = inject(WatchParty);
  /** From the link of the invitation. */
  protected readonly invited = inject(ActivatedRoute).snapshot.queryParamMap.get('room')?.replace(/^ROOM-/i, '') ?? '';

  protected onJoin(event: Event, code: string): void {
    event.preventDefault();
    void this.party.join(code);
  }
}
