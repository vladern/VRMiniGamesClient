import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { Three } from '../aframe/three.types';
import { SceneryCoat } from './scenery-coat';

const SCENERY = ['ablast/arena', 'blocks/roof', 'volley/court', 'pocket-ace/hall', 'shared/city'];

interface Gltf {
  materials: { name: string; doubleSided?: boolean; alphaMode?: string }[];
  textures?: unknown[];
}

function read(model: string): Gltf {
  const file = readFileSync(`public/models/${model}.glb`);
  return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
}

describe('scenery models', () => {
  it.each(SCENERY)('%s only has materials that SceneryCoat knows by name', (model) => {
    for (const { name } of read(model).materials) expect(name).toMatch(/^(neon|fronts|glass|roofs|floor|hull)/);
  });

  it.each(SCENERY)('%s stays cheap: one texture per surface at most, and no hidden back faces', (model) => {
    const { materials, textures = [] } = read(model);
    expect(textures.length).toBeLessThanOrEqual(2);
    for (const { doubleSided, alphaMode } of materials) if (alphaMode !== 'BLEND') expect(doubleSided).toBeFalsy();
  });
});

describe('SceneryCoat', () => {
  const freeTarget = vi.fn();
  class Thing {
    texture = {};
    position = { set: vi.fn() };
    scale = { set: vi.fn(), setScalar: vi.fn() };
    add = vi.fn();
    traverse = vi.fn();
    update = vi.fn();
    dispose = vi.fn();
  }
  class CubeTarget extends Thing {
    override dispose = freeTarget;
  }
  const three = {
    Scene: Thing,
    BoxGeometry: Thing,
    MeshBasicMaterial: Thing,
    Mesh: Thing,
    Color: Thing,
    CubeCamera: Thing,
    WebGLCubeRenderTarget: CubeTarget,
  } as unknown as Three;

  it.each([
    ['frees its reflection while the renderer is open', true, 1],
    ['leaves its reflection alone once A-Frame has closed the renderer, because three.js would throw', false, 0],
  ])('%s', (_, isKnown, times) => {
    freeTarget.mockClear();
    const coat = new SceneryCoat();
    coat.reflect(three, { properties: { has: () => isKnown } }, { shell: '#000', panels: [] }, 1);
    coat.dispose();
    expect(freeTarget).toHaveBeenCalledTimes(times);
  });
});
