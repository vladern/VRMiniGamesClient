import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AframeScene, XrFrame, XrInputSource } from '../../../../../shared/aframe/aframe.types';
import { handToTable } from '../scene/pong-vr-model.helper';
import { VolleyXrHands } from './volley-xr-hands';

type Hand = { handedness: string; at: { x: number; y: number; z: number }; pressed?: number[] };
const source = ({ handedness, at, pressed = [] }: Hand): XrInputSource => ({
  handedness,
  gripSpace: at,
  gamepad: { buttons: [0, 1, 2, 3, 4, 5].map((i) => ({ pressed: pressed.includes(i) })) },
});
const scene = (hands: Hand[], isPresenting = true): AframeScene =>
  ({
    renderer: {
      xr: { isPresenting, getSession: () => ({ inputSources: hands.map(source) }), getReferenceSpace: () => ({}) },
    },
  }) as unknown as AframeScene;
const frame: XrFrame = {
  getPose: (space) => ({ transform: { position: space as { x: number; y: number; z: number } } }),
};
const right: Hand = { handedness: 'right', at: { x: 0.2, y: 1, z: -0.5 } };
const left: Hand = { handedness: 'left', at: { x: -0.2, y: 1.1, z: -0.5 } };

describe('VolleyXrHands', () => {
  const actions = { trigger: vi.fn(), pause: vi.fn(), restart: vi.fn(), setTableTop: vi.fn() };
  let hands: VolleyXrHands;
  beforeEach(() => {
    vi.clearAllMocks();
    hands = new VolleyXrHands(actions);
  });

  it('follows the right hand until the left one pulls its trigger', () => {
    expect(hands.poll(scene([left, right]), frame)?.x).toBeCloseTo(handToTable(right.at).x);
    hands.poll(scene([{ ...left, pressed: [0] }, right]), frame);
    expect(actions.trigger).toHaveBeenCalledTimes(1);
    expect(hands.poll(scene([left, right]), frame)?.x).toBeCloseTo(handToTable(left.at).x);
    expect(hands.handY).toBe(1.1);
  });

  it('uses the other hand when the active one is not there', () => {
    expect(hands.poll(scene([left]), frame)?.x).toBeCloseTo(handToTable(left.at).x);
  });

  it('presses each button once', () => {
    for (let i = 0; i < 2; i++) hands.poll(scene([{ ...right, pressed: [1, 4] }]), frame);
    hands.poll(scene([{ ...right, pressed: [5] }]), frame);
    expect(actions.setTableTop).toHaveBeenCalledTimes(1);
    expect(actions.pause).toHaveBeenCalledTimes(1);
    expect(actions.restart).toHaveBeenCalledTimes(1);
  });

  it('reads nothing without a headset', () => {
    expect(hands.poll(scene([right], false), frame)).toBeNull();
    expect(hands.handY).toBeNull();
  });
});
