import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { InstancePool } from '../../../../../../shared/effects/instance-pool';
import { burstDirection } from '../../../../../../shared/effects/throw-path';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { VISOR_ORDER } from '../ablast-visor.constants';
import { FLASH_FRAGMENT, FLASH_VERTEX } from './flash-shader.constants';
import { flashTongues } from './flash-tongues';
import { FLASH_LOOKS } from './flash-tongues.constants';

const FLAME = 0;
const GLOW = 1;
const RING = 2;
const SPARK = 3;
const MAX_PIECES = 24;
const SPARK_REACH_M = 0.34;

/** The flash of one gun, in a single draw call. It starts at its own origin and goes to -Z. */
export class MuzzleFlash {
  readonly mesh: ThreeObject;
  private readonly pieces: InstancePool;

  constructor(T: Three, private readonly isCalm: boolean) {
    this.pieces = new InstancePool(
      T,
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: FLASH_VERTEX,
        fragmentShader: FLASH_FRAGMENT,
      }),
      MAX_PIECES
    );
    this.mesh = this.pieces.mesh;
    // Like the gun it comes from, the flash goes in front of the visor.
    this.mesh.renderOrder = VISOR_ORDER + 1;
  }

  /** `age` goes from 0 to 1; `shot` counts the shots of the gun. */
  draw(weapon: AblastWeaponId, shotColor: string, shot: number, age: number): void {
    const look = FLASH_LOOKS[weapon];
    const color = look.color ?? shotColor;
    this.pieces.begin();
    this.flat(-look.glow * 0.12, look.glow * (0.8 + 0.4 * age), color, GLOW, age);
    if (!this.isCalm) {
      const grown = 0.6 + 0.4 * (1 - (1 - age) ** 3);
      for (const { dir, length, width, power, seed } of flashTongues(weapon, shot)) {
        this.along(dir, 0, length * grown, width * grown, color, [age, seed, FLAME, power]);
      }
      if (look.ring > 0) this.flat(-0.03 - 0.1 * age, look.ring * (0.25 + 0.75 * Math.sqrt(age)), color, RING, age);
      this.drawSparks(look.sparks, color, shot, age);
    }
    this.pieces.end();
  }

  hide(): void {
    this.mesh.visible = false;
  }

  dispose(): void {
    this.pieces.dispose();
  }

  private drawSparks(count: number, color: string, shot: number, age: number): void {
    for (let i = 0; i < count; i++) {
      const [x, y, z] = burstDirection(i, count, shot * 1.7);
      const ahead = -Math.abs(z) - 0.9;
      const size = Math.hypot(x, y, ahead);
      const reach = SPARK_REACH_M * (0.6 + 0.4 * Math.abs(z));
      this.along([x / size, y / size, ahead / size], reach * Math.sqrt(age), 0.045, 0.005, color, [age, 0, SPARK, 1]);
    }
  }

  /** A piece that runs along `dir`, from `start` metres out of the barrel. */
  private along(
    [x, y, z]: readonly [number, number, number],
    start: number,
    length: number,
    width: number,
    color: string,
    look: readonly number[]
  ): void {
    const { next } = this.pieces;
    next.position.set(x * start, y * start, z * start);
    next.lookAt(x * (start + 1), y * (start + 1), z * (start + 1));
    next.scale.set(width, width, length);
    this.pieces.push(color, 1, look);
  }

  private flat(z: number, size: number, color: string, kind: number, age: number): void {
    const { next } = this.pieces;
    next.position.set(0, 0, z);
    next.rotation.set(0, 0, 0);
    next.scale.setScalar(size);
    this.pieces.push(color, 1, [age, 0, kind, 1]);
  }
}
