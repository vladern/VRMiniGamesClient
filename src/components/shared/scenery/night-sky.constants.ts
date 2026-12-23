/** Sky dome drawn at the far end of the view, around the eye. */
export const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    vec4 at = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
    gl_Position = at.xyww;
  }
`;

/** City glow at the horizon, stars, and thin clouds lit from below. Mirrored under the horizon for the wet floors. */
export const SKY_FRAGMENT = `
  uniform vec3 low;
  uniform vec3 high;
  uniform vec3 haze;
  varying vec3 vWay;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(vec3(i, 1.0)), hash(vec3(i + vec2(1, 0), 1.0)), f.x),
               mix(hash(vec3(i + vec2(0, 1), 1.0)), hash(vec3(i + vec2(1, 1), 1.0)), f.x), f.y);
  }

  void main() {
    vec3 way = normalize(vWay);
    float up = abs(way.y);
    vec3 color = mix(low, high, smoothstep(0.0, 0.65, up));
    color += haze * exp(-up * 7.0);
    vec2 p = way.xz / (up + 0.22) * 1.6;
    float cloud = noise(p) * 0.55 + noise(p * 2.3 + 4.0) * 0.3 + noise(p * 5.1) * 0.15;
    color += haze * 0.35 * smoothstep(0.48, 0.85, cloud) * exp(-up * 2.0);
    vec3 cell = floor(way * 130.0);
    float seed = hash(cell);
    float near = 1.0 - smoothstep(0.1, 0.42, length(fract(way * 130.0) - 0.5));
    color += vec3(0.75, 0.85, 1.0) * step(0.9965, seed) * near * smoothstep(0.12, 0.5, up) * (0.4 + 200.0 * (seed - 0.9965));
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;
