import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { GameInfo } from '../../../../../shared/domain/game/game';
import type { MatchRoom } from '../../../../../shared/domain/room/room';
import { IconComponent } from '../../../../shared/icon/icon.component';
import { isOwnRoom, roomTarget, shortRoomCode, visibleRooms } from '../domain/hub-rules';

@Component({
  selector: 'vrmg-friends-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div>
      <span class="vm-label versus">Versus</span>
      <h2>Play with a friend</h2>
      <p class="muted">Create a room and share the code, or type the code a friend sent you.</p>
    </div>

    <div class="actions">
      <div class="create">
        <span class="hint">{{ roomGameTitle() }}</span>
        <button type="button" class="vm-btn vm-btn--primary pink" [disabled]="busy()" (click)="create.emit()">
          <vrmg-icon name="plus" /> {{ busy() ? 'Creating room…' : 'Create room' }}
        </button>
      </div>
      <form class="vm-field join" [class.vm-field--error]="error()" (ngSubmit)="join.emit(code())">
        <label for="room-code">Have a code?</label>
        <div class="join-row">
          <input
            id="room-code"
            name="code"
            class="vm-input vm-input--code"
            placeholder="AB12"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            [(ngModel)]="code"
            [attr.aria-invalid]="error() ? true : null"
            [attr.aria-describedby]="error() ? 'room-error' : null"
          />
          <button type="submit" class="vm-btn vm-btn--secondary">Join</button>
        </div>
      </form>
    </div>
    @if (error(); as message) {
      <p id="room-error" class="vm-field__msg" role="alert">{{ message }}</p>
    }

    <div class="rooms">
      <h3 class="vm-label">Open rooms</h3>
      @if (openRooms().length) {
        <ul>
          @for (room of openRooms(); track room.id) {
            <li>
              @if (gameFor(room)?.coverImage; as cover) { <img [src]="cover" alt="" /> }
              <div class="who">
                <strong>{{ room.hostName }}</strong>
                <span>{{ gameFor(room)?.title ?? 'Cyber Volley' }} · {{ statusText(room) }}</span>
              </div>
              @if (room.status === 'WAITING') {
                <button
                  type="button"
                  class="vm-btn vm-btn--outline vm-btn--sm pink"
                  [attr.aria-label]="'Join ' + room.hostName + ', room ' + shortCode(room)"
                  (click)="joinRoom.emit(room)"
                >Join</button>
              }
              @if (own(room)) {
                <a
                  class="vm-btn vm-btn--secondary vm-btn--sm"
                  [routerLink]="hostTarget(room).path"
                  [queryParams]="hostTarget(room).queryParams"
                  [attr.aria-label]="'Enter your room ' + shortCode(room)"
                >Enter</a>
                <button
                  type="button"
                  class="vm-btn vm-btn--secondary vm-btn--icon"
                  [attr.aria-label]="'Close your room ' + shortCode(room)"
                  (click)="closeRoom.emit(room.id)"
                ><vrmg-icon name="close" /></button>
              }
            </li>
          }
        </ul>
      } @else {
        <p class="muted">Nobody is waiting right now. Create a room and invite someone.</p>
      }
    </div>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; gap: 20px; }
    .versus { color: var(--neon-pink); }
    h2 { margin: 6px 0 4px; font: 700 26px/30px var(--font-display); }
    h3 { margin: 0; }
    .muted { margin: 0; color: var(--text-muted); font-size: 15px; line-height: 22px; }
    .pink { --accent: var(--neon-pink); }
    .actions { display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-end; }
    .create { display: flex; flex-direction: column; gap: 6px; }
    .hint { font-size: 13px; font-weight: 600; color: var(--text-muted); }
    .join { flex: 1; min-width: 200px; }
    .join-row { display: flex; gap: 8px; }
    .join-row input { flex: 1; min-width: 0; }
    .vm-field__msg { margin: -8px 0 0; }
    .rooms { display: flex; flex-direction: column; gap: 8px; }
    ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; max-height: 300px; overflow-y: auto; }
    li { display: flex; align-items: center; gap: 12px; padding: 10px 12px 10px 10px; border-radius: var(--radius-md); background: rgba(255, 255, 255, .03); }
    li img { width: 64px; height: 36px; border-radius: 6px; object-fit: cover; flex: none; }
    .who { flex: 1; min-width: 0; }
    .who strong { display: block; font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .who span { display: block; color: var(--text-muted); font-size: 13px; }
    .vm-btn--sm { min-height: 44px; }
    @media (max-width: 680px) {
      .actions { flex-flow: column nowrap; align-items: stretch; }
      li { flex-wrap: wrap; }
    }
  `],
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
