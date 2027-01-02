import type { DepthEstimator, DepthMap, DepthOptions, DepthReady } from '../../domain/ports/depth-estimator.port';
import type { DepthRequest, DepthResponse } from './depth-worker.types';

/** Talks to the depth worker, one frame at a time: what arrives while it is busy is skipped, never queued. */
export class DepthWorkerClient implements DepthEstimator {
  onMap: (map: DepthMap) => void = () => undefined;
  onError: (message: string) => void = () => undefined;
  private worker: Worker | null = null;
  /** What it was started with, and how that goes. */
  private started: { key: string; ready: Promise<DepthReady> } | null = null;
  private onProgress: (loaded: number, total: number) => void = () => undefined;
  private busy = true;
  private rest: number | null = null;

  /** `onReady` also learns whether the browser promised not to throw away what is kept. */
  constructor(private readonly onReady: (ready: DepthReady, isPersistent: boolean, options: DepthOptions) => void = () => undefined) {}

  /** Asked again for the same, it goes on with what it has. */
  start(options: DepthOptions, onProgress: (loaded: number, total: number) => void): Promise<DepthReady> {
    this.onProgress = onProgress;
    const key = JSON.stringify(Object.entries(options).sort());
    if (this.started?.key !== key) this.started = { key, ready: this.open(options) };
    return this.started.ready;
  }

  private open(options: DepthOptions): Promise<DepthReady> {
    this.worker?.terminate();
    this.busy = true;
    const worker = new Worker(new URL('./depth.worker', import.meta.url), { type: 'module' });
    this.worker = worker;
    // Without this, the browser may throw the model away when it needs room. A worker can't ask for it.
    const persistence = Promise.resolve(navigator.storage?.persist?.() ?? false).catch(() => false);
    return new Promise((resolve, reject) => {
      worker.onerror = (event) => {
        const message = event.message || 'The AI stopped.';
        this.busy = true;
        this.started = null;
        reject(new Error(message));
        this.onError(message);
      };
      worker.onmessage = ({ data }: MessageEvent<DepthResponse>) => {
        switch (data.type) {
          case 'progress':
            this.onProgress(data.loaded, data.total);
            break;
          case 'ready':
            this.busy = false;
            resolve(data);
            void persistence.then((isPersistent) => this.onReady(data, isPersistent, options));
            break;
          case 'map':
            this.busy = false;
            this.onMap(data);
            break;
          case 'error':
            // After a fatal error the worker can't recover, so it stays busy for good.
            this.busy = data.fatal;
            if (data.fatal) this.started = null;
            reject(new Error(data.message));
            this.onError(data.message);
        }
      };
      this.post({ type: 'init', ...options });
    });
  }

  get idle(): boolean {
    return !this.busy;
  }

  send(id: number, frame: VideoFrame, startsShot?: boolean): void {
    this.busy = true;
    this.post({ type: 'frame', id, frame, startsShot }, [frame]);
  }

  ease(rest: number | null): void {
    if (rest === this.rest) return;
    this.rest = rest;
    this.post({ type: 'ease', rest });
  }

  dispose(): void {
    this.busy = true;
    this.started = null;
    this.worker?.terminate();
  }

  private post(message: DepthRequest, transfer: Transferable[] = []): void {
    this.worker?.postMessage(message, transfer);
  }
}
