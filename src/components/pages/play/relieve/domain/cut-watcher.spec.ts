import { expect, it } from 'vitest';
import { CutWatcher } from './cut-watcher';

const SIZE = 32 * 18;

/** Stripes that move with `shift`, as bright as `light`. */
function picture(shift: number, light = 1, width = 8): Uint8Array {
  return Uint8Array.from({ length: SIZE * 4 }, (_, i) => {
    const x = Math.floor(i / 4) % 32;
    return (90 + 60 * Math.sin((x + shift) / width)) * light;
  });
}

it('sees a new shot once', () => {
  const watcher = new CutWatcher();
  expect([0, 0.1, 0.2].map((shift) => watcher.look(picture(shift)))).toEqual([false, false, false]);
  expect(watcher.look(picture(12, 1, 3))).toBe(true);
  expect(watcher.look(picture(12.1, 1, 3))).toBe(false);
});

it('does not take a flash for a new shot', () => {
  const watcher = new CutWatcher();
  watcher.look(picture(0));
  expect(watcher.look(picture(0.1, 1.6))).toBe(false);
  expect(watcher.look(picture(0.2))).toBe(false);
});

it('gets used to a shot in which everything moves fast', () => {
  const watcher = new CutWatcher();
  const seen = Array.from({ length: 20 }, (_, i) => watcher.look(picture(i < 6 ? 0 : (i - 6) * 3, 1, 3)));
  expect(seen.slice(9)).not.toContain(true);
});

it('compares with nothing after jumping to another point of the film', () => {
  const watcher = new CutWatcher();
  watcher.look(picture(0));
  watcher.forget();
  expect(watcher.look(picture(12, 1, 3))).toBe(false);
});

it('sees one new shot when the picture comes out of the black and another when it goes back', () => {
  const watcher = new CutWatcher();
  const lights = [0, 0, 0, 0.02, 0.15, 0.3, 0.5, 0.8, 1, 0.6, 0.3, 0.1, 0.02, 0, 0];
  const seen = lights.map((light, i) => watcher.look(picture(i / 10, light, 3)));
  expect(seen.flatMap((isCut, i) => (isCut ? [i] : []))).toEqual([4, 12]);
});
