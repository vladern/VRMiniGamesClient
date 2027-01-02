import { describe, expect, it } from 'vitest';
import { AblastControls } from './ablast-controls';
import { isFireKey } from './is-fire-key';

describe('AblastControls', () => {
  it('adds up keys and pad, counting keys that mean the same once', () => {
    const controls = new AblastControls();
    controls.pressKey('A');
    controls.pressKey('ArrowLeft');
    controls.pressKey('w');
    expect(controls.movement()).toEqual({ x: -1, z: -1 });
    controls.setPad({ direction: 'right', active: true });
    expect(controls.movement()).toEqual({ x: 0, z: -1 });
    controls.releaseKey('a');
    controls.releaseKey('arrowleft');
    expect(controls.movement()).toEqual({ x: 1, z: -1 });
  });

  it('knows what is firing and releases everything', () => {
    const controls = new AblastControls();
    controls.setTrigger('left', true);
    controls.pressKey(' ');
    expect([controls.isHeld('left'), controls.isHeld('right'), controls.isFireKeyHeld()]).toEqual([true, false, true]);
    controls.setPad({ direction: 'up', active: true });
    controls.clear();
    expect([controls.isHeld('left'), controls.isFireKeyHeld(), controls.movement()]).toEqual([
      false,
      false,
      { x: 0, z: 0 },
    ]);
  });

  it('holds one deflector: a grip first, then the keyboard or the button on the screen', () => {
    const controls = new AblastControls();
    expect(controls.deflectorHand()).toBeNull();
    controls.pressKey('E');
    expect(controls.deflectorHand()).toBe('desktop');
    controls.setGrip('right', true);
    controls.setGrip('left', true);
    expect(controls.deflectorHand()).toBe('right');
    controls.setGrip('right', false);
    expect(controls.deflectorHand()).toBe('left');
    controls.clear();
    expect(controls.deflectorHand()).toBeNull();
    controls.setDeflectButton(true);
    expect(controls.deflectorHand()).toBe('desktop');
    controls.setDeflectButton(false);
    expect(controls.deflectorHand()).toBeNull();
  });

  it('fires with space or F', () => {
    expect([' ', 'F', 'f', 'g'].map(isFireKey)).toEqual([true, true, true, false]);
  });
});
