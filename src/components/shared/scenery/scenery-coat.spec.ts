import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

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
