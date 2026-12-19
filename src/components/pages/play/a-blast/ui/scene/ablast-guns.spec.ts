import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { muzzleShift } from './ablast-guns';
import { AIM, BARREL_AXIS, BARREL_PITCH_RAD, GUNS, MUZZLE } from './ablast-guns.constants';
import { WEAPONS } from '../../domain/ablast-weapons.constants';

/** Furthest point of a GLB along the barrel, from its POSITION accessors (models have no node transforms). */
function tipAlongBarrel(path: string): number {
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength));
  const bin = 28 + jsonLength;
  let tip = -Infinity;
  for (const mesh of gltf.meshes) {
    for (const prim of mesh.primitives) {
      const acc = gltf.accessors[prim.attributes.POSITION];
      const view = gltf.bufferViews[acc.bufferView];
      const start = bin + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
      for (let i = 0; i < acc.count; i++) {
        const at = start + i * (view.byteStride ?? 12);
        tip = Math.max(tip, file.readFloatLE(at + 4) * BARREL_AXIS.y + file.readFloatLE(at + 8) * BARREL_AXIS.z);
      }
    }
  }
  return tip;
}

describe('ablast guns', () => {
  it('covers every weapon', () => {
    expect(GUNS.map((g) => g.weapon).sort()).toEqual(Object.keys(WEAPONS).sort());
  });

  for (const gun of GUNS) {
    it(`${gun.weapon}: the flash points where the shot goes`, () => {
      const shift = muzzleShift(gun.reach);
      const from = { y: MUZZLE.y + shift.y, z: MUZZLE.z + shift.z };
      const to = { y: AIM.y + shift.y, z: AIM.z + shift.z };
      const len = Math.hypot(to.y - from.y, to.z - from.z);
      // -Z pitched around X.
      expect(Math.sin(BARREL_PITCH_RAD)).toBeCloseTo((to.y - from.y) / len, 3);
      expect(-Math.cos(BARREL_PITCH_RAD)).toBeCloseTo((to.z - from.z) / len, 3);
    });
  }

  for (const gun of GUNS.filter((g) => g.reach > 0)) {
    it(`${gun.weapon}: the muzzle sits on the tip of its model`, () => {
      const path = `public${gun.model.slice(4, -1)}`;
      const shift = muzzleShift(gun.reach);
      // Hand space is the model moved by (0, 0.015, 0.03).
      const muzzle = (MUZZLE.y + shift.y - 0.015) * BARREL_AXIS.y + (MUZZLE.z + shift.z - 0.03) * BARREL_AXIS.z;
      expect(tipAlongBarrel(path)).toBeCloseTo(muzzle, 2);
    });
  }
});
