import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LayeredMusicPlayer } from './layered-music.player';

/** Just enough of Web Audio to follow the player. */
function fakeContext() {
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() });
  const started = vi.fn();
  return {
    started,
    currentTime: 0,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
    createAnalyser: () => ({ frequencyBinCount: 256, connect: vi.fn() }),
    createGain: () => ({ gain: param(), connect: vi.fn() }),
    createBufferSource: () => ({ connect: vi.fn(), start: started, stop: vi.fn() }),
    decodeAudioData: () => Promise.resolve({}),
  };
}

describe('LayeredMusicPlayer', () => {
  const file = { ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) };
  const load = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    load.mockReset().mockResolvedValue(file);
    vi.stubGlobal('fetch', load);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('waits for the shared context and then plays its two layers through it', async () => {
    const context = fakeContext();
    let ready: AudioContext | null = null;
    const music = new LayeredMusicPlayer<'march'>('/music', { context: () => ready });
    music.play('march');
    expect(load).not.toHaveBeenCalled();
    ready = context as unknown as AudioContext;
    music.play('march');
    await vi.advanceTimersByTimeAsync(10);
    expect(context.started).toHaveBeenCalledTimes(2);
  });

  it('does not close a context that is not its own', async () => {
    const context = fakeContext();
    const music = new LayeredMusicPlayer<'march'>('/music', { context: () => context as unknown as AudioContext });
    music.play('march');
    music.dispose();
    await vi.advanceTimersByTimeAsync(1000);
    expect(context.close).not.toHaveBeenCalled();
  });

  it('asks again for a track that failed to load, but not forever', async () => {
    const context = fakeContext();
    const music = new LayeredMusicPlayer<'march'>('/music', { context: () => context as unknown as AudioContext });
    load.mockResolvedValue({ ok: false, status: 503 });
    music.play('march');
    await vi.advanceTimersByTimeAsync(100);
    music.play('march');
    expect(load).toHaveBeenCalledTimes(2);
    load.mockResolvedValue(file);
    await vi.advanceTimersByTimeAsync(3000);
    music.play('march');
    await vi.advanceTimersByTimeAsync(10);
    expect(context.started).toHaveBeenCalledTimes(2);

    const lost = new LayeredMusicPlayer<'march'>('/music', { context: () => context as unknown as AudioContext });
    load.mockReset().mockResolvedValue({ ok: false, status: 404 });
    for (let i = 0; i < 10; i++) {
      lost.play('march');
      await vi.advanceTimersByTimeAsync(3100);
    }
    expect(load).toHaveBeenCalledTimes(8);
  });
});
