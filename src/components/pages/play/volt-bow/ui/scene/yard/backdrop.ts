import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { BACKDROP, VIEW_DEG, VIEW_FRAGMENT, VIEW_VERTEX } from './backdrop.constants';

const RAD = Math.PI / 180;
/** Angle of the front in the ball of three.js, once mirrored to look at it from inside. */
const FRONT = 1.5 * Math.PI;

/** The ruins, the mountains and the sky beyond the yard: two pictures so far away that they never get closer. */
export class Backdrop {
  readonly group: ThreeObject;
  private readonly domes: ThreeObject[];
  private readonly night = { value: 0 };

  constructor(private readonly T: Three) {
    const { side, up, down } = VIEW_DEG;
    const sky = this.dome(BACKDROP.sky, 0, new T.SphereGeometry(1, 48, 24, FRONT - Math.PI));
    const view = this.dome(BACKDROP.view, 1, new T.SphereGeometry(1, 64, 20, FRONT - side * RAD, 2 * side * RAD, (90 - up) * RAD, (up - down) * RAD));
    this.domes = [sky, view];
    this.group = new T.Group();
    this.group.add(sky, view);
  }

  /** From 0, the sunset, to 1, dark enough for the fireworks. */
  darken(night: number): void {
    this.night.value = night;
  }

  dispose(): void {
    for (const { geometry, material } of this.domes) {
      geometry.dispose();
      material.uniforms.map.value.dispose();
      material.dispose();
    }
  }

  private dome(url: string, melt: number, ball: ThreeObject): ThreeObject {
    const { T } = this;
    const map = new T.TextureLoader().load(url);
    map.colorSpace = T.SRGBColorSpace;
    const material = new T.ShaderMaterial({ vertexShader: VIEW_VERTEX, fragmentShader: VIEW_FRAGMENT, uniforms: { map: { value: map }, melt: { value: melt }, night: this.night }, transparent: melt > 0, depthWrite: false });
    const mesh = new T.Mesh(ball.scale(-1, 1, 1), material);
    mesh.frustumCulled = false;
    // The view goes before anything else that is see-through.
    mesh.renderOrder = -1;
    return mesh;
  }
}
