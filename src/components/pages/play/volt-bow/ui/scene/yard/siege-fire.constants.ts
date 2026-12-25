import { YARD_Y } from '../../../domain/yard.constants';
import { FLAME_GLSL } from './flame-shader.constants';

/** What blows up when the gate falls, and when. The first one takes the doors with it. */
export const BURSTS = [
  { atS: 0.35, at: { x: 8.2, y: -2.4, z: -10.5 }, size: 3.2 },
  { atS: 1.1, at: { x: 9.2, y: 0.6, z: -11.6 }, size: 1.7 },
  { atS: 1.9, at: { x: 9, y: 2.8, z: -15.4 }, size: 2.4 },
  { atS: 2.9, at: { x: 8.6, y: 0.3, z: -6.2 }, size: 1.6 },
  { atS: 4.1, at: { x: 8, y: -0.4, z: -2.4 }, size: 1.3 },
] as const;

/** Where it burns: height of the flames, and when each one catches. The fire goes from the doors to the tower and along the wall. */
export const FLAMES = [
  { atS: 0.4, x: 8.5, y: YARD_Y, z: -12.2, high: 2.8 },
  { atS: 0.5, x: 8.5, y: YARD_Y, z: -8.9, high: 3 },
  { atS: 0.9, x: 9.6, y: YARD_Y, z: -11, high: 2.3 },
  { atS: 0.8, x: 8.4, y: 0.3, z: -10.6, high: 1.5 },
  { atS: 1.1, x: 8.5, y: 0.3, z: -11.9, high: 1.7 },
  { atS: 1.2, x: 8.5, y: 0.3, z: -9.2, high: 1.6 },
  { atS: 1.9, x: 7.9, y: 2.8, z: -15.2, high: 3.2 },
  { atS: 2.1, x: 9.4, y: 2.8, z: -14.7, high: 3.6 },
  { atS: 2.4, x: 8.2, y: 2.8, z: -17.3, high: 2.7 },
  { atS: 2.3, x: 8.35, y: 0, z: -7.4, high: 1.9 },
  { atS: 2.9, x: 8.35, y: 0, z: -6, high: 2.2 },
  { atS: 3.4, x: 8.35, y: 0, z: -4.4, high: 1.6 },
  { atS: 4.1, x: 8.2, y: 0, z: -2.6, high: 1.7 },
  { atS: 5, x: 6.6, y: -0.8, z: -0.6, high: 1.3 },
] as const;
/** Each flame is made of this many sheets, one next to the other. */
export const SHEETS = 3;

/** Feet of the columns of smoke. */
export const SMOKE = [
  { atS: 0.5, x: 8.4, y: -0.6, z: -10.5, wide: 1.8 },
  { atS: 2, x: 9, y: 4, z: -15.6, wide: 2.3 },
  { atS: 3, x: 8.6, y: 1, z: -5.6, wide: 1.5 },
] as const;
export const PUFFS = 9;
export const PUFF_S = 7;
export const EMBERS = 60;

/** Sheets that turn to the eye around the vertical. `look`: seed, power and kind (0 flame, 1 ember). */
export const FLAMES_VERTEX = `
  attribute vec4 look;
  varying vec2 vUv;
  varying vec4 vLook;
  void main() {
    vUv = uv;
    vLook = look;
    vec3 at = instanceMatrix[3].xyz;
    vec2 to = normalize(cameraPosition.xz - at.xz);
    at += vec3(to.y, 0.0, -to.x) * position.x * length(instanceMatrix[0].xyz) + vec3(0.0, position.y * length(instanceMatrix[1].xyz), 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;

export const FLAMES_FRAGMENT = `
  uniform float time;
  varying vec2 vUv;
  varying vec4 vLook;
  ${FLAME_GLSL}
  void main() {
    vec3 light = vLook.z > 0.5
      ? vec3(1.0, 0.45, 0.12) * smoothstep(0.5, 0.0, length(vUv - 0.5)) * 2.0 * vLook.y
      : flame(vUv, time * 0.62 + vLook.x * 17.0, vLook.y);
    gl_FragColor = vec4(light, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Balls of smoke, always turned to the eye. `look`: seed, age from 0 to 1, spin and how thick it is. */
export const SMOKE_VERTEX = `
  attribute vec4 look;
  varying vec2 vUv;
  varying vec4 vLook;
  void main() {
    float c = cos(look.z), s = sin(look.z);
    vUv = mat2(c, s, -s, c) * position.xy * 2.0;
    vLook = look;
    vec4 center = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
    center.xy += position.xy * length(instanceMatrix[0].xyz);
    gl_Position = projectionMatrix * center;
  }
`;

export const SMOKE_FRAGMENT = `
  varying vec2 vUv;
  varying vec4 vLook;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;
    vec2 p = vUv * 1.7 + vLook.x * 13.0;
    float cloud = noise(p) * 0.6 + noise(p * 2.7) * 0.4;
    float thick = smoothstep(1.0, 0.15, r + (cloud - 0.5) * 0.9) * vLook.w;
    // Lit from under by the fire while it is young.
    vec3 color = mix(vec3(0.42, 0.13, 0.035), vec3(0.030, 0.026, 0.032), smoothstep(0.0, 0.32, vLook.y)) * (0.55 + 0.9 * cloud);
    gl_FragColor = vec4(color, thick);
    #include <colorspace_fragment>
  }
`;
