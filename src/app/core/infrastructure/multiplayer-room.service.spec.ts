import { Injector, runInInjectionContext } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { GraphqlGateway } from './graphql.gateway';
import { MultiplayerRoomService } from './multiplayer-room.service';

class MockBroadcastChannel {
  private static readonly peers = new Map<string, Set<MockBroadcastChannel>>();
  onmessage: ((ev: MessageEvent<unknown>) => void) | null = null;

  constructor(readonly name: string) {
    const set = MockBroadcastChannel.peers.get(name) ?? new Set<MockBroadcastChannel>();
    set.add(this);
    MockBroadcastChannel.peers.set(name, set);
  }

  postMessage(data: unknown): void {
    const set = MockBroadcastChannel.peers.get(this.name);
    if (!set) return;
    for (const peer of set) {
      if (peer !== this && peer.onmessage) {
        peer.onmessage({ data } as MessageEvent<unknown>);
      }
    }
  }

  close(): void {
    MockBroadcastChannel.peers.get(this.name)?.delete(this);
  }
}

describe('MultiplayerRoomService', () => {
  it('syncs host and guest state over BroadcastChannel and cleans up on leave', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);
    try {
      const hostGw = new GraphqlGateway();
      hostGw.playerName.set('HostAlice');
      const hostInjector = Injector.create({
        providers: [{ provide: GraphqlGateway, useValue: hostGw }],
      });
      const hostService = runInInjectionContext(hostInjector, () => new MultiplayerRoomService());

      const guestGw = new GraphqlGateway();
      guestGw.playerName.set('GuestBob');
      const guestInjector = Injector.create({
        providers: [{ provide: GraphqlGateway, useValue: guestGw }],
      });
      const guestService = runInInjectionContext(guestInjector, () => new MultiplayerRoomService());

      const room = await hostService.hostMatch('neon-tetris');
      expect(hostService.status()).toBe('waiting');
      expect(hostService.role()).toBe('host');

      await guestService.attachRoom(room.id, 'neon-tetris', 'guest');
      expect(hostService.status()).toBe('connected');
      expect(hostService.guestName()).toBe('GuestBob');
      expect(hostService.transport()).toBe('local-tab');

      hostService.sendState({ score: 300, lines: 2, garbageSent: 1 }, 300, false);
      expect(guestService.opponentState()).toEqual({ score: 300, lines: 2, garbageSent: 1 });

      guestService.sendState({ score: 150, lines: 1, garbageSent: 0 }, 150, false);
      expect(hostService.opponentState()).toEqual({ score: 150, lines: 1, garbageSent: 0 });

      guestService.leave();
      expect(guestService.status()).toBe('idle');
      expect(hostService.status()).toBe('waiting');

      hostService.leave();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
