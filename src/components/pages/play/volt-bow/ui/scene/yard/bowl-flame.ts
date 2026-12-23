import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { BOWL, BOWL_REST_S } from '../../../domain/volt-bow.constants';

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    // It turns with the eye around the vertical only, like a real flame.
    vec3 at = vec3(modelMatrix[3]);
    vec2 to = normalize(cameraPosition.xz - at.xz);
    at += vec3(to.y, 0.0, -to.x) * position.x + vec3(0.0, position.y, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;

const FRAGMENT = `
  uniform float time;
  uniform float power;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y / (0.25 + 0.75 * power));
    float turbulence = noise(vec2(p.x * 3.0, p.y * 3.0 - time * 2.6)) * 0.6 + noise(vec2(p.x * 7.0, p.y * 6.0 - time * 4.4)) * 0.4;
    float width = 0.72 * (1.0 - p.y) + 0.02;
    float body = smoothstep(width, width * 0.15, abs(p.x + (turbulence - 0.5) * 0.7 * p.y));
    float heat = body * smoothstep(1.0, 0.25, p.y + turbulence * 0.35) * smoothstep(0.0, 0.08, p.y);
    vec3 color = mix(vec3(1.0, 0.16, 0.32), vec3(1.0, 0.62, 0.16), smoothstep(0.15, 0.6, heat));
    color = mix(color, vec3(1.0, 0.95, 0.75), smoothstep(0.6, 1.0, heat));
    gl_FragColor = vec4(color * heat * (0.25 + 0.75 * power) * 1.05, 1.0);
    #include <colorspace_fragment>
  }
`;

/** The plasma of the bowl. It goes low after lighting an arrow and grows back. */
export class BowlFlame {
  readonly mesh: ThreeObject;
  private readonly uniforms = { time: { value: 0 }, power: { value: 1 } };

  constructor(T: Three) {
    const material = new T.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: this.uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    });
    this.mesh = new T.Mesh(new T.PlaneGeometry(0.28, 0.4).translate(0, 0.2, 0), material);
    this.mesh.position.set(BOWL.x, BOWL.y - 0.06, BOWL.z);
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
