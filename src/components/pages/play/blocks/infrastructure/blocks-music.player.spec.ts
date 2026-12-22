import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlocksMusicPlayer } from './blocks-music.player';

/** Any audio node: every property is another one and every call returns one. */
const anyNode = (): unknown =>
  new Proxy(() => undefined, {
    get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : anyNode()),
    set: () => true,
    apply: () => anyNode(),
  });

describe('BlocksMusicPlayer', () => {
  let hasBeenActive: boolean;
  let resume: ReturnType<typeof vi.fn>;
  let created: number;

  beforeEach(() => {
    hasBeenActive = false;
    created = 0;
    resume = vi.fn(() => Promise.resolve());
    vi.useFakeTimers({ toFake: ['performance'] });
    vi.stubGlobal('navigator', {
      get userActivation() {
        return { hasBeenActive };
      },
    });
    vi.stubGlobal(
      'AudioContext',
      class {
        readonly state = 'suspended';
        readonly sampleRate = 10;
        readonly currentTime = 0;
        readonly destination = anyNode();
        readonly resume = resume;
        readonly createGain = anyNode;
        readonly createDelay = anyNode;
        readonly createDynamicsCompressor = anyNode;
        readonly createBuffer = () => ({ getChannelData: () => new Float32Array(1) });
        constructor() {
          created += 1;
        }
      }
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('waits for the player to touch the page', () => {
    new BlocksMusicPlayer().follow(0, 1, 0);
    expect(created).toBe(0);
  });

  it('keeps trying to unlock the sound without another press, a few times per second at most', () => {
    const player = new BlocksMusicPlayer();
    hasBeenActive = true;
    for (let frame = 0; frame < 144; frame++) {
      player.follow(frame / 45, 1, 0);
      vi.advanceTimersByTime(1000 / 72);
    }
    expect(created).toBe(1);
    expect(resume.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(resume.mock.calls.length).toBeLessThanOrEqual(5);
  });
});
