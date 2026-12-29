import { beforeEach, expect, it, vi } from 'vitest';
import { SyntheticStereoLayer } from './synthetic-stereo-layer';
import { VIDEO_LAYER_MODES } from './video-layer-modes';

const room = { name: 'room' } as unknown as XRLayer;
const created: { kind: string; init: Record<string, unknown>; destroy: ReturnType<typeof vi.fn> }[] = [];
let readsHint = true;

const create = (kind: string, init: Record<string, unknown>): unknown => {
  // Reading the option is what tells that the browser knows it.
  const allowSyntheticStereo = readsHint ? init['allowSyntheticStereo'] : undefined;
  const layer = { kind, init: { width: init['width'], height: init['height'], allowSyntheticStereo }, destroy: vi.fn() };
  created.push(layer);
  return layer;
};

const setUp = (): { layer: SyntheticStereoLayer; updateRenderState: ReturnType<typeof vi.fn> } => {
  const updateRenderState = vi.fn();
  const session = { updateRenderState } as unknown as XRSession;
  return { layer: new SyntheticStereoLayer(session, {} as XRReferenceSpace, room, {} as HTMLVideoElement, 2), updateRenderState };
};

beforeEach(() => {
  created.length = 0;
  readsHint = true;
  vi.stubGlobal('XRRigidTransform', class { constructor(readonly position: DOMPointInit) {} });
  vi.stubGlobal(
    'XRMediaBinding',
    class {
      createQuadLayer = (_video: unknown, init: Record<string, unknown>): unknown => create('quad', init);
      createCylinderLayer = (_video: unknown, init: Record<string, unknown>): unknown => create('cylinder', init);
    },
  );
});

it('draws the video over the room and gives the quad half of its size', () => {
  const { layer, updateRenderState } = setUp();
  layer.show(VIDEO_LAYER_MODES[0]);
  expect(updateRenderState).toHaveBeenCalledWith({ layers: [room, created[0]] });
  expect(created[0]).toMatchObject({ kind: 'quad', init: { width: 5, height: 2.5, allowSyntheticStereo: true } });
  expect(layer.understood).toBe(true);
});

it('drops the previous layer when it changes', () => {
  const { layer, updateRenderState } = setUp();
  layer.show(VIDEO_LAYER_MODES[0]);
  layer.show(VIDEO_LAYER_MODES[1]);
  expect(created[0].destroy).toHaveBeenCalledOnce();
  expect(created[1].kind).toBe('cylinder');
  expect(updateRenderState).toHaveBeenLastCalledWith({ layers: [room, created[1]] });
});

it('knows when the browser did not look at the 3D option', () => {
  readsHint = false;
  const { layer } = setUp();
  layer.show(VIDEO_LAYER_MODES[0]);
  expect(layer.understood).toBe(false);
});
