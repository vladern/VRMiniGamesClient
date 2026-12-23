/** Last light of the day: the colors of the light that is baked in the yard (see scripts/blender/build_bow_yard.py). */
export const DUSK_FRAGMENT = `
  uniform vec3 sun;
  varying vec3 vWay;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    vec3 way = normalize(vWay);
    float up = max(way.y, 0.0);
    float near = max(dot(way, sun), 0.0);
    vec3 color = mix(vec3(0.62, 0.25, 0.20), vec3(0.42, 0.19, 0.25), smoothstep(0.0, 0.09, up));
    color = mix(color, vec3(0.17, 0.13, 0.27), smoothstep(0.06, 0.26, up));
    color = mix(color, vec3(0.035, 0.055, 0.14), smoothstep(0.2, 0.75, up));
    color += vec3(0.55, 0.22, 0.07) * pow(near, 5.0) * (1.0 - smoothstep(0.0, 0.5, up)) + vec3(0.5, 0.3, 0.14) * pow(near, 60.0);
    vec2 p = way.xz / (up + 0.16);
    p = vec2(p.x * 0.55 + p.y * 0.2, p.y * 1.7);
    float cloud = noise(p) * 0.55 + noise(p * 2.3 + 4.0) * 0.3 + noise(p * 5.1) * 0.15;
    float veil = smoothstep(0.5, 0.82, cloud) * smoothstep(0.02, 0.14, up) * (1.0 - smoothstep(0.35, 0.8, up));
    color = mix(color, vec3(0.62, 0.27, 0.24) + vec3(0.3, 0.14, 0.05) * near, veil * 0.55);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;
