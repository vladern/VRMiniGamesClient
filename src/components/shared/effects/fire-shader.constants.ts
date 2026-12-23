/** Squares that always face the eye. `look`: age from 0 to 1, seed, kind (0 fire, 1 shock ring, 2 flash) and spin. */
export const FIRE_VERTEX = `
  attribute vec4 look;
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec3 vTint;
  void main() {
    vUv = position.xy * 2.0;
    vLook = look;
    vTint = instanceColor;
    float size = length(instanceMatrix[0].xyz);
    vec4 center = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
    float c = cos(look.w), s = sin(look.w);
    center.xy += mat2(c, s, -s, c) * position.xy * size;
    gl_Position = projectionMatrix * center;
  }
`;

export const FIRE_FRAGMENT = `
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec3 vTint;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;
    float age = vLook.x;
    vec3 color;
    if (vLook.z > 1.5) {
      float star = pow(1.0 - r, 3.0) + 0.5 * pow(max(0.0, 1.0 - r), 1.5) * (0.02 / (abs(vUv.x * vUv.y) + 0.02));
      color = mix(vec3(1.0), vTint, smoothstep(0.1, 0.8, r)) * star * (1.0 - age);
    } else if (vLook.z > 0.5) {
      float width = mix(0.16, 0.03, age);
      float edge = 1.0 - smoothstep(0.0, width, abs(r - 0.92 + width));
      float inside = smoothstep(0.35, 0.9, r) * 0.16;
      color = mix(vTint, vec3(1.0), edge * 0.3) * (edge + inside) * pow(1.0 - age, 1.4);
    } else {
      vec2 p = vUv * 2.3 + vLook.y * 17.0;
      float n = noise(p) * 0.6 + noise(p * 2.3 - age * 2.0) * 0.4;
      // The fire is eaten from the outside in as it gets old.
      float body = smoothstep(0.0, 0.35, n + 0.55 - r * 0.75 - age * 1.05);
      float heat = clamp(body * (1.25 - age) + (0.35 - r) * (1.0 - age), 0.0, 1.0);
      color = mix(vTint * 0.35, vTint, smoothstep(0.1, 0.45, heat));
      color = mix(color, vec3(1.0, 0.62, 0.2), smoothstep(0.5, 0.95, heat));
      color *= body * (1.0 - age * age) * 0.62;
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;
