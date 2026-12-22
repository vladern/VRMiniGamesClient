import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { RoomCreator } from '../../../../../../shared/application/rooms/room-creator';
import { playTarget, roomTarget } from '../../domain/hub-rules';
import type { PlayModeId } from '../../domain/hub-catalog.types';
import type { PlayTarget } from '../../domain/hub-rules.types';

/** Takes the player from the page that provides it to a game, creating a room first for online matches. */
@Injectable()
export class GameLauncher {
  private readonly roomCreator = inject(RoomCreator);
  private readonly router = inject(Router);
  private destroyed = false;

  readonly creatingRoom = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
  }

  async start(gameId: string, mode: PlayModeId): Promise<void> {
    if (mode === 'online') {
      await this.createRoom(gameId);
    } else {
      await this.open(playTarget(gameId, mode));
    }
  }

  async createRoom(gameId: string): Promise<void> {
    if (this.creatingRoom()) return;
    this.creatingRoom.set(true);
    try {
      const room = await this.roomCreator.run(gameId);
      // The player may have left the page while the server answered.
      if (!this.destroyed) await this.open(roomTarget(room, 'host'));
    } finally {
      this.creatingRoom.set(false);
    }
  }

  async open(target: PlayTarget): Promise<void> {
    await this.router.navigate([target.path], { queryParams: target.queryParams });
  }
}
