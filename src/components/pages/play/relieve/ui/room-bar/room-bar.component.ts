import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { InviteLink } from '../../../../../shared/online-room/invite-link';
import type { HatName, PersonName } from '../../domain/company/company.types';
import { HATS } from '../../domain/company/hats';
import { PEOPLE } from '../../domain/company/people';
import { RelieveSession } from '../session/relieve-session';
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
  protected readonly session = inject(RelieveSession);
  protected readonly characters = PEOPLE;
  protected readonly hats = HATS;
  /** Why the microphone doesn't work. */
  private readonly problem = signal('');
  protected readonly invite = new InviteLink('/play/volt-cinema', () => this.party.code() || null);
  protected readonly people = computed(() => {
    if (this.party.role() === 'guest') return `In the room: ${this.party.names().join(', ')}`;
    const people = this.party.people().map(({ name, isReady, share }) => `${name}${isReady ? '' : share < 1 ? ` (${Math.floor(share * 100)} %)` : ' (getting ready)'}`);
    return people.length > 0 ? `With you: ${people.join(', ')}` : 'Nobody has come in yet. Send them the link or the code.';
  });
  protected readonly news = computed(() => {
    if (this.problem()) return this.problem();
    if (this.party.role() === 'host') return this.party.notice();
    if (this.party.film()) return '';
    return this.party.share() > 0 ? `Getting the video: ${Math.floor(this.party.share() * 100)} %` : 'Waiting for the host to choose a video…';
  });

  protected toggleMic(): void {
    this.problem.set('');
    this.party.toggleMic().catch((error: Error) => this.problem.set(error.message));
  }

  protected become({ target }: Event): void {
    this.session.setPerson((target as HTMLSelectElement).value as PersonName);
  }

  protected wear({ target }: Event): void {
    this.session.setHat((target as HTMLSelectElement).value as HatName);
  }
}
