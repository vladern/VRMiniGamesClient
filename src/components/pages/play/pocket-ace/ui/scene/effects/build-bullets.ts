import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { PALETTE } from '../pocket-ace-palette.constants';

const VERTEX = /* glsl */ `
varying float vFacing;
void main() {
  vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vec3 turned = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
  vFacing = dot(turned, normalize(-at.xyz));
  gl_Position = projectionMatrix * at;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 tint;
varying float vFacing;
void main() {
  // Hot in the middle and dark at the rim, so bullets in front of each other can be told apart.
  vec3 color = mix(tint, vec3(1.0, 0.92, 0.97), smoothstep(0.78, 0.97, vFacing));
  color *= mix(0.12, 1.0, smoothstep(0.18, 0.42, vFacing));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

/** Every enemy bullet in a single draw call. */
export function buildBullets(T: Three, max: number): ThreeObject {
  const material = new T.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { tint: { value: new T.Color(PALETTE.bullet) } },
  });
  // Smooth normals: the shader draws the light, not the facets.
  const mesh = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), material, max);
  mesh.count = 0;
  mesh.frustumCulled = false;
  return mesh;
}
