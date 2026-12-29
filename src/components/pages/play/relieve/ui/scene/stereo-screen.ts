import type { Texture } from 'three';
import { FILM_FRAGMENT } from './film-shader';
import { screenGeometry } from './screen-shape';
import { THREE } from './three';

const VERTEX = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** The cinema screen as part of the room: one mesh per eye, on the layers three.js gives to each eye. */
export class StereoScreen {
  readonly group = new THREE.Group();
  private readonly shared = {
    image: { value: null as Texture | null },
    depthMap: { value: null as Texture | null },
    screenPlane: { value: 0.85 },
  };
  private readonly eyes = [1, -1].map((side) => ({ side, shift: { value: 0 } }));

  constructor(aspect: number) {
    const geometry = screenGeometry(aspect);
    this.eyes.forEach(({ shift }, index) => {
      const material = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: VERTEX,
        fragmentShader: FILM_FRAGMENT,
        uniforms: { ...this.shared, shift },
        blending: THREE.NoBlending,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.layers.set(index + 1);
      this.group.add(mesh);
    });
  }

  show(image: Texture, depthMap: Texture | null): void {
    this.shared.image.value = image;
    this.shared.depthMap.value = depthMap;
  }

  /** `scale` is the separation between both views as a fraction of the image width; 0 shows plain 2D. */
  setRelief(scale: number, screenPlane: number): void {
    this.shared.screenPlane.value = screenPlane;
    for (const { side, shift } of this.eyes) shift.value = this.shared.depthMap.value ? (side * scale) / 2 : 0;
  }
}
