import { afterEach, expect, it, vi } from 'vitest';
import { copyBytes } from './copy-bytes';
import { PacedQueue } from './paced-queue';

/** A graphics chip that writes down what it is asked for. */
function setUp() {
  const done: string[] = [];
  class Queue {
    submit([name]: string[]): void { done.push(name); }
    writeBuffer(_buffer: unknown, _offset: number, data: Uint8Array): void { done.push(`write ${data.join()}`); }
    onSubmittedWorkDone(): Promise<undefined> { return Promise.resolve(undefined); }
  }
  class Buffer {
    mapAsync(): Promise<undefined> { done.push('map'); return Promise.resolve(undefined); }
    destroy(): void { done.push('destroy'); }
  }
  vi.stubGlobal('GPUQueue', Queue);
  vi.stubGlobal('GPUBuffer', Buffer);
  const queue = new Queue();
  return { done, queue, buffer: new Buffer(), pace: new PacedQueue(queue as unknown as GPUQueue) };
}
afterEach(() => vi.unstubAllGlobals());

it('hands everything over at once when it has no need to rest', () => {
  const { done, queue } = setUp();
  queue.submit(['a']);
  queue.submit(['b']);
  expect(done).toEqual(['a', 'b']);
});

it('keeps the order with pauses in between, and what was written although its memory changes', async () => {
  const { done, queue, buffer, pace } = setUp();
  pace.rest = 1;
  const memory = new Uint8Array([1, 2]);
  queue.submit(['a']);
  queue.writeBuffer(buffer, 0, memory);
  memory.fill(9);
  queue.submit(['b']);
  buffer.destroy();
  const mapped = buffer.mapAsync();
  expect(done).toEqual(['a']);
  await mapped;
  expect(done).toEqual(['a', 'write 1,2', 'b', 'destroy', 'map']);
});

it('lets through what is urgent, and everything that waits when there is no more need to rest', async () => {
  const { done, queue, buffer, pace } = setUp();
  pace.rest = 5;
  for (const name of ['a', 'b', 'c', 'd']) queue.submit([name]);
  pace.urgently(() => queue.submit(['frame']));
  expect(done).toEqual(['a', 'frame']);
  pace.rest = null;
  await buffer.mapAsync();
  expect(done).toEqual(['a', 'frame', 'b', 'c', 'd', 'map']);
});

it('copies the part it is told, in numbers or in bytes', () => {
  const numbers = new Uint16Array([1, 2, 3, 4]);
  expect([...copyBytes(numbers.subarray(1), 1, 1)]).toEqual([3, 0]);
  expect([...copyBytes(numbers.buffer, 2, 2)]).toEqual([2, 0]);
  expect(copyBytes(numbers)).toHaveLength(8);
});
