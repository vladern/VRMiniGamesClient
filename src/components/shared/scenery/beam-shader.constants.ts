/** Search light: a cone that fades with the distance to its lamp and towards its sides. */
export const BEAM_VERTEX = `
  varying float vFar;
  varying float vSide;
  varying vec3 vTint;
  void main() {
    vFar = uv.y;
    vTint = instanceColor;
    vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vSide = abs(dot(n, normalize(at.xyz)));
    gl_Position = projectionMatrix * at;
  }
`;

export const BEAM_FRAGMENT = `
  varying float vFar;
  varying float vSide;
  varying vec3 vTint;
  void main() {
    float light = pow(1.0 - vFar, 2.0) * smoothstep(0.0, 1.0, vSide * vSide) * smoothstep(0.0, 0.06, vFar);
    gl_FragColor = vec4(vTint * light, 1.0);
    #include <colorspace_fragment>
  }
`;
