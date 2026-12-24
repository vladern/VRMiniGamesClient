import { describe, expect, it, vi } from 'vitest';
import type { AframeScene } from './aframe.types';
import { fullscreenStage } from './fullscreen-stage';

describe('fullscreenStage', () => {
  it('sends the whole stage to the full screen when A-Frame asks for the canvas', async () => {
    const canvas = { requestFullscreen: vi.fn() } as unknown as HTMLCanvasElement;
    const stage = { requestFullscreen: vi.fn().mockResolvedValue(undefined) } as unknown as HTMLElement;
    fullscreenStage({ canvas } as unknown as AframeScene, stage);
    await canvas.requestFullscreen({ navigationUI: 'hide' });
    expect(stage.requestFullscreen).toHaveBeenCalledWith({ navigationUI: 'hide' });
  });

  it('leaves the canvas as it is where the stage cannot go', () => {
    const own = vi.fn();
    const canvas = { requestFullscreen: own } as unknown as HTMLCanvasElement;
    fullscreenStage({ canvas } as unknown as AframeScene, null);
    expect(canvas.requestFullscreen).toBe(own);
  });
});
