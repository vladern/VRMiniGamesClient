import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { BOWL_REST_S } from '../../../domain/volt-bow.constants';
import type { Vec3 } from '../../../domain/volt-bow.types';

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

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y / (0.25 + 0.75 * power));
    float slow = noise(vec2(p.x * 1.8, p.y * 1.7 - time * 1.8));
    float quick = noise(vec2(p.x * 4.2 + 9.0, p.y * 3.2 - time * 3.6));
    // Tongues that lean more the higher they are, and tear at the tip.
    float lean = p.x + ((slow - 0.5) * 1.5 + (quick - 0.5) * 0.5) * p.y;
    float width = 0.62 * sqrt(max(0.0, 1.0 - p.y)) * (0.55 + 0.45 * smoothstep(0.0, 0.25, p.y));
    float body = smoothstep(width, width * 0.2, abs(lean));
    float heat = body * (1.0 - smoothstep(0.25, 1.0, p.y + (quick * 0.7 + slow * 0.5) * 0.55)) * smoothstep(0.0, 0.06, p.y);
    vec3 color = mix(vec3(1.0, 0.15, 0.02), vec3(1.0, 0.50, 0.08), smoothstep(0.15, 0.6, heat));
    color = mix(color, vec3(1.0, 0.88, 0.55), smoothstep(0.6, 1.0, heat));
    gl_FragColor = vec4(color * min(1.0, heat * 1.7) * (0.25 + 0.75 * power) * 1.1, 1.0);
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
