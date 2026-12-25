/** `flame(uv, time, power)`: light of a tongue of fire that stands on the lower side of a square. */
export const FLAME_GLSL = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }

  vec3 flame(vec2 uv, float time, float power) {
    vec2 p = vec2(uv.x * 2.0 - 1.0, uv.y / (0.25 + 0.75 * power));
    float slow = noise(vec2(p.x * 1.8, p.y * 1.7 - time * 1.8));
    float quick = noise(vec2(p.x * 4.2 + 9.0, p.y * 3.2 - time * 3.6));
    // Tongues that lean more the higher they are, and tear at the tip.
    float lean = p.x + ((slow - 0.5) * 1.5 + (quick - 0.5) * 0.5) * p.y;
    float width = 0.62 * sqrt(max(0.0, 1.0 - p.y)) * (0.55 + 0.45 * smoothstep(0.0, 0.25, p.y));
    float body = smoothstep(width, width * 0.2, abs(lean));
    float heat = body * (1.0 - smoothstep(0.25, 1.0, p.y + (quick * 0.7 + slow * 0.5) * 0.55)) * smoothstep(0.0, 0.06, p.y);
    vec3 color = mix(vec3(1.0, 0.15, 0.02), vec3(1.0, 0.50, 0.08), smoothstep(0.15, 0.6, heat));
    color = mix(color, vec3(1.0, 0.88, 0.55), smoothstep(0.6, 1.0, heat));
    return color * min(1.0, heat * 1.7) * (0.25 + 0.75 * power) * 1.1;
  }
`;
