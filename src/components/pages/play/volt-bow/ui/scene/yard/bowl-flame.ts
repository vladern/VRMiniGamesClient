import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { BOWL_REST_S } from '../../../domain/volt-bow.constants';
import type { Vec3 } from '../../../domain/volt-bow.types';
import { FLAME_GLSL } from './flame-shader.constants';

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    // It turns with the eye around the vertical only, like a real flame, and comes a bit forward so that the logs don't hide it.
    vec3 at = vec3(modelMatrix[3]);
    vec2 to = normalize(cameraPosition.xz - at.xz);
    at += vec3(to.y, 0.0, -to.x) * position.x + vec3(0.0, position.y, 0.0) + vec3(to.x, 0.0, to.y) * 0.1;
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;

const FRAGMENT = `
  uniform float time;
  uniform float power;
  varying vec2 vUv;

  ${FLAME_GLSL}
  void main() {
    gl_FragColor = vec4(flame(vUv, time, power), 1.0);
    #include <colorspace_fragment>
  }
`;

/** The fire of the brazier. It goes low after lighting an arrow and grows back. */
export class BowlFlame {
  readonly mesh: ThreeObject;
  private readonly uniforms = { time: { value: 0 }, power: { value: 1 } };

  constructor(T: Three, at: Vec3) {
    const material = new T.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: this.uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    });
    this.mesh = new T.Mesh(new T.PlaneGeometry(0.34, 0.56).translate(0, 0.28, 0), material);
    this.mesh.position.set(at.x, at.y - 0.06, at.z);
    this.mesh.frustumCulled = false;
  }

  draw(bowlS: number, dt: number): void {
    this.uniforms.time.value += dt;
    const grown = 1 - bowlS / BOWL_REST_S;
    this.uniforms.power.value = bowlS > 0 ? grown * 0.45 : Math.min(1, this.uniforms.power.value + dt * 3);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
