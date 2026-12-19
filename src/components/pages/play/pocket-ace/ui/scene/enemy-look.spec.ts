import { describe, expect, it, vi } from 'vitest';
import { HIT_FLASH_S } from '../../domain/pocket-ace.constants';
import type { PocketAceEnemy } from '../../domain/pocket-ace.types';
import { aimEnemy, lightEnemy } from './enemy-look';

const enemy = (over: Partial<PocketAceEnemy>): PocketAceEnemy =>
  ({ kind: 'bloom', pos: { x: 1, y: 2, z: 3 }, vel: { x: 0, y: 0, z: 1 }, fireS: 1, flashS: 0, ...over }) as PocketAceEnemy;

const model = () => {
  const material = { emissiveIntensity: 0, color: { setScalar: vi.fn() } };
  const mesh = { position: { set: vi.fn() }, lookAt: vi.fn(), rotateX: vi.fn(), rotateZ: vi.fn(), userData: { isModel: true, material } };
  return { mesh, material };
};

describe('enemy look', () => {
  it('points a spark where it flies and the rest at the ship', () => {
    const ship = { x: 0, y: 1, z: 0 };
    const spark = model();
    aimEnemy(spark.mesh, enemy({ kind: 'spark' }), ship, 0);
    expect(spark.mesh.lookAt).toHaveBeenCalledWith(1, 2, 4);
    const fan = model();
    aimEnemy(fan.mesh, enemy({ kind: 'fan' }), ship, 0);
    expect(fan.mesh.lookAt).toHaveBeenCalledWith(0, 1, 0);
  });

  it('glows before firing and brightens the armor when hit', () => {
    const { mesh, material } = model();
    lightEnemy(mesh, enemy({}));
    expect(material.emissiveIntensity).toBe(1);
    lightEnemy(mesh, enemy({ fireS: 0.1 }));
    expect(material.emissiveIntensity).toBe(2.4);
    lightEnemy(mesh, enemy({ flashS: HIT_FLASH_S }));
    expect(material.emissiveIntensity).toBe(3);
    expect(material.color.setScalar).toHaveBeenLastCalledWith(6);
  });
});
