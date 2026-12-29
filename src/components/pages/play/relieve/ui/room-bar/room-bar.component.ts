import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { InviteLink } from '../../../../../shared/online-room/invite-link';
import { WatchParty } from '../session/watch-party';

/** The room several people are in: its code, who is there and how far each one is. */
@Component({
  selector: 'vrmg-relieve-room-bar',
  templateUrl: './room-bar.component.html',
  styleUrl: './room-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomBarComponent {
  protected readonly party = inject(WatchParty);
  protected readonly invite = new InviteLink('/play/relieve', () => this.party.code() || null);
  protected readonly people = computed(() => {
    if (this.party.role() === 'guest') return `In the room: ${this.party.names().join(', ')}`;
    const people = this.party.people().map(({ name, isReady, share }) => `${name}${isReady ? '' : share < 1 ? ` (${Math.floor(share * 100)} %)` : ' (getting ready)'}`);
    return people.length > 0 ? `With you: ${people.join(', ')}` : 'Nobody has come in yet. Send them the link or the code.';
  });
  protected readonly news = computed(() => {
    if (this.party.role() === 'host') return this.party.notice();
    if (this.party.film()) return '';
    return this.party.share() > 0 ? `Getting the video: ${Math.floor(this.party.share() * 100)} %` : 'Waiting for the host to choose a video…';
  });
}
