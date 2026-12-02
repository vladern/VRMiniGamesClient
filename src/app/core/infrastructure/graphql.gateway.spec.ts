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
});
