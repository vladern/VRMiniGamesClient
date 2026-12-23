import { describe, expect, it } from 'vitest';
import { WAVES } from '../volt-bow.constants';
import { waveQueue } from './wave-queue';
import { rushOf, waveSpec } from './wave-spec';

const sizeOf = (wave: number): number => waveQueue(waveSpec(wave)).length;

describe('waveSpec', () => {
  it('starts with the waves written by hand', () => {
    WAVES.forEach((spec, i) => expect(waveSpec(i + 1)).toBe(spec));
  });

  it('never runs out of raiders, and each turn of three waves is harder than the one before', () => {
    for (let wave = 6; wave < 60; wave++) {
      expect(sizeOf(wave)).toBeGreaterThanOrEqual(15);
      expect(sizeOf(wave + 3)).toBeGreaterThanOrEqual(sizeOf(wave));
      expect(waveSpec(wave + 3).everyS).toBeLessThanOrEqual(waveSpec(wave).everyS);
      expect(rushOf(wave + 1)).toBeGreaterThan(rushOf(wave));
    }
  });

  it('keeps the size of a wave within what a headset can draw', () => {
    expect(sizeOf(500)).toBeLessThanOrEqual(36);
    expect(sizeOf(501)).toBeLessThanOrEqual(36);
    expect(sizeOf(502)).toBeLessThanOrEqual(36);
  });
});
