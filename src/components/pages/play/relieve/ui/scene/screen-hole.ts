import type { ScreenShape } from '../../domain/room/screen-shape.types';
import { screenGeometry } from './screen-geometry';
import { THREE } from './three';

const VERTEX = /* glsl */ `
in vec3 position;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = /* glsl */ `
precision mediump float;
out vec4 color;
void main() {
  color = vec4(0.0);
}`;

/** The film has a layer behind the one of the room, and is seen through here. So what is nearer than the screen covers it. */
export class ScreenHole {
  private readonly material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, blending: THREE.NoBlending, transparent: true });
  readonly mesh = new THREE.Mesh(undefined, this.material);

  constructor() {
    this.mesh.visible = false;
    // After the room, and before the panel and the names.
    this.mesh.renderOrder = -1;
  }

  setShape(shape: ScreenShape): void {
    this.mesh.geometry.dispose();
    this.mesh.geometry = screenGeometry(shape);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
