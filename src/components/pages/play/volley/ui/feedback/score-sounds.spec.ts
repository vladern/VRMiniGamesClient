import { describe, expect, it, vi } from 'vitest';
import type { SoundPlayer } from '../../../../../../shared/domain/ports/sound-player.port';
import { ScoreSounds } from './score-sounds';

describe('ScoreSounds', () => {
  it('plays a hit or a point only when the totals go up', () => {
    const sound = { playPaddleHit: vi.fn(), playScore: vi.fn() };
    const sounds = new ScoreSounds(sound as unknown as SoundPlayer);
    expect(sounds.update({ rally: 1, p1Score: 0, p2Score: 0 }, 0.5, true)).toBeNull();
    expect(sounds.update({ rally: 1, p1Score: 0, p2Score: 0 }, 0.5, true)).toBeNull();
    expect(sound.playPaddleHit.mock.calls).toEqual([[1, 0.5, true]]);
    expect(sounds.update({ rally: 0, p1Score: 0, p2Score: 1 }, 0, false)).toBe('P2');
    expect(sound.playScore.mock.calls).toEqual([[false]]);
  });

  it('stays quiet when it joins a match that is already going', () => {
    const sound = { playPaddleHit: vi.fn(), playScore: vi.fn() };
    const sounds = new ScoreSounds(sound as unknown as SoundPlayer);
    sounds.reset({ rally: 4, p1Score: 2, p2Score: 1 });
    expect(sounds.update({ rally: 4, p1Score: 2, p2Score: 1 }, 0, true)).toBeNull();
    expect(sound.playPaddleHit).not.toHaveBeenCalled();
  });
});
