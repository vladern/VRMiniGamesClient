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
            title: 'Old Blocks Name',
            description: 'Short remote description.',
            category: 'Puzzle VR',
            players: '1P',
            controls: 'Keys',
            accentColor: '#00f5d4',
          },
          {
            id: 'cyber-pong',
            slug: 'cyber-pong',
            title: 'Old Volley Name',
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
      const ablast = gw.games().find((g) => g.slug === 'a-blast');

      expect(tetris?.title).toBe('Cyber Blocks');
      expect(tetris?.coverImage).toBe('/games/cyber-blocks.jpg');
      expect(tetris?.coverAlt).toBeTruthy();
      expect(tetris?.modeBadge).toBe('WEBXR 3D · PC · GAMEBOY');
      expect(tetris?.highlights?.length).toBeGreaterThanOrEqual(3);
      expect(tetris?.description).toContain('3D VR and 2D');
      expect(tetris?.tagline).toContain('glowing well');
      expect(tetris?.players).toBe('Solo · 1v1 online');

      expect(pong?.title).toBe('Cyber Volley');
      expect(pong?.coverImage).toBe('/games/cyber-volley.jpg');
      expect(pong?.coverAlt).toBeTruthy();
      expect(pong?.modeBadge).toBe('WEBXR 3D · PC · GAMEBOY');
      expect(pong?.highlights?.length).toBeGreaterThanOrEqual(3);
      expect(pong?.description).toContain('3D VR and 2D');

      expect(ablast?.coverImage).toBe('/games/a-blast-vr.jpg');
      expect(ablast?.description).toContain('WebXR wave shooter');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('registers and logs in with simple username/password offline fallback and rejects duplicates', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      location: { hostname: 'example.com' },
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    try {
      const gw = new GraphqlGateway();
      expect(await gw.register('SimpleUser', '1')).toBeNull();
      expect(gw.currentUser()?.username).toBe('SimpleUser');

      // Duplicate username (case-insensitive) is rejected
      expect(await gw.register('simpleuser', '2')).toBe('Username already exists.');

      gw.logout();
      expect(gw.currentUser()).toBeNull();

      expect(await gw.login('SimpleUser', 'wrong')).toBe('Invalid username or password.');
      expect(await gw.login('SimpleUser', '1')).toBeNull();
      expect(gw.currentUser()?.username).toBe('SimpleUser');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('surfaces GraphQL application errors on duplicate register without offline fallback', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ errors: [{ message: 'Username already exists.' }] }),
      })
    );
    try {
      const gw = new GraphqlGateway();
      const err = await gw.register('TakenUser', 'pass');
      expect(err).toBe('Username already exists.');
      expect(gw.currentUser()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
