import { describe, expect, it, vi } from 'vitest';
import type { SoundPlayer } from '../../../../../../shared/domain/ports/sound-player.port';
import type { AblastState } from '../../domain/ablast.types';
import { AblastMusicDirector } from './ablast-music-director';

const base = { status: 'playing', wave: 1, maxWaves: 10, sector: 0, enemies: [], waveEnemiesLeft: 3, health: 8, maxHealth: 8 };
const state = (change: object) => ({ ...base, ...change }) as unknown as AblastState;

describe('AblastMusicDirector', () => {
  const setUp = (musicEnabled = true) => {
    const music = { play: vi.fn(), stop: vi.fn(), setIntensity: vi.fn(), dispose: vi.fn() };
    const sound = { musicEnabled: () => musicEnabled } as unknown as SoundPlayer;
    return { music, director: new AblastMusicDirector(sound, music) };
  };

  it('plays the track of the sector and preloads its boss', () => {
    const { music, director } = setUp();
    director.sync(state({}));
    expect(music.play).toHaveBeenCalledWith('orbit', 'boss');
    director.sync(state({ status: 'victory' }));
    expect(music.play).toHaveBeenLastCalledWith('victory');
  });

  it('is quiet in the menu, after losing and when the music is off', () => {
    const { music, director } = setUp();
    director.sync(state({ status: 'menu' }));
    director.sync(state({ status: 'gameover' }));
    expect(music.stop.mock.calls).toEqual([[0.4], [1.5]]);
    const muted = setUp(false);
    muted.director.sync(state({}));
    expect(muted.music.play).not.toHaveBeenCalled();
  });
});
