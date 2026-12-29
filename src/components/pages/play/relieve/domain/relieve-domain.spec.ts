import { describe, expect, it } from 'vitest';
import type { BenchWindow } from './bench.types';
import { depthInputSize } from './depth-input-size';
import { depthRange } from './depth-range';
import { evaluateBench } from './evaluate-bench';
import { frameOffset } from './frame-offset';
import { nearestTo } from './nearest-to';
import { newestAt } from './newest-at';
import { parallax } from './parallax';
import type { Parallax } from './parallax.types';
import { percentile } from './percentile';
import { steadyDelay } from './steady-delay';
import { TemporalDepth } from './temporal-depth';

const at = (...times: number[]) => times.map((time) => ({ time }));

describe('depthInputSize', () => {
  it('keeps the shape of the video in multiples of 14', () => {
    expect(depthInputSize(1920, 1080, 280)).toEqual({ width: 280, height: 154 });
    expect(depthInputSize(1080, 1920, 280)).toEqual({ width: 154, height: 280 });
    expect(depthInputSize(4000, 20, 252)).toEqual({ width: 252, height: 14 });
  });
});

describe('percentile', () => {
  it('uses the nearest rank and leaves the input alone', () => {
    const values = [5, 1, 3, 2, 4];
    expect(percentile(values, 0.5)).toBe(3);
    expect(percentile(values, 1)).toBe(5);
    expect(percentile([], 0.95)).toBe(0);
    expect(values).toEqual([5, 1, 3, 2, 4]);
  });
});

describe('depthRange', () => {
  it('ignores a few outliers', () => {
    const depth = Float32Array.from({ length: 1000 }, (_, i) => i / 1000);
    depth[0] = -50;
    depth[1] = 50;
    const { min, max } = depthRange(depth);
    expect(min).toBeGreaterThan(-1);
    expect(max).toBeLessThan(2);
  });

  it('accepts a flat map', () => {
    expect(depthRange(new Float32Array(8).fill(3))).toEqual({ min: 3, max: 3 });
  });
});

describe('TemporalDepth', () => {
  const ramp = Float32Array.from({ length: 100 }, (_, i) => i);

  it('maps near to 255 and far to 0', () => {
    const map = new TemporalDepth().push(ramp);
    expect(map[0]).toBeLessThan(5);
    expect(map[99]).toBeGreaterThan(250);
  });

  it('smooths small changes', () => {
    const temporal = new TemporalDepth();
    const first = temporal.push(ramp);
    const moved = ramp.map((value, i) => (i === 50 ? 80 : value));
    const second = temporal.push(moved);
    expect(second[50]).toBeGreaterThan(first[50]);
    expect(second[50]).toBeLessThan(new TemporalDepth().push(moved)[50]);
    expect(temporal.cuts).toBe(0);
  });

  it('forgets the previous shot on a cut', () => {
    const temporal = new TemporalDepth();
    temporal.push(ramp);
    const next = Float32Array.from(ramp).reverse();
    expect(temporal.push(next)).toEqual(new TemporalDepth().push(next));
    expect(temporal.cuts).toBe(1);
  });

  it('stays in the shot when the depth jumps but the picture is almost the same', () => {
    const temporal = new TemporalDepth();
    temporal.push(ramp);
    temporal.push(Float32Array.from(ramp).reverse(), 0.03);
    expect(temporal.cuts).toBe(0);
  });

  it('sees a cut when the picture is another one, even with a similar depth', () => {
    const temporal = new TemporalDepth();
    temporal.push(ramp);
    temporal.push(ramp, 0.7);
    expect(temporal.cuts).toBe(1);
  });

  it('stays in the shot when something near shifts all the values but not the shape', () => {
    const temporal = new TemporalDepth();
    const steps = Float32Array.from({ length: 1000 }, (_, i) => i / 999);
    temporal.push(steps);
    temporal.push(steps.map((value) => value ** 3));
    expect(temporal.cuts).toBe(0);
  });

  it('gives the maps made ahead as they are, with a span that can be compared', () => {
    const temporal = new TemporalDepth(true);
    const first = temporal.push(ramp);
    const { span } = temporal;
    expect(temporal.push(ramp.map((value) => value * 1.2), 0.1, false)).toEqual(first);
    expect(temporal.span.max).toBeCloseTo(span.max, 3);
    temporal.push(ramp.map((value, i) => (i > 90 ? value * 3 : value)), 0.1, false);
    expect(temporal.span.max).toBeGreaterThan(span.max * 2);
  });

  it('returns a mid plane for a flat image and never NaN', () => {
    expect([...new TemporalDepth().push(new Float32Array(4))]).toEqual([128, 128, 128, 128]);
  });
});

