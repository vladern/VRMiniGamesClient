import { ChangeDetectionStrategy, Component, OnDestroy, afterNextRender, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ArcadeState } from '../../../../../../shared/application/arcade-state';
import { OverviewSynchronizer } from '../../../../../../shared/application/overview/overview-synchronizer';
import { RoomCloser } from '../../../../../../shared/application/rooms/room-closer';
import { RoomJoiner } from '../../../../../../shared/application/rooms/room-joiner';
import { DEFAULT_GAMES } from '../../../../../../shared/domain/game/game-catalog';
import { GUEST_HANDLE } from '../../../../../../shared/domain/player/player';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { PageMeta } from '../../../../../shared/page-meta/page-meta';
import { filterGamesByDevice, findMeta, findMetaBySlug, roomErrorMessage, roomGameFor, roomTarget } from '../../domain/hub-rules';
import { GameLauncher } from '../game-launcher/game-launcher';
import { OfflineNoticeComponent } from '../offline-notice/offline-notice.component';
import { OpenRoomsComponent } from '../open-rooms/open-rooms.component';

const ROOM_POLL_MS = 5000;

/** Online matches: create a room, join one by code or pick an open one. */
@Component({
  selector: 'vrmg-friends-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IconComponent, OfflineNoticeComponent, OpenRoomsComponent],
  templateUrl: './friends-page.component.html',
  styleUrl: './friends-page.component.scss',
  providers: [GameLauncher],
})
export class FriendsPageComponent implements OnDestroy {
  protected readonly state = inject(ArcadeState);
  protected readonly roomCloser = inject(RoomCloser);
  protected readonly launcher = inject(GameLauncher);
  private readonly overviewSynchronizer = inject(OverviewSynchronizer);
  private readonly roomJoiner = inject(RoomJoiner);
  private destroyed = false;
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly roomGames = filterGamesByDevice(DEFAULT_GAMES, 'all')
    .map((game) => ({ game, meta: findMeta(game.id)! }))
    .filter(({ meta }) => meta.supportsRooms);
  /** `?game=` names the game the player came from. */
  protected readonly gameId = signal(
    roomGameFor(findMetaBySlug(inject(ActivatedRoute).snapshot.queryParamMap.get('game'))?.id ?? 'neon-tetris')
  );
  protected readonly code = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly handle = computed(() => this.state.playerName().trim() || GUEST_HANDLE);

  constructor() {
    inject(PageMeta).set({
      title: 'Play with friends online · VR MiniGames',
      description:
        'Create a room, share its code and play Cyber Blocks or Cyber Volley against a friend, in VR, on PC or on a phone. Free, nothing to install.',
      path: '/friends',
      image: '/og-image.jpg',
    });
    // Only in the browser: rooms are live data, and polling would never let the prerender finish.
    afterNextRender(() => void this.watchRooms());
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  protected createRoom(): void {
    this.error.set(null);
    void this.launcher.createRoom(this.gameId());
  }

  protected async join(input: string): Promise<void> {
    const code = input.trim().toUpperCase();
    if (!code) {
      this.error.set(roomErrorMessage(null, '', false));
      return;
    }
    this.error.set(null);
    const joined = await this.roomJoiner.run(code);
    if (this.destroyed) return;
    if (!joined) {
      this.error.set(roomErrorMessage(this.state.lastRoomError(), code, this.state.serverStatus() === 'offline'));
      return;
    }
    await this.launcher.open(roomTarget(joined, 'guest'));
  }

  private async watchRooms(): Promise<void> {
    await this.overviewSynchronizer.run();
    if (!this.destroyed) this.pollTimer = setInterval(() => void this.overviewSynchronizer.run(), ROOM_POLL_MS);
  }
}
