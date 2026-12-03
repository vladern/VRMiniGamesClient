import { describe, expect, it, vi } from 'vitest';
import { GraphqlGateway } from './graphql.gateway';

describe('GraphqlGateway regressions', () => {
  it('ignores 0-point score submissions so leaderboards are not polluted with 0-pt losses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    try {
      const gw = new GraphqlGateway();
      const result = await gw.submitScore('cyber-pong', 0, 1);
      expect(result).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('supports offline fallback room creation, non-self guest join, and room closing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    try {
      const gw = new GraphqlGateway();
      gw.playerName.set('VladPlayer');

      const created = await gw.createRoom('neon-tetris');
      expect(created).not.toBeNull();
      expect(created?.gameId).toBe('neon-tetris');
      expect(created?.hostName).toBe('VladPlayer');
      expect(created?.status).toBe('WAITING');

      // Joining when same handle is active assigns Guest (P2) instead of VladPlayer vs VladPlayer
      const joined = await gw.joinRoom(created!.id);
      expect(joined?.status).toBe('PLAYING');
      expect(joined?.guestName).not.toBe('VladPlayer');

      gw.closeRoom(created!.id);
      expect(gw.rooms().find((r) => r.id === created!.id)).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('preserves local cover images, highlights, modeBadge, and rich copy when syncOverview receives remote games', async () => {
    const remotePayload = {
      data: {
        games: [
          {
            id: 'neon-tetris',
            slug: 'neon-tetris',
            title: 'Neon Tetris',
            description: 'Short remote description.',
            category: 'Puzzle VR',
            players: '1P',
            controls: 'Keys',
            accentColor: '#00f5d4',
          },
          {
            id: 'cyber-pong',
            slug: 'cyber-pong',
            title: 'Cyber Pong',
            description: 'Short remote pong description.',
            category: 'Arcade VR',
            players: '1P / 2P',
            controls: 'Mouse / Keys',
            accentColor: '#ff2e97',
          },
        ],
        rooms: [],
      },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => remotePayload,
      })
    );
    try {
      const gw = new GraphqlGateway();
      await gw.syncOverview();

      const tetris = gw.games().find((g) => g.slug === 'neon-tetris');
      const pong = gw.games().find((g) => g.slug === 'cyber-pong');

      expect(tetris?.coverImage).toBe('/games/neon-tetris-vr.jpg');
      expect(tetris?.coverAlt).toBeTruthy();
      expect(tetris?.modeBadge).toBe('WEBXR 3D · PC · GAMEBOY');
      expect(tetris?.highlights?.length).toBeGreaterThanOrEqual(3);
      expect(tetris?.description.length).toBeGreaterThan(80);

      expect(pong?.coverImage).toBe('/games/cyber-pong-vr.jpg');
      expect(pong?.coverAlt).toBeTruthy();
      expect(pong?.modeBadge).toBe('WEBXR 3D · PC · GAMEBOY');
      expect(pong?.highlights?.length).toBeGreaterThanOrEqual(3);
      expect(pong?.description.length).toBeGreaterThan(80);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
