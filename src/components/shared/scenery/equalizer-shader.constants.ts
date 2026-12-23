export const EQUALIZER_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** LED bars that jump with the beat. The lower half is their reflection in the wet floor. */
export const EQUALIZER_FRAGMENT = `
  uniform float time;
  uniform float beat;
  uniform float bars;
  uniform float seed;
  varying vec2 vUv;

  float hash(float n) { return fract(sin(n * 91.345 + seed) * 47453.5453); }

  void main() {
    float x = vUv.x * bars;
    float bar = floor(x);
    float high = abs(vUv.y * 2.0 - 1.0);
    float rows = 16.0;
    float row = floor(high * rows);
    vec2 cell = abs(vec2(fract(x), fract(high * rows)) - 0.5);
    float led = step(cell.x, 0.40) * step(cell.y, 0.34);
    float wave = 0.5 + 0.5 * sin(time * (1.7 + hash(bar) * 2.6) + hash(bar + 9.0) * 6.28);
    float level = (0.16 + 0.34 * wave * (0.5 + hash(bar + 3.0)) + beat * (0.18 + 0.32 * hash(bar + floor(time * 2.0)))) * rows;
    float lit = step(row, level);
    float t = row / rows;
    vec3 color = mix(vec3(0.0, 0.75, 1.0), vec3(1.0, 0.08, 0.55), smoothstep(0.05, 0.45, t));
    color = mix(color, vec3(1.0, 0.45, 0.05), smoothstep(0.45, 0.85, t));
    float reflected = vUv.y < 0.5 ? 0.55 : 1.0;
    gl_FragColor = vec4(color * led * (lit * 0.95 + 0.035) * reflected, 1.0);
    #include <colorspace_fragment>
  }
`;
