export const MAX_RIPPLES = 6;

export const BARRIER_VERTEX = `
  varying vec2 vAt;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vAt = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** A curtain of hexagons: thin where it is whole, torn and red when little is left. `ripples` holds x, y, age and strength. */
export const BARRIER_FRAGMENT = `
  uniform float time;
  uniform float health;
  uniform vec4 ripples[${MAX_RIPPLES}];
  varying vec2 vAt;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  vec3 hexagon(vec2 p) {
    vec2 s = vec2(1.0, 1.7320508);
    vec2 a = mod(p, s) - s * 0.5;
    vec2 b = mod(p - s * 0.5, s) - s * 0.5;
    vec2 g = dot(a, a) < dot(b, b) ? a : b;
    vec2 q = abs(g);
    return vec3(max(q.x, dot(q, vec2(0.5, 0.8660254))), p - g);
  }

  void main() {
    vec3 hex = hexagon(vAt * 4.2);
    float line = smoothstep(0.42, 0.5, hex.x);
    float seed = hash(floor(hex.yz * 3.0 + 0.5));
    vec3 whole = vec3(0.10, 0.85, 1.0);
    vec3 worn = vec3(1.0, 0.55, 0.12);
    vec3 dying = vec3(1.0, 0.12, 0.2);
    vec3 color = health > 0.5 ? mix(worn, whole, (health - 0.5) * 2.0) : mix(dying, worn, health * 2.0);
    float light = 0.006 + 0.11 * line + 0.03 * step(0.82, fract(seed + time * 0.22));
    float hit = 0.0;
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 r = ripples[i];
      if (r.z > 1.0) continue;
      float away = distance(vAt, r.xy);
      float wave = exp(-pow((away - r.z * 1.9) * 5.0, 2.0)) + exp(-away * 4.0) * (1.0 - r.z);
      hit += wave * (1.0 - r.z) * r.w;
    }
    light += hit * (0.25 + 0.75 * line);
    float gone = step(seed, 0.9 - health * 2.2) * step(0.25, fract(seed * 7.0 + time * 0.9));
    light *= 1.0 - gone * 0.9;
    float edge = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x);
    light += (1.0 - edge) * 0.2 + (smoothstep(0.94, 1.0, vUv.y) + smoothstep(0.05, 0.0, vUv.y)) * 0.35;
    gl_FragColor = vec4((color + hit * 0.35) * light, 1.0);
    #include <colorspace_fragment>
  }
`;
