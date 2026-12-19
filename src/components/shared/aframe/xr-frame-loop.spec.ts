import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AframeScene, XrSession } from './aframe.types';
import { XrFrameLoop } from './xr-frame-loop';

const sceneWith = (session: XrSession | null): AframeScene =>
  ({ renderer: { xr: { isPresenting: session !== null, getSession: () => session } } }) as unknown as AframeScene;

describe('XrFrameLoop', () => {
  const windowFrames = new Map<number, (t: number) => void>();
  let id = 0;

  beforeEach(() => {
    windowFrames.clear();
    vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => (windowFrames.set(++id, cb), id));
    vi.stubGlobal('cancelAnimationFrame', (handle: number) => windowFrames.delete(handle));
  });
  afterEach(() => void vi.unstubAllGlobals());

  it('runs on window frames and always keeps exactly one scheduled', () => {
    const onFrame = vi.fn();
    const loop = new XrFrameLoop(() => undefined, onFrame);
    loop.start();
    loop.start();
    expect(windowFrames.size).toBe(1);
    const [[handle, run]] = windowFrames;
    windowFrames.delete(handle);
    run(16);
    expect(onFrame).toHaveBeenCalledWith(16, undefined);
    expect(windowFrames.size).toBe(1);
    loop.stop();
    expect(windowFrames.size).toBe(0);
  });

  it('moves to the headset session when it starts presenting', () => {
    let session: XrSession | null = null;
    const loop = new XrFrameLoop(() => sceneWith(session), vi.fn());
    loop.start();
    session = { requestAnimationFrame: vi.fn(() => 7), cancelAnimationFrame: vi.fn() };
    loop.start();
    expect(windowFrames.size).toBe(0);
    expect(session.requestAnimationFrame).toHaveBeenCalledTimes(1);
    loop.stop();
    expect(session.cancelAnimationFrame).toHaveBeenCalledWith(7);
  });
});
