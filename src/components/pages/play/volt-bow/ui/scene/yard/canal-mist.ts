import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { MIST } from '../palette.constants';
import { MIST_FRAGMENT, MIST_VERTEX } from './mist-shader.constants';

/** The pit under the bridge, and the heights of the banks of mist in it, from the lowest. */
const PIT = { x: 4, z: -22, wide: 36, deep: 6 };
const LAYERS_Y = [-5.75, -5.3, -4.85, -4.4];

/** Mist in the pit: a few sheets that slide over each other, in one mesh. The robots wade through it. */
export class CanalMist {
  readonly mesh: ThreeObject;
  private readonly time = { value: 0 };

  constructor(T: Three) {
    const at: number[] = [];
    const uv: number[] = [];
    const layer: number[] = [];
    LAYERS_Y.forEach((y, i) => {
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        at.push(PIT.x + (u - 0.5) * PIT.wide, y, PIT.z - (v - 0.5) * PIT.deep);
        uv.push(u, v);
        layer.push(i);
      }
    });
    const sheets = new T.BufferGeometry();
    sheets.setAttribute('position', new T.Float32BufferAttribute(at, 3));
    sheets.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    sheets.setAttribute('layer', new T.Float32BufferAttribute(layer, 1));
    const uniforms = { time: this.time, low: { value: new T.Color(MIST.low) }, high: { value: new T.Color(MIST.high) } };
    this.mesh = new T.Mesh(sheets, new T.ShaderMaterial({ vertexShader: MIST_VERTEX, fragmentShader: MIST_FRAGMENT, uniforms, transparent: true, depthWrite: false }));
  }

  draw(nowS: number): void {
    this.time.value = nowS;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
