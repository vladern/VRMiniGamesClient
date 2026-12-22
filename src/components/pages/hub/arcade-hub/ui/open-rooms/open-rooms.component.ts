import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { isOwnRoom, roomTarget, shortRoomCode, visibleRooms } from '../../domain/hub-rules';
import type { GameInfo } from '../../../../../../shared/domain/game/game.types';
import type { MatchRoom } from '../../../../../../shared/domain/room/room.types';

/** Rooms waiting for a rival, and the player's own. */
@Component({
  selector: 'vrmg-open-rooms',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  templateUrl: './open-rooms.component.html',
  styleUrl: './open-rooms.component.scss',
})
export class OpenRoomsComponent {
  readonly games = input.required<GameInfo[]>();
  readonly rooms = input.required<MatchRoom[]>();
  readonly handle = input.required<string>();

  readonly joinRoom = output<MatchRoom>();
  readonly closeRoom = output<string>();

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
