import { describe, expect, it, vi } from 'vitest';
import { registerMaterialComponent } from './material-component';
import type { AframeApi, MeshNode } from './tetris-aframe.types';

type Definition = Record<'init' | 'update' | 'remove', (this: unknown) => void>;

describe('registerMaterialComponent', () => {
  const setUp = () => {
    const registerComponent = vi.fn();
    const aframe = { THREE: {}, components: {}, registerComponent } as unknown as AframeApi;
    const paint = vi.fn();
    registerMaterialComponent(aframe, { name: 'x', schema: { color: { type: 'color', default: '#fff' } }, paint });
    return { aframe, paint, registerComponent, definition: registerComponent.mock.calls[0][1] as Definition };
  };

  it('paints on update and when the model loads, until it is removed', () => {
    const { definition, paint } = setUp();
    const mesh: MeshNode = { isMesh: true, traverse: (cb) => cb(mesh) };
    const getObject3D = vi.fn((): MeshNode | undefined => undefined);
    const el = Object.assign(new EventTarget(), { getObject3D });
    const context = { el, data: { color: '#f00' } };
    definition.init.call(context);
    definition.update.call(context);
    expect(paint).not.toHaveBeenCalled();

    getObject3D.mockReturnValue(mesh);
    el.dispatchEvent(new Event('model-loaded'));
    expect(paint).toHaveBeenCalledWith(mesh, { color: '#f00' }, {});

    definition.remove.call(context);
    el.dispatchEvent(new Event('model-loaded'));
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it('does not register the same name twice', () => {
    const { aframe, registerComponent } = setUp();
    aframe.components['x'] = {};
    registerMaterialComponent(aframe, { name: 'x', schema: {}, paint: vi.fn() });
    expect(registerComponent).toHaveBeenCalledTimes(1);
  });
});
