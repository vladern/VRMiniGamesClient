import type { DepthEstimator, DepthMap, DepthOptions, DepthReady } from '../../domain/ports/depth-estimator.port';
import type { DepthRequest, DepthResponse } from './depth-worker.types';

/** Talks to the depth worker, one frame at a time: what arrives while it is busy is skipped, never queued. */
export class DepthWorkerClient implements DepthEstimator {
  onMap: (map: DepthMap) => void = () => undefined;
  onError: (message: string) => void = () => undefined;
  private readonly worker = new Worker(new URL('./depth.worker', import.meta.url), { type: 'module' });
  private busy = true;
  private rest: number | null = null;

  /** `onReady` also learns whether the browser promised not to throw away what is kept. */
  constructor(private readonly onReady: (ready: DepthReady, isPersistent: boolean) => void = () => undefined) {}

  start(options: DepthOptions, onProgress: (loaded: number, total: number) => void): Promise<DepthReady> {
    // Without this, the browser may throw the model away when it needs room. A worker can't ask for it.
    const persistence = Promise.resolve(navigator.storage?.persist?.() ?? false).catch(() => false);
    return new Promise((resolve, reject) => {
      this.worker.onerror = (event) => {
        const message = event.message || 'The AI stopped.';
        this.busy = true;
        reject(new Error(message));
        this.onError(message);
      };
      this.worker.onmessage = ({ data }: MessageEvent<DepthResponse>) => {
        switch (data.type) {
          case 'progress':
            onProgress(data.loaded, data.total);
            break;
          case 'ready':
            this.busy = false;
            resolve(data);
            void persistence.then((isPersistent) => this.onReady(data, isPersistent));
            break;
          case 'map':
            this.busy = false;
            this.onMap(data);
            break;
          case 'error':
            // After a fatal error the worker can't recover, so it stays busy for good.
            this.busy = data.fatal;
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
    this.worker.terminate();
  }

  private post(message: DepthRequest, transfer: Transferable[] = []): void {
    this.worker.postMessage(message, transfer);
  }
}
