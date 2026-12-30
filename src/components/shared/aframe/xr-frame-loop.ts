import type { AframeScene, XrFrame, XrSession } from './aframe.types';
import type { FrameGate } from './frame-gate.types';
import { isImmersive } from './xr-presenting';

/**
 * Calls `onFrame` once per frame. While a headset presents, the browser stops window animation frames,
 * so the frames come from the XR session instead.
 */
export class XrFrameLoop {
  private rafId: number | null = null;
  private xrRafId: number | null = null;
  private session: XrSession | null = null;

  constructor(
    /** The scene on screen, or undefined while the page shows its flat view. */
    private readonly scene: () => AframeScene | undefined,
    private readonly onFrame: (time: number, frame?: XrFrame) => void,
    /** While it holds, the game stands still. */
    private readonly gate?: FrameGate
  ) {}

  /** Schedules the next frame from the right source; call it again when the XR session starts or ends. */
  start(): void {
    this.stop();
    this.schedule();
  }

  stop(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.xrRafId !== null) this.session?.cancelAnimationFrame?.(this.xrRafId);
    this.rafId = null;
    this.xrRafId = null;
    this.session = null;
  }

  private schedule(): void {
    const scene = this.scene();
    const session = isImmersive(scene) ? scene?.renderer?.xr?.getSession?.() : null;
    if (session && typeof session.requestAnimationFrame === 'function') {
      this.session = session;
      this.xrRafId = session.requestAnimationFrame(this.run);
    } else {
      this.session = null;
      this.rafId = requestAnimationFrame(this.run);
    }
  }

  private readonly run = (time: number, frame?: XrFrame): void => {
    this.rafId = null;
    this.xrRafId = null;
    this.schedule();
    if (!this.gate?.holds(time, this.scene(), frame)) this.onFrame(time, frame);
  };
}
