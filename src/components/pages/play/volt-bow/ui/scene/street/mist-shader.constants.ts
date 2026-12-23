export const MIST_VERTEX = `
  varying vec2 vAt;
  void main() {
    vAt = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Slow banks of mist lit by the neon of the streets below. */
export const MIST_FRAGMENT = `
  uniform float time;
  uniform vec3 low;
  uniform vec3 high;
  varying vec2 vAt;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    vec2 p = vAt * 0.11 + vec2(time * 0.03, time * 0.012);
    float bank = noise(p) * 0.6 + noise(p * 2.7 - time * 0.02) * 0.28 + noise(p * 6.1) * 0.12;
    float far = smoothstep(8.0, 60.0, length(vAt));
    vec3 color = mix(low, high, smoothstep(0.3, 0.8, bank) * 0.75 + far * 0.25);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;
