import type { ScreenShape } from '../../domain/room/screen-shape.types';
import { EYE_FRAGMENT } from './film-shader';
import { FilmUniforms } from './film-uniforms';
import type { FilmView } from './film-view.types';
import { screenGeometry } from './screen-geometry';
import { THREE } from './three';

const VERTEX = /* glsl */ `
in vec3 position;
in vec2 uv;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** The cinema screen as part of the room, for headsets without layers: one mesh per eye, on the layers three.js gives to each eye. */
export class StereoScreen {
  readonly group = new THREE.Group();
  private readonly film = new FilmUniforms();
  private readonly meshes = [1, -1].map((side, index) => {
    const material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERTEX,
      fragmentShader: EYE_FRAGMENT,
      uniforms: { ...this.film, side: { value: side } },
      blending: THREE.NoBlending,
    });
    const mesh = new THREE.Mesh(undefined, material);
    mesh.layers.set(index + 1);
    this.group.add(mesh);
    return mesh;
  });

  setShape(shape: ScreenShape): void {
    const geometry = screenGeometry(shape);
    this.meshes[0].geometry.dispose();
    for (const mesh of this.meshes) mesh.geometry = geometry;
  }

  show(view: FilmView): void {
    this.film.set(view);
  }

  dispose(): void {
    this.meshes[0].geometry.dispose();
    for (const { material } of this.meshes) material.dispose();
  }
}
