import { copyBytes } from './copy-bytes';
import type { QueueStep } from './depth-worker.types';

/** What the graphics chip gets to do without a pause, in ms: the less it has to rest, the more. A refresh of a headset lasts 14 and it also has to draw. */
const SLICE_MS = { least: 4, most: 10 };
const MOST_AT_ONCE = 64;

/**
 * Hands the work of the AI to the graphics chip little by little, so that the headset can draw in between. The runtime sends
 * all the steps of a picture at once and has no setting for this, so its calls are held here and go out later, in the same order.
 */
export class PacedQueue {
  /** How long to pause after each slice, in times what it took. Null hands everything over at once. */
  rest: number | null = null;
  private readonly steps: QueueStep[] = [];
  private atOnce = 1;
  private isBusy = false;
  private isUrgent = false;
  private readonly whenDone: () => Promise<undefined>;

  constructor(queue: GPUQueue) {
    const { submit, writeBuffer, onSubmittedWorkDone } = GPUQueue.prototype;
    const { mapAsync, destroy } = GPUBuffer.prototype;
    this.whenDone = () => onSubmittedWorkDone.call(queue);
    const hold = (run: () => void, isWork = false): undefined => this.hold({ run, isWork });
    const later = (ask: () => Promise<undefined>): Promise<undefined> => new Promise((resolve, reject) => hold(() => void ask().then(resolve, reject)));
    GPUQueue.prototype.submit = function (this: GPUQueue, commands) {
      const all = [...commands];
      return hold(() => submit.call(this, all), true);
    };
    GPUQueue.prototype.writeBuffer = function (this: GPUQueue, buffer: GPUBuffer, offset: number, data: ArrayBuffer | ArrayBufferView, from?: number, size?: number) {
      // The runtime writes from its memory, which it uses again at once.
      const bytes = copyBytes(data, from, size);
      return hold(() => writeBuffer.call(this, buffer, offset, bytes));
    } as typeof writeBuffer;
    GPUQueue.prototype.onSubmittedWorkDone = function (this: GPUQueue) {
      return later(() => onSubmittedWorkDone.call(this));
    };
    GPUBuffer.prototype.mapAsync = function (this: GPUBuffer, ...how) {
      return later(() => mapAsync.apply(this, how));
    };
    GPUBuffer.prototype.destroy = function (this: GPUBuffer) {
      return hold(() => destroy.call(this));
    };
  }

  /** What `work` sends goes out right now: a frame of the film can't wait, because it is closed afterwards. */
  urgently<T>(work: () => T): T {
    this.isUrgent = true;
    try {
      return work();
    } finally {
      this.isUrgent = false;
    }
  }

  private hold(step: QueueStep): undefined {
    if (this.isUrgent || (this.rest === null && this.steps.length === 0)) {
      step.run();
      return;
    }
    this.steps.push(step);
    if (!this.isBusy) void this.drain();
  }

  private async drain(): Promise<void> {
    this.isBusy = true;
    while (this.steps.length > 0) {
      const { rest } = this;
      if (rest === null) {
        this.release(Infinity);
        continue;
      }
      const slice = Math.min(SLICE_MS.most, Math.max(SLICE_MS.least, SLICE_MS.least / rest));
      const started = performance.now();
      this.release(this.atOnce);
      await this.whenDone();
      const took = Math.max(0.1, performance.now() - started);
      this.atOnce = Math.min(MOST_AT_ONCE, Math.max(1, this.atOnce * Math.min(1.5, Math.max(0.5, slice / took))));
      await new Promise((resolve) => setTimeout(resolve, took * rest));
    }
    this.isBusy = false;
  }

  /** What isn't work goes along with the work before it. */
  private release(most: number): void {
    let left = Math.floor(most);
    while (this.steps.length > 0 && (left > 0 || !this.steps[0].isWork)) {
      const step = this.steps.shift()!;
      if (step.isWork) left--;
      step.run();
    }
  }
}
