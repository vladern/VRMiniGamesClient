import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createArcadeContainer } from './composition-root';

describe('arcade container', () => {
  it('ignores 0-point score submissions so leaderboards are not polluted with 0-pt losses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    try {
      const arcade = createArcadeContainer();
      const result = await arcade.scoreSubmitter.run('cyber-pong', 0, 1);
      expect(result).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('supports offline fallback room creation, non-self guest join, and room closing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    try {
      const arcade = createArcadeContainer();
      arcade.state.playerName.set('VladPlayer');

      const created = await arcade.roomCreator.run('neon-tetris');
      expect(created).not.toBeNull();
      expect(created?.gameId).toBe('neon-tetris');
      expect(created?.hostName).toBe('VladPlayer');
      expect(created?.status).toBe('WAITING');

      // Joining when same handle is active assigns Guest (P2) instead of VladPlayer vs VladPlayer
      const joined = await arcade.roomJoiner.run(created!.id);
      expect(joined?.status).toBe('PLAYING');
      expect(joined?.guestName).not.toBe('VladPlayer');

      arcade.roomCloser.run(created!.id);
      expect(arcade.state.rooms().find((r) => r.id === created!.id)).toBeUndefined();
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
      const arcade = createArcadeContainer();
      await arcade.overviewSynchronizer.run();

      const tetris = arcade.state.games().find((g) => g.slug === 'neon-tetris');
      const pong = arcade.state.games().find((g) => g.slug === 'cyber-pong');
      const ablast = arcade.state.games().find((g) => g.slug === 'a-blast');

      expect(tetris?.title).toBe('Cyber Blocks');
      expect(tetris?.coverImage).toBe('/games/cyber-blocks.jpg');
      expect(tetris?.coverAlt).toBeTruthy();
      expect(tetris?.modeBadge).toBe('WEBXR 3D · PC · GAMEBOY');
      expect(tetris?.highlights?.length).toBeGreaterThanOrEqual(3);
      expect(tetris?.description).toContain('3D block stacker');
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

  it('reports an unreachable server on register and login, stores nothing, and keeps guest play working', async () => {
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
      const arcade = createArcadeContainer();
      expect(await arcade.playerRegistrar.run('SimpleUser', 'hunter2')).toBe('Server unavailable.');
      expect(await arcade.playerAuthenticator.run('SimpleUser', 'hunter2')).toBe('Server unavailable.');
      expect(await arcade.playerAuthenticator.run('VladPlayer', 'demo1234')).toBe('Server unavailable.');
      expect(arcade.state.currentUser()).toBeNull();
      expect(arcade.state.serverStatus()).toBe('offline');
      expect(store.size).toBe(0);

      arcade.state.playerName.set('Ana');
      expect((await arcade.scoreSubmitter.run('a-blast', 10))?.playerName).toBe('Ana');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('deletes the plaintext passwords older versions kept, without signing the player out', () => {
    const user = { id: 'local-1', username: 'Ana' };
    const store = new Map<string, string>([
      ['vrmg_local_users_v1', JSON.stringify([{ ...user, password: 'hunter2' }])],
      ['vrmg_user_v2', JSON.stringify(user)],
    ]);
    vi.stubGlobal('window', {
      location: { hostname: 'example.com' },
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });
    try {
      const arcade = createArcadeContainer();
      expect([...store.values()].join()).not.toContain('hunter2');
      expect(arcade.state.currentUser()).toEqual(user);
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
      const arcade = createArcadeContainer();
      const err = await arcade.playerRegistrar.run('TakenUser', 'pass');
      expect(err).toBe('Username already exists.');
      expect(arcade.state.currentUser()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('score session', () => {
  const user = { id: 'user-1', username: 'Ana', email: null };
  const savedScore = { id: 'sc-1', gameId: 'a-blast', playerName: 'Ana', score: 10, level: 1, createdAt: '' };
  let storage: Map<string, string>;
  let fetchMock: ReturnType<typeof vi.fn>;

  function reply(payload: unknown) {
    return { ok: true, json: async () => payload };
  }

  function authHeaderOfLastCall(): string | undefined {
    const init = fetchMock.mock.calls.at(-1)![1] as { headers: Record<string, string> };
    return init.headers['Authorization'];
  }

  beforeEach(() => {
    storage = new Map();
    vi.stubGlobal('window', {
      location: { hostname: 'example.com' },
      localStorage: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => storage.set(k, v),
        removeItem: (k: string) => storage.delete(k),
      },
    });
    fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
      if (init.body.includes('register(')) return reply({ data: { register: { token: 'tok-reg', user } } });
      if (init.body.includes('login(')) return reply({ data: { login: { token: 'tok-login', user } } });
      return reply({ data: { submitScore: savedScore } });
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('sends no Authorization header for guests', async () => {
    await createArcadeContainer().scoreSubmitter.run('a-blast', 10);
    expect(authHeaderOfLastCall()).toBeUndefined();
  });

  it('sends the session token after register and login, and drops it on logout', async () => {
    const arcade = createArcadeContainer();
    await arcade.playerRegistrar.run('Ana', 'x');
    await arcade.scoreSubmitter.run('a-blast', 10);
    expect(authHeaderOfLastCall()).toBe('Bearer tok-reg');

    await arcade.playerAuthenticator.run('Ana', 'x');
    await arcade.scoreSubmitter.run('a-blast', 10);
    expect(authHeaderOfLastCall()).toBe('Bearer tok-login');

    arcade.playerSession.end();
    await arcade.scoreSubmitter.run('a-blast', 10);
    expect(authHeaderOfLastCall()).toBeUndefined();
  });

  it('treats a registration as done when the timed-out first attempt had created the account', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    fetchMock
      .mockRejectedValueOnce(abort)
      .mockResolvedValueOnce(reply({ errors: [{ message: 'Username already exists.' }] }));
    const arcade = createArcadeContainer();
    expect(await arcade.playerRegistrar.run('Ana', 'x')).toBeNull();
    expect(arcade.state.currentUser()).toEqual(user);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await arcade.scoreSubmitter.run('a-blast', 10);
    expect(authHeaderOfLastCall()).toBe('Bearer tok-login');
  });

  it('keeps the taken-name error when the account belongs to someone else', async () => {
    fetchMock
      .mockResolvedValueOnce(reply({ errors: [{ message: 'Username already exists.' }] }))
      .mockResolvedValueOnce(reply({ errors: [{ message: 'Invalid username or password.' }] }));
    const arcade = createArcadeContainer();
    expect(await arcade.playerRegistrar.run('Ana', 'x')).toBe('Username already exists.');
    expect(arcade.state.currentUser()).toBeNull();
    expect(storage.size).toBe(0);
  });

  it('restores the token after a reload without exposing it on the current user', async () => {
    await createArcadeContainer().playerAuthenticator.run('Ana', 'x');
    const reloaded = createArcadeContainer();
    expect(reloaded.state.currentUser()).toEqual(user);
    await reloaded.scoreSubmitter.run('a-blast', 10);
    expect(authHeaderOfLastCall()).toBe('Bearer tok-login');
  });

  it('accepts users stored before tokens were kept', async () => {
    storage.set('vrmg_user_v2', JSON.stringify(user));
    const arcade = createArcadeContainer();
    expect(arcade.state.currentUser()).toEqual(user);
    await arcade.scoreSubmitter.run('a-blast', 10);
    expect(authHeaderOfLastCall()).toBeUndefined();
  });

  it('saves the score locally when the server is unreachable, but not when it rejects the score', async () => {
    const arcade = createArcadeContainer();
    fetchMock.mockResolvedValue(reply({ errors: [{ message: 'Unknown game: nope' }] }));
    expect(await arcade.scoreSubmitter.run('nope', 10)).toBeNull();
    expect(arcade.state.serverStatus()).not.toBe('offline');
    expect(storage.has('vrmg_local_scores_v2')).toBe(false);

    fetchMock.mockRejectedValue(new Error('offline'));
    expect((await arcade.scoreSubmitter.run('a-blast', 10))?.id).toMatch(/^local-/);
    expect(arcade.state.serverStatus()).toBe('offline');
  });
});
