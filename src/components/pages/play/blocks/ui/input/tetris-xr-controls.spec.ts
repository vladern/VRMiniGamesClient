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
    for (const now of [1000, 1100, 1140]) controls.poll(now, scene(pad([0, 0, -1, 0])), false, false);
    expect(actions.moveLeft).toHaveBeenCalledTimes(2);
  });

  it('rotates once per push of the stick', () => {
    for (const y of [-1, -1, 0, -1]) controls.poll(1000, scene(pad([0, 0, 0, y])), false, false);
    expect(actions.rotate).toHaveBeenCalledTimes(2);
  });

  it('leaves the trigger to the beam and ignores the grip', () => {
    controls.poll(1000, scene(pad([0, 0, 0, 0], 0, 1)), false, false);
    for (const action of Object.values(actions)) expect(action).not.toHaveBeenCalled();
  });

  it('turns to each side, once per push, while the beam holds the piece', () => {
    for (const x of [1, 1, 0, -1]) controls.poll(1000, scene(pad([0, 0, x, 0])), true, false);
    expect(actions.rotate).toHaveBeenCalledTimes(1);
    expect(actions.rotateBack).toHaveBeenCalledTimes(1);
    expect(actions.moveLeft).not.toHaveBeenCalled();
  });

  it('restarts with the same buttons after the game is over', () => {
    controls.poll(1000, scene(pad([0, 0, 0, 0], 4)), false, true);
    expect(actions.restart).toHaveBeenCalledTimes(1);
    expect(actions.rotate).not.toHaveBeenCalled();
  });

  it('does nothing outside VR', () => {
    controls.poll(1000, { renderer: {} } as unknown as AframeScene, false, false);
    controls.poll(1000, undefined, false, false);
    for (const action of Object.values(actions)) expect(action).not.toHaveBeenCalled();
  });
});
