import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createArcadeContainer } from '../../../app/composition-root';
import type { PeerLinkEvents } from '../../domain/ports/peer-links.port';
import { angularReactivity } from '../../infrastructure/reactivity/angular-reactivity';
import { ArcadeState } from '../arcade-state';
import { MatchSession } from './match-session';
import { ROOM_GONE_AFTER_MS, ROOM_KEEP_ALIVE_MS } from './match-session.constants';
import type { MatchRoom } from '../../domain/room/room.types';

/** A browser with its own state, joined to the others only through the stubbed channels. */
function arcadeFor(name: string) {
  const arcade = createArcadeContainer();
  arcade.state.playerName.set(name);
  return arcade.matchSession;
}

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

describe('MatchSession', () => {
  it('syncs host and guest state over BroadcastChannel and cleans up on leave', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);
    try {
      const hostService = arcadeFor('HostAlice');

      const guestService = arcadeFor('GuestBob');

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
      const hostService = arcadeFor('HostOne');

      const guestService = arcadeFor('GuestTwo');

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
      const hostService = arcadeFor('Alice');

      const guestService = arcadeFor('Bob');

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
    const state = new ArcadeState(angularReactivity, null);
    state.playerName.set('Alice');
    const gateway = {
      createRoom: vi.fn(async () => room()),
      fetchRoom: vi.fn(async (): Promise<MatchRoom | null | undefined> => room()),
      syncRoomState: vi.fn(async () => null),
      postRoomSignal: vi.fn(async () => null),
    };
    const peerLink = {
      createOffer: vi.fn(async () => 'offer'),
      answerOffer: vi.fn(async () => 'answer'),
      acceptAnswer: vi.fn(async () => undefined),
      send: vi.fn(),
      close: vi.fn(),
    };
    const peer = { link: peerLink, events: null as PeerLinkEvents | null, supported: false };
    const service = new MatchSession({
      reactivity: angularReactivity,
      state,
      roomCreator: { run: gateway.createRoom },
      roomJoiner: { run: async () => room('Bob') },
      roomFinder: { run: async () => room(), fetch: gateway.fetchRoom },
      roomSynchronizer: { syncState: gateway.syncRoomState, postSignal: gateway.postRoomSignal },
      tabChannels: { open: () => null },
      peerLinks: {
        isSupported: () => peer.supported,
        create: (events) => {
          peer.events = events;
          return peerLink;
        },
      },
    });
    return { gateway, service, peer };
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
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

  it('opens the direct link with the signals swapped through the room, and falls back to the server when it drops', async () => {
    const { gateway, service, peer } = setup();
    peer.supported = true;
    await service.hostMatch('cyber-pong');
    await vi.advanceTimersByTimeAsync(0);
    expect(gateway.postRoomSignal).toHaveBeenCalledWith('ROOM-AB12', 'host', 'offer');

    gateway.fetchRoom.mockResolvedValue({ ...room('Bob'), guestSignal: 'answer' });
    await vi.advanceTimersByTimeAsync(300);
    expect(peer.link.acceptAnswer).toHaveBeenCalledExactlyOnceWith('answer');

    peer.events!.onOpen();
    expect(service.transport()).toBe('webrtc');
    service.sendState({ ballX: 1 });
    expect(peer.link.send).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'state', payload: { ballX: 1 } }));
    peer.events!.onPacket({ kind: 'state', senderRole: 'guest', payload: { guestX: 2 } });
    expect(service.opponentState()).toEqual({ guestX: 2 });

    peer.events!.onClose();
    expect(service.transport()).toBe('graphql');
    service.leave();
    expect(peer.link.close).toHaveBeenCalledOnce();
  });

  it('does not send the end of the last round again when a rematch starts', async () => {
    const { gateway, service } = setup();
    await service.hostMatch('neon-tetris');
    const guestState = JSON.stringify({ _social: { rematchBy: 'guest', rematchRound: 0 } });
    gateway.fetchRoom.mockResolvedValue({ ...room('Bob'), guestState });
    service.sendState({ gameOver: true }, 300, true);
    await vi.advanceTimersByTimeAsync(300);
    expect(service.rematchRequestedBy()).toBe('guest');

    service.requestRematch();
    expect(service.rematchRound()).toBe(1);
    const [, , json, , status] = gateway.syncRoomState.mock.lastCall as unknown[];
    expect(status).toBe('PLAYING');
    expect(JSON.parse(json as string)).toEqual({ _social: { chat: [], rematchBy: null, rematchRound: 1 } });
    service.leave();
  });

  it('answers the host offer once when joining as guest', async () => {
    const { gateway, service, peer } = setup();
    peer.supported = true;
    gateway.fetchRoom.mockResolvedValue({ ...room('Bob'), hostSignal: 'offer' });
    await service.joinMatch('AB12', 'cyber-pong');
    await vi.advanceTimersByTimeAsync(600);
    expect(peer.link.answerOffer).toHaveBeenCalledExactlyOnceWith('offer');
    expect(gateway.postRoomSignal).toHaveBeenCalledExactlyOnceWith('ROOM-AB12', 'guest', 'answer');
    service.leave();
  });
});
