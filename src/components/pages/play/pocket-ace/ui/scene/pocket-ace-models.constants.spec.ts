import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MODEL_SPECS } from './pocket-ace-models.constants';

interface GltfNode {
  name?: string;
  translation?: [number, number, number];
}

/** The scene nodes of a .glb file, from its JSON chunk. */
function nodesOf(url: string): GltfNode[] {
  const file = readFileSync(`public${url}`);
  const json = file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8');
  return (JSON.parse(json) as { nodes: GltfNode[] }).nodes;
}

describe('model specs', () => {
  it('holds the spark by the axis of its engine, where its trail starts', () => {
    const { url, pivot } = MODEL_SPECS.spark;
    const [x, y] = nodesOf(url).find(({ name }) => name === 'flame_0')?.translation ?? [NaN, NaN];
    expect(pivot.x).toBeCloseTo(x, 2);
    expect(pivot.y).toBeCloseTo(y, 2);
  });
});
