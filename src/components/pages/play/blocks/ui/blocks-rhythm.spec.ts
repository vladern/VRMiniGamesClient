import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SoundPlayer } from '../../../../../shared/domain/ports/sound-player.port';
import { TetrisEngine } from '../domain/tetris.engine';
import { BlocksRhythm } from './blocks-rhythm';

describe('BlocksRhythm', () => {
  const music = { wake: vi.fn(), follow: vi.fn(), hush: vi.fn(), dispose: vi.fn() };
  let hasMusic: boolean;
  let rhythm: BlocksRhythm;
  let engine: TetrisEngine;

  /** Falls in some seconds at 72 frames per second. */
  const play = (seconds: number, isWaiting = false): number => {
    let falls = 0;
    for (let i = 0; i < seconds * 72; i++) falls += rhythm.frame((i * 1000) / 72, engine.getState(), isWaiting);
    return falls;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    hasMusic = true;
    engine = new TetrisEngine();
    rhythm = new BlocksRhythm({ musicEnabled: () => hasMusic } as unknown as SoundPlayer, music);
  });

  it('makes the piece fall while the music follows', () => {
    expect(play(3)).toBeGreaterThan(3);
    expect(music.follow).toHaveBeenCalled();
    expect(music.hush).not.toHaveBeenCalled();
  });

  it('keeps the falls with the music turned off', () => {
    hasMusic = false;
    expect(play(3)).toBeGreaterThan(3);
    expect(music.follow).not.toHaveBeenCalled();
  });

  it('stops both while paused or waiting for the rival', () => {
    expect(play(3, true)).toBe(0);
    engine.togglePause();
    expect(play(3)).toBe(0);
    expect(music.follow).not.toHaveBeenCalled();
  });

  it('does not drop several rows after a long pause between frames', () => {
    rhythm.frame(0, engine.getState(), false);
    expect(rhythm.frame(60_000, engine.getState(), false)).toBeLessThanOrEqual(1);
  });
});
