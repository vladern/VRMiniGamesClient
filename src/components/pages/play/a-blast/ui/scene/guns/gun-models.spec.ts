import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GUNS, HAND_MODEL, SHIELD_MODEL } from '../ablast-guns.constants';

/** The rigs look for the bones by name, and a missing one is skipped without a word. */
const BONES: Record<string, readonly string[]> = {
  pulse: [],
  spread: ['drum', 'petal0', 'petal1', 'petal2', 'petal3', 'petal4', 'petal5'],
  rapid: ['barrels'],
  rail: ['rail-top', 'rail-bottom', 'coil'],
};
const FINGERS = ['index', 'middle', 'ring', 'little', 'thumb'];

function read(url: string): { joints: string[]; bones: { name: string; rotation?: number[] }[]; triangles: number; meshes: number } {
  const file = readFileSync(`public${url}`);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
  const bones = gltf.skins[0].joints.map((i: number) => gltf.nodes[i]);
  const parts = gltf.meshes.flatMap((mesh: { primitives: { indices: number }[] }) => mesh.primitives);
  return {
    bones,
    joints: bones.map((bone: { name: string }) => bone.name),
    meshes: parts.length,
    triangles: parts.reduce((sum: number, part: { indices: number }) => sum + gltf.accessors[part.indices].count / 3, 0),
  };
}

describe('gun and hand models', () => {
  for (const { weapon, model } of GUNS) {
    it(`${weapon}: has the bones that move, in one light mesh`, () => {
      const { joints, bones, meshes, triangles } = read(model);
      expect(joints).toEqual(expect.arrayContaining(['frame', 'trigger', 'slide', ...BONES[weapon]]));
      expect(meshes).toBe(1);
      expect(triangles).toBeLessThan(9000);
      // The pieces turn around the axes of the build frame, so at rest they must not be turned.
      for (const bone of bones) if (bone.name !== 'frame') expect(bone.rotation ?? [0, 0, 0, 1]).toEqual([0, 0, 0, 1].map((n) => expect.closeTo(n, 3)));
    });
  }

  it('deflector handle: has the four arms that unfold, in one light mesh', () => {
    const { joints, meshes, triangles } = read(SHIELD_MODEL);
    expect(joints).toEqual(expect.arrayContaining(['frame', 'prong0', 'prong1', 'prong2', 'prong3']));
    expect(meshes).toBe(1);
    expect(triangles).toBeLessThan(9000);
  });

  it('hand: has three bones in each finger and a wrist', () => {
    const { joints, meshes, triangles } = read(HAND_MODEL);
    const fingers = FINGERS.flatMap((finger) => [1, 2, 3].map((bone) => finger + bone));
    expect(joints).toEqual(expect.arrayContaining(['palm', 'arm', ...fingers]));
    expect(meshes).toBe(1);
    expect(triangles).toBeLessThan(9000);
  });
});
