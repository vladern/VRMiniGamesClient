export const MIST_VERTEX = `
  attribute float layer;
  varying vec2 vAt;
  varying vec2 vUv;
  varying float vLayer;
  void main() {
    vAt = position.xz;
    vUv = uv;
    vLayer = layer;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Slow banks of mist in the pit, lit by the last sun. They fade towards its walls. */
export const MIST_FRAGMENT = `
  uniform float time;
  uniform vec3 low;
  uniform vec3 high;
  varying vec2 vAt;
  varying vec2 vUv;
  varying float vLayer;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    vec2 p = vAt * vec2(0.22, 0.4) + vec2(time * 0.05 * (1.0 + vLayer * 0.4), vLayer * 7.3);
    float bank = noise(p) * 0.62 + noise(p * 2.6 - time * 0.03) * 0.38;
    vec2 edge = smoothstep(vec2(0.0), vec2(0.06, 0.18), min(vUv, 1.0 - vUv));
    float thick = smoothstep(0.22 + vLayer * 0.09, 0.85, bank) * edge.x * edge.y;
    gl_FragColor = vec4(mix(low, high, bank), thick * 0.72);
    #include <colorspace_fragment>
  }
`;
