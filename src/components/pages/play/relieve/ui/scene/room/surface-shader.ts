/**
 * Draws the materials of the room, one per layer, so there is nothing to download: leather, carpet, walnut, fabric and
 * brushed brass. Every pattern repeats without a seam. Red is how light the material is there (0.5 is as it is),
 * green and blue which way it leans, and alpha how rough it is.
 */
export const SURFACE_FRAGMENT = /* glsl */ `
precision highp float;
uniform int layer;
in vec2 vUv;
out vec4 color;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p, vec2 period) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 a = mod(cell, period);
  vec2 b = mod(cell + 1.0, period);
  return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
}

float cloud(vec2 uv, vec2 period) {
  float sum = 0.0;
  float share = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += noise(uv * period, period) * share;
    period *= 2.0;
    share *= 0.5;
  }
  return sum / 0.9375;
}

/** Distance to the edge between cells: the pebbles of the leather. */
float pebbles(vec2 p, float period) {
  vec2 cell = floor(p);
  float first = 9.0;
  float second = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 other = cell + vec2(x, y);
    vec2 id = mod(other, period);
    float d = length(other + 0.15 + 0.7 * vec2(hash(id), hash(id + 71.0)) - p);
    if (d < first) { second = first; first = d; } else if (d < second) second = d;
  }
  return second - first;
}

/** Height, lightness and roughness. */
vec3 surface(vec2 uv) {
  if (layer == 0) {
    float crease = cloud(uv, vec2(5.0));
    float grain = smoothstep(0.0, 0.4, pebbles(uv * 84.0 + (cloud(uv, vec2(12.0)) - 0.5) * 2.0, 84.0));
    return vec3(grain * 0.7 + crease * 0.9, 0.86 + 0.16 * grain + 0.12 * (crease - 0.5), 1.12 - 0.22 * grain + 0.3 * (crease - 0.5));
  }
  if (layer == 1) {
    float loops = noise(uv * 150.0, vec2(150.0)) * 0.6 + noise(uv * 75.0 + 9.0, vec2(75.0)) * 0.4;
    float wear = cloud(uv + 0.3, vec2(4.0));
    float fleck = step(0.982, hash(floor(uv * 150.0)));
    return vec3(loops * 1.6, 0.55 + 0.75 * loops + 0.3 * (wear - 0.5) + fleck * 0.9, 1.0);
  }
  if (layer == 2) {
    // The grain runs along u.
    float bend = cloud(uv, vec2(2.0, 3.0));
    float rings = 0.5 + 0.5 * sin((uv.y * 9.0 + bend * 3.4) * 6.2832);
    float pores = noise(uv * vec2(24.0, 420.0), vec2(24.0, 420.0)) * noise(uv * vec2(60.0, 210.0) + 3.0, vec2(60.0, 210.0));
    float dark = smoothstep(0.42, 0.75, pores);
    return vec3(-dark * 0.5 + rings * 0.12, 0.72 + 0.42 * rings * bend * 1.6 - 0.3 * dark + 0.14 * noise(uv * vec2(8.0, 90.0), vec2(8.0, 90.0)), 0.95 + 0.3 * dark);
  }
  if (layer == 3) {
    vec2 threads = uv * 64.0;
    float over = mod(floor(threads.x) + floor(threads.y), 2.0);
    vec2 round = sin(fract(threads) * 3.1416);
    float weave = mix(round.x * (0.55 + 0.45 * round.y), round.y * (0.55 + 0.45 * round.x), over);
    float yarn = noise(uv * vec2(64.0, 8.0), vec2(64.0, 8.0)) * 0.5 + noise(uv * vec2(8.0, 64.0), vec2(8.0, 64.0)) * 0.5;
    return vec3(weave, 0.45 + 0.65 * weave + 0.4 * (yarn - 0.5), 1.0);
  }
  float strokes = noise(uv * vec2(6.0, 512.0), vec2(6.0, 512.0)) * 0.6 + noise(uv * vec2(20.0, 256.0), vec2(20.0, 256.0)) * 0.4;
  float stain = cloud(uv, vec2(3.0));
  return vec3(strokes * 0.5, 0.86 + 0.2 * strokes + 0.16 * (stain - 0.5), 0.8 + 0.4 * strokes + 0.4 * (stain - 0.5));
}

void main() {
  const float STEP = 1.0 / 1024.0;
  vec3 here = surface(vUv);
  float right = surface(vUv + vec2(STEP, 0.0)).x;
  float up = surface(vUv + vec2(0.0, STEP)).x;
  vec2 slope = clamp((here.x - vec2(right, up)) * 1.6, -1.0, 1.0);
  color = vec4(clamp(here.y * 0.5, 0.0, 1.0), slope * 0.5 + 0.5, clamp(here.z * 0.5, 0.0, 1.0));
}`;
