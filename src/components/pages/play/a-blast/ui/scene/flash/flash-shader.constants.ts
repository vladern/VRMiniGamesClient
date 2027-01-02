/**
 * Flat pieces of light. `look`: age from 0 to 1, seed, kind (0 flame, 1 glow, 2 ring, 3 spark) and power.
 * Flames and sparks run along the Z axis of their instance and turn around it to face each eye; glows face the eye;
 * rings stay across the barrel.
 */
export const FLASH_VERTEX = `
  attribute vec4 look;
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec3 vTint;
  void main() {
    vUv = vec2(position.x * 2.0, position.y + 0.5);
    vLook = look;
    vTint = instanceColor;
    mat4 toView = modelViewMatrix * instanceMatrix;
    vec4 at = toView * vec4(0.0, 0.0, 0.0, 1.0);
    if (look.z > 0.5 && look.z < 1.5) {
      at.xy += position.xy * length(toView[0].xyz);
    } else if (look.z > 1.5 && look.z < 2.5) {
      at = toView * vec4(position.xy, 0.0, 1.0);
    } else {
      vec3 along = toView[2].xyz;
      vec3 side = cross(along, at.xyz + along * 0.5);
      side /= max(length(side), 1e-5);
      at.xyz += along * vUv.y + side * position.x * length(toView[0].xyz);
    }
    gl_Position = projectionMatrix * at;
  }
`;

export const FLASH_FRAGMENT = `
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
    float age = vLook.x;
    vec3 light;
    if (vLook.z > 2.5) {
      float body = (1.0 - abs(vUv.x)) * smoothstep(0.0, 0.5, vUv.y) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
      light = mix(vTint, vec3(1.0), 0.6) * body * (1.0 - age);
    } else if (vLook.z > 0.5) {
      float r = length(vec2(vUv.x, vUv.y * 2.0 - 1.0));
      if (r > 1.0) discard;
      if (vLook.z > 1.5) {
        float edge = 1.0 - smoothstep(0.0, mix(0.22, 0.06, age), abs(r - 0.8));
        light = mix(vTint, vec3(1.0), edge * 0.4) * edge * (1.0 - age) * (1.0 - age);
      } else {
        float soft = (1.0 - r) * (1.0 - r);
        light = mix(vTint, vec3(1.0), smoothstep(0.45, 0.95, soft)) * (soft * 0.55 + pow(1.0 - r, 7.0)) * (1.0 - age);
      }
    } else {
      float u = vUv.y;
      // Narrow in the barrel and open at the end, where every thread of the flame has its own length.
      float thread = noise(vec2(vUv.x * 4.5 + vLook.y * 37.0, u * 1.3 + vLook.y * 91.0 - age)) * 0.6
        + noise(vec2(vUv.x * 11.0 - vLook.y * 53.0, u * 2.5 - age * 2.0)) * 0.4;
      float curl = noise(vec2(vUv.x * 2.5 + vLook.y * 19.0, u * 6.0 - age * 6.0));
      float across = abs(vUv.x + (curl - 0.5) * 0.45 * u) / mix(0.14, 0.9, smoothstep(0.0, 0.8, u));
      float body = 1.0 - smoothstep(0.1, 1.0, across);
      float tip = 0.3 + thread * 1.05 - across * 0.3;
      body *= 1.0 - smoothstep(tip - 0.32, tip, u);
      // It lets go of the barrel as it gets old.
      body *= smoothstep(age * 0.75 - 0.15, age * 0.75 + 0.05, u) * (1.0 - smoothstep(0.92, 1.0, u));
      float heat = body * (1.3 - u * 0.8 - age * 0.55);
      light = mix(vTint * vTint * 0.8, vTint, smoothstep(0.05, 0.45, heat));
      light = mix(light, vec3(1.0), smoothstep(0.5, 1.0, heat)) * smoothstep(0.0, 0.6, body) * (1.0 - age * age) * 1.15;
    }
    gl_FragColor = vec4(light * vLook.w, 1.0);
    #include <colorspace_fragment>
  }
`;