describe('parallax', () => {
  const wanted = { screenPlane: 0.85 };
  const cinema = { widthMeters: 10, distanceMeters: 10 };
  const behind = ({ separation, screenPlane }: Parallax, width: number): number => separation * screenPlane * width;
  const inFront = ({ separation, screenPlane }: Parallax, width: number): number => separation * (1 - screenPlane) * width;

  it('follows the intensity, up to 2 % of the image on a page and 5 % in the cinema', () => {
    expect(parallax({ ...wanted, intensity: 0.4, viewing: null })).toEqual({ separation: 0.008, screenPlane: 0.85 });
    expect(parallax({ ...wanted, intensity: 5, viewing: null }).separation).toBeCloseTo(0.02);
    expect(parallax({ ...wanted, intensity: 5, viewing: cinema }).separation).toBeCloseTo(0.0507);
    expect(parallax({ ...wanted, intensity: 0, viewing: cinema })).toEqual({ separation: 0, screenPlane: 0.85 });
  });

  it('looks about as deep as a film shot in 3D from the start', () => {
    const { separation } = parallax({ ...wanted, intensity: 0.4, viewing: cinema });
    expect(separation).toBeGreaterThan(0.02);
    expect(separation).toBeLessThan(0.03);
  });

  it('hardly makes the eyes diverge on a real-size screen', () => {
    for (const intensity of [0.1, 0.4, 0.7, 1]) expect(behind(parallax({ ...wanted, intensity, viewing: cinema }), 10)).toBeLessThan(0.1071);
  });

  it('goes on growing with the intensity on a big screen, out of it', () => {
    const [low, middle, high] = [0.2, 0.4, 1].map((intensity) => inFront(parallax({ ...wanted, intensity, viewing: cinema }), 10));
    expect(middle).toBeGreaterThan(low * 1.5);
    expect(high).toBeGreaterThan(middle * 1.5);
  });

  it('comes out less when the viewer sits close', () => {
    const near = parallax({ ...wanted, intensity: 1, viewing: { widthMeters: 12, distanceMeters: 2.4 } });
    expect(inFront(near, 12)).toBeCloseTo(0.096);
  });
});

describe('frame matching', () => {
  it('takes the newest frame that is due', () => {
    expect(newestAt(at(3, 1, 2), 2.5)?.time).toBe(2);
    expect(newestAt(at(3, 4), 1)?.time).toBe(3);
    expect(newestAt([], 1)).toBeNull();
  });

  it('takes the closest map', () => {
    expect(nearestTo(at(1, 2, 3), 2.4)?.time).toBe(2);
    expect(nearestTo([], 1)).toBeNull();
  });
});

describe('frameOffset', () => {
  const frames = at(1, 1.04, 1.08);

  it('is zero while a frame is due and grows outside of it', () => {
    expect(frameOffset(frames, frames[1], 1.06)).toBe(0);
    expect(frameOffset(frames, frames[1], 1.1)).toBeCloseTo(0.02);
    expect(frameOffset(frames, frames[1], 1.03)).toBeCloseTo(0.01);
  });
});

describe('evaluateBench', () => {
  const window = (second: number, patch: Partial<BenchWindow> = {}): BenchWindow => ({
    second, refreshHz: 72, missedRefreshRatio: 0, worstFrameMs: 14, videoFps: 24, droppedVideoRatio: 0, depthMapsPerSecond: 15,
    inferenceMs: 40, inferenceP95Ms: 50, depthLatencyMs: 60, audioVideoOffsetMs: 20, batteryPercent: null, ...patch,
  });
  const session = (patch: (second: number) => Partial<BenchWindow> = () => ({})) =>
    Array.from({ length: 120 }, (_, i) => window((i + 1) * 10, patch((i + 1) * 10)));

  it('passes a session that meets every goal', () => {
    const checks = evaluateBench(session());
    expect(checks).toHaveLength(6);
    expect(checks.every((check) => check.passed)).toBe(true);
  });

  it('spots a slowdown at the end', () => {
    const checks = evaluateBench(session((second) => (second > 900 ? { depthMapsPerSecond: 12 } : {})));
    expect(checks.filter((check) => !check.passed).map((check) => check.name)).toEqual(['Slowdown from heat (start to end)']);
  });

  it('does not judge heat in a short session', () => {
    expect(evaluateBench([window(10)]).some((check) => check.name.includes('heat'))).toBe(false);
  });

  it('asks for depth on time, not for a pace, when it is made ahead', () => {
    const checks = evaluateBench([window(10, { depthMapsPerSecond: 5, aheadSeconds: 18 }), window(20, { depthMapsPerSecond: 0, aheadSeconds: null })]);
    expect(checks.some(({ name }) => name === 'Depth maps')).toBe(false);
    expect(checks.find(({ name }) => name.includes('ahead'))).toMatchObject({ value: '18.0 s', passed: true });
    expect(evaluateBench([window(10, { aheadSeconds: 0.5 })]).find(({ name }) => name.includes('ahead'))?.passed).toBe(false);
  });
});

describe('steadyDelay', () => {
  it('goes up when maps arrive late, with some headroom', () => {
    expect(steadyDelay(0, 0.12, 0.4)).toBeCloseTo(0.15);
  });

  it('stays put while maps take about the same', () => {
    const wanted = [0.14, 0.17, 0.1, 0.16, 0.05];
    expect(wanted.reduce((delay, value) => steadyDelay(delay, value, 0.4), 0.15)).toBe(0.15);
  });

  it('never goes over the stored frames, and stays there without jumping', () => {
    expect(steadyDelay(0.15, 0.6, 0.3)).toBe(0.3);
    expect(steadyDelay(0.3, 0.6, 0.3)).toBe(0.3);
    expect(steadyDelay(0.3, 0.2, 0.2)).toBe(0.2);
  });

  it('comes down when most of it is left over', () => {
    expect(steadyDelay(0.35, 0.05, 0.4)).toBeCloseTo(0.08);
  });
});
