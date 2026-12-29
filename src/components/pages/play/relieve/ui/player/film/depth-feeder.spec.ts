import { expect, it, vi } from 'vitest';
import type { DepthEstimator } from '../../../domain/ports/depth-estimator.port';
import { DepthFeeder } from './depth-feeder';

const setUp = (): { depth: DepthEstimator & { idle: boolean }; send: ReturnType<typeof vi.fn>; feeder: DepthFeeder } => {
  const send = vi.fn();
  const depth = { idle: true, onMap: vi.fn(), onError: vi.fn(), start: vi.fn(), send, dispose: vi.fn() };
  return { depth, send, feeder: new DepthFeeder(depth, 10) };
};
const newFrame = (): VideoFrame => {
  const frame = { close: vi.fn(), clone: () => frame };
  return frame as unknown as VideoFrame;
};

it('sends the newest frame as soon as the AI is free, without waiting for another one', () => {
  const { depth, send, feeder } = setUp();
  const old = newFrame();
  const latest = newFrame();
  depth.idle = false;
  feeder.offer(old, 1);
  feeder.offer(latest, 2);
  feeder.feed(1000);
  expect(send).not.toHaveBeenCalled();
  expect(old.close).toHaveBeenCalled();

  depth.idle = true;
  feeder.feed(1014);
  expect(send).toHaveBeenCalledExactlyOnceWith(1, latest);
  expect(feeder.finish(1)).toEqual({ time: 2, at: 1014 });
});

it('keeps to the wanted rate and never sends a frame twice', () => {
  const { send, feeder } = setUp();
  for (let now = 1000; now < 2000; now += 10) {
    if (now % 40 === 0) feeder.offer(newFrame(), now);
    feeder.feed(now);
  }
  expect(send.mock.calls.length).toBeGreaterThanOrEqual(10);
  expect(send.mock.calls.length).toBeLessThanOrEqual(12);
  expect(new Set(send.mock.calls.map(([, frame]) => frame)).size).toBe(send.mock.calls.length);
});

it('forgets the jobs of before a jump', () => {
  const { feeder } = setUp();
  feeder.offer(newFrame(), 1);
  feeder.feed(1000);
  feeder.clear();
  expect(feeder.finish(1)).toBeUndefined();
});
