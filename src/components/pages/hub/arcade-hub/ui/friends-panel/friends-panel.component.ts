import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { isOwnRoom, roomTarget, shortRoomCode, visibleRooms } from '../../domain/hub-rules';
import type { GameInfo } from '../../../../../../shared/domain/game/game.types';
import type { MatchRoom } from '../../../../../../shared/domain/room/room.types';

@Component({
  selector: 'vrmg-friends-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: './friends-panel.component.html',
  styleUrl: './friends-panel.component.scss',
})
export class FriendsPanelComponent {
  readonly games = input.required<GameInfo[]>();
  readonly rooms = input.required<MatchRoom[]>();
  readonly handle = input.required<string>();
  readonly roomGameTitle = input.required<string>();
  readonly busy = input(false);
  readonly error = input<string | null>(null);

  readonly create = output<void>();
  readonly join = output<string>();
  readonly joinRoom = output<MatchRoom>();
  readonly closeRoom = output<string>();

  protected readonly code = signal('');
  protected readonly openRooms = computed(() => visibleRooms(this.rooms(), this.handle()));

  protected own(room: MatchRoom): boolean {
    return isOwnRoom(room, this.handle());
  }

  protected hostTarget(room: MatchRoom) {
    return roomTarget(room, 'host');
  }

  protected shortCode(room: MatchRoom): string {
    return shortRoomCode(room.id);
  }

  protected gameFor(room: MatchRoom): GameInfo | undefined {
    return this.games().find((game) => game.id === room.gameId);
  }

  protected statusText(room: MatchRoom): string {
    return room.status === 'PLAYING' ? `playing ${room.guestName ?? 'a rival'}` : 'waiting for a rival';
  }
}
