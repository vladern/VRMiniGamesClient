import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FlashSignal } from './flash-signal';

describe('FlashSignal', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('goes back to idle after its time', () => {
    const flash = new FlashSignal<string | null>(null);
    flash.show('SMASH', 100);
    expect(flash.value()).toBe('SMASH');
    vi.advanceTimersByTime(100);
    expect(flash.value()).toBeNull();
  });

  it('restarts the time when shown again', () => {
    const flash = new FlashSignal<number>(0);
    flash.show(1, 100);
    vi.advanceTimersByTime(80);
    flash.show(2, 100);
    vi.advanceTimersByTime(80);
    expect(flash.value()).toBe(2);
  });

  it('can be cleared early', () => {
    const flash = new FlashSignal(false);
    flash.show(true, 100);
    flash.clear();
    expect(flash.value()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
