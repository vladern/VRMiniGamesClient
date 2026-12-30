import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AframeScene, XrInputSource } from '../../../../../shared/aframe/aframe.types';
import type { TetrisActions } from './tetris-actions.types';
import { TetrisXrControls } from './tetris-xr-controls';

const pad = (axes: number[], ...pressed: number[]): XrInputSource => ({
  handedness: 'right',
  gamepad: { axes, buttons: [0, 1, 2, 3, 4, 5].map((i) => ({ pressed: pressed.includes(i) })) },
});
const scene = (...inputSources: XrInputSource[]): AframeScene =>
  ({ renderer: { xr: { isPresenting: true, getSession: () => ({ inputSources }) } } }) as unknown as AframeScene;

describe('TetrisXrControls', () => {
  let actions: TetrisActions;
  let controls: TetrisXrControls;

  beforeEach(() => {
    actions = {
      moveLeft: vi.fn(),
      moveRight: vi.fn(),
      softDrop: vi.fn(),
      hardDrop: vi.fn(),
      rotate: vi.fn(),
      rotateBack: vi.fn(),
      togglePause: vi.fn(),
      restart: vi.fn(),
    };
    controls = new TetrisXrControls(actions);
  });

  it('repeats sideways moves at a fixed pace', () => {
    for (const now of [1000, 1100, 1140]) controls.poll(now, scene(pad([0, 0, -1, 0])), false);
    expect(actions.moveLeft).toHaveBeenCalledTimes(2);
  });

  it('rotates once per push of the stick', () => {
    for (const y of [-1, -1, 0, -1]) controls.poll(1000, scene(pad([0, 0, 0, y])), false);
    expect(actions.rotate).toHaveBeenCalledTimes(2);
  });

  it('leaves the trigger to the beam and ignores the grip', () => {
    controls.poll(1000, scene(pad([0, 0, 0, 0], 0, 1)), false);
    for (const action of Object.values(actions)) expect(action).not.toHaveBeenCalled();
  });

  it('turns to each side, once per push, while the beam holds the piece', () => {
    for (const x of [1, 1, 0, -1]) controls.poll(1000, scene(pad([0, 0, x, 0])), true);
    expect(actions.rotate).toHaveBeenCalledTimes(1);
    expect(actions.rotateBack).toHaveBeenCalledTimes(1);
    expect(actions.moveLeft).not.toHaveBeenCalled();
  });

  it('turns with A and drops with B, and leaves X, Y and the press of the stick to the menus', () => {
    controls.poll(1000, scene(pad([0, 0, 0, 0], 4)), false);
    controls.poll(1010, scene(pad([0, 0, 0, 0], 5)), false);
    controls.poll(1020, scene({ ...pad([0, 0, 0, 0], 3, 4, 5), handedness: 'left' }), false);
    expect(actions.rotate).toHaveBeenCalledTimes(1);
    expect(actions.hardDrop).toHaveBeenCalledTimes(1);
    expect(actions.togglePause).not.toHaveBeenCalled();
  });

  it('does nothing outside VR', () => {
    controls.poll(1000, { renderer: {} } as unknown as AframeScene, false);
    controls.poll(1000, undefined, false);
    for (const action of Object.values(actions)) expect(action).not.toHaveBeenCalled();
  });
});
