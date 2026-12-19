import { Injector, runInInjectionContext } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchRoom } from '../../../legacy/models';
import { GraphqlGateway } from '../../../legacy/graphql.gateway';
import { MultiplayerRoomService, ROOM_GONE_AFTER_MS, ROOM_KEEP_ALIVE_MS } from './match-session';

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

  it('joins via short code or BroadcastChannel ping/join-ack even when guest gateway lacks the room', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);
    try {
      const hostGw = new GraphqlGateway();
      hostGw.playerName.set('HostOne');
      const hostInjector = Injector.create({
        providers: [{ provide: GraphqlGateway, useValue: hostGw }],
      });
      const hostService = runInInjectionContext(hostInjector, () => new MultiplayerRoomService());

      const guestGw = new GraphqlGateway();
      guestGw.playerName.set('GuestTwo');
      const guestInjector = Injector.create({
        providers: [{ provide: GraphqlGateway, useValue: guestGw }],
      });
      const guestService = runInInjectionContext(guestInjector, () => new MultiplayerRoomService());

      const room = await hostService.hostMatch('cyber-pong');
      const joined = await guestService.joinMatch(room.id, 'cyber-pong');
      expect(joined).not.toBeNull();
      expect(guestService.status()).toBe('connected');
      expect(guestService.transport()).toBe('local-tab');
      expect(hostService.status()).toBe('connected');

      // Short code normalization (without ROOM- prefix) on ping fallback when GraphQL rejects
      const shortRoom = 'AB12';
      await hostService.attachRoom(`ROOM-${shortRoom}`, 'neon-tetris', 'host');
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ errors: [{ message: 'Room not found: ROOM-AB12' }] }),
        })
      );
      const probed = await guestService.joinMatch(shortRoom, 'neon-tetris');
      expect(probed?.id).toBe('ROOM-AB12');
      expect(guestService.status()).toBe('connected');
      expect(guestService.hostName()).toBe('HostOne');

      guestService.leave();
      hostService.leave();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('delivers chat/emotes with floating reactions and synchronizes rematch rounds across peers', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);
    try {
      const hostGw = new GraphqlGateway();
      hostGw.playerName.set('Alice');
      const hostService = runInInjectionContext(
        Injector.create({ providers: [{ provide: GraphqlGateway, useValue: hostGw }] }),
        () => new MultiplayerRoomService()
      );

      const guestGw = new GraphqlGateway();
      guestGw.playerName.set('Bob');
      const guestService = runInInjectionContext(
        Injector.create({ providers: [{ provide: GraphqlGateway, useValue: guestGw }] }),
        () => new MultiplayerRoomService()
      );

      const room = await hostService.hostMatch('neon-tetris');
      await guestService.joinMatch(room.id, 'neon-tetris');

      expect(hostService.sendChat('  Ready for a chill round?  ')).toBe(true);
      expect(hostService.sendChat('   ')).toBe(false);
      expect(hostService.messages()).toHaveLength(1);
      expect(guestService.messages()).toHaveLength(1);
      expect(guestService.opponentReaction()?.text).toBe('Ready for a chill round?');
      expect(hostService.myReaction()?.text).toBe('Ready for a chill round?');

      expect(guestService.sendEmote('👋 Hi!')).toBe(true);
      expect(hostService.messages()).toHaveLength(2);
      expect(hostService.opponentReaction()?.kind).toBe('emote');
      expect(hostService.opponentReaction()?.text).toBe('👋 Hi!');

      hostService.recordRoundWin('host');
      expect(hostService.myWins()).toBe(1);
      expect(hostService.opponentWins()).toBe(0);

      hostService.requestRematch();
      expect(hostService.rematchRequestedBy()).toBe('host');
      expect(guestService.rematchRequestedBy()).toBe('host');
      expect(hostService.rematchRound()).toBe(0);

      guestService.requestRematch();
      expect(guestService.rematchRound()).toBe(1);
      expect(hostService.rematchRound()).toBe(1);
      expect(hostService.rematchRequestedBy()).toBeNull();
      expect(guestService.rematchRequestedBy()).toBeNull();
      expect(hostService.status()).toBe('connected');

      guestService.leave();
      hostService.leave();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('waiting room keep-alive and expiry', () => {
  const room = (guestName: string | null = null) =>
    ({ id: 'ROOM-AB12', gameId: 'neon-tetris', hostName: 'Alice', guestName, status: guestName ? 'PLAYING' : 'WAITING' }) as MatchRoom;

  function setup() {
    const gateway = {
      playerName: () => 'Alice',
      createRoom: vi.fn(async () => room()),
      fetchRoom: vi.fn(async (): Promise<MatchRoom | null | undefined> => room()),
      syncRoomState: vi.fn(async () => null),
      postRoomSignal: vi.fn(async () => null),
    };
    const service = runInInjectionContext(
      Injector.create({ providers: [{ provide: GraphqlGateway, useValue: gateway }] }),
      () => new MultiplayerRoomService()
    );
    return { gateway, service };
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('BroadcastChannel', undefined);
    vi.stubGlobal('RTCPeerConnection', undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('pings about once a minute while the host waits, without changing the room status', async () => {
    const { gateway, service } = setup();
    await service.hostMatch('neon-tetris');
    await vi.advanceTimersByTimeAsync(ROOM_KEEP_ALIVE_MS * 3);
    expect(gateway.syncRoomState).toHaveBeenCalledTimes(3);
    expect(gateway.syncRoomState).toHaveBeenLastCalledWith('ROOM-AB12', 'host', expect.any(String), undefined, undefined);
    service.leave();
  });

  it('stops pinging once the match starts', async () => {
    const { gateway, service } = setup();
    await service.hostMatch('neon-tetris');
    gateway.fetchRoom.mockResolvedValue(room('Bob'));
    await vi.advanceTimersByTimeAsync(ROOM_KEEP_ALIVE_MS * 3);
    expect(service.status()).toBe('connected');
    expect(gateway.syncRoomState).not.toHaveBeenCalled();
    service.leave();
  });

  it('stops pinging after leaving', async () => {
    const { gateway, service } = setup();
    await service.hostMatch('neon-tetris');
    service.leave();
    await vi.advanceTimersByTimeAsync(ROOM_KEEP_ALIVE_MS * 3);
    expect(gateway.syncRoomState).not.toHaveBeenCalled();
  });

  it('reports an expired room only after it stays missing, and a new room clears it', async () => {
    const { gateway, service } = setup();
    await service.hostMatch('neon-tetris');
    gateway.fetchRoom.mockResolvedValue(null);
    await vi.advanceTimersByTimeAsync(ROOM_GONE_AFTER_MS - 1000);
    expect(service.roomExpired()).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(service.roomExpired()).toBe(true);

    gateway.fetchRoom.mockResolvedValue(room());
    await service.hostMatch('neon-tetris');
    expect(service.roomExpired()).toBe(false);
    expect(service.status()).toBe('waiting');
    service.leave();
  });

  it('recovers from short misses and ignores an unreachable server', async () => {
    const { gateway, service } = setup();
    await service.hostMatch('neon-tetris');
    gateway.fetchRoom.mockResolvedValue(null);
    await vi.advanceTimersByTimeAsync(ROOM_GONE_AFTER_MS / 2);
    gateway.fetchRoom.mockResolvedValue(room());
    await vi.advanceTimersByTimeAsync(1000);
    gateway.fetchRoom.mockResolvedValue(null);
    await vi.advanceTimersByTimeAsync(ROOM_GONE_AFTER_MS / 2 + 1000);
    expect(service.roomExpired()).toBe(false);

    gateway.fetchRoom.mockResolvedValue(undefined);
    await vi.advanceTimersByTimeAsync(ROOM_GONE_AFTER_MS * 3);
    expect(service.roomExpired()).toBe(false);
    service.leave();
  });
});
