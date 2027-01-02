import type { DepthEstimator, DepthEstimators, DepthOptions, DepthReady } from '../../domain/ports/depth-estimator.port';
import { DepthWorkerClient } from './depth-worker.client';
import { isModelKept } from './model-store';

const KEY = 'relieve-last-depth';

/** Gets the AI going before a film is picked, with the picture size of the last film, so that most of the time there is nothing to wait for. */
export class WarmDepth implements DepthEstimators {
  private waiting: DepthWorkerClient | null = null;

  constructor(private readonly onReady: (ready: DepthReady, isPersistent: boolean) => void = () => undefined) {}

  /** Only with the model on the device: nobody has asked for a download yet. */
  async warm(): Promise<void> {
    const options = this.last();
    if (!options || this.waiting || !(await isModelKept(options.variant)) || this.waiting) return;
    const depth = this.create();
    this.waiting = depth;
    depth.start(options, () => undefined).catch(() => {
      // The film will try again, and say what is wrong.
      if (this.waiting === depth) this.cool();
    });
  }

  /** The one that is waiting, or a new one. */
  take(): DepthEstimator {
    const depth = this.waiting ?? this.create();
    this.waiting = null;
    return depth;
  }

  /** Nobody is going to need it. */
  cool(): void {
    this.waiting?.dispose();
    this.waiting = null;
  }

  private create(): DepthWorkerClient {
    return new DepthWorkerClient((ready, isPersistent, options) => {
      // Photos are looked at in another way.
      if (options.isAhead) localStorage.setItem(KEY, JSON.stringify(options));
      this.onReady(ready, isPersistent);
    });
  }

  private last(): DepthOptions | null {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null') as DepthOptions | null;
    } catch {
      return null;
    }
  }
}
