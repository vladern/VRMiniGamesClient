/**
 * Finds where each part of the picture on show was in another one. `color` holds the way there (in fractions of the
 * picture) and how different both parts are. What is compared is the detail and not the light, or a flash would hide it.
 * It runs for every picture of the film on the graphics chip of a headset, so each read of a picture counts.
 */
const COMPARE = /* glsl */ `
precision highp float;
uniform sampler2D picture;
uniform sampler2D other;
uniform vec2 pixel;
uniform float level;
in vec2 vUv;
out vec4 color;
const float LIGHT = 1.0;
/** More than this is not another thing but a flash. */
const float MOST_LIGHT = 0.12;
/** So that a plain sky, which looks the same everywhere, stays still. */
const float EFFORT = 0.06;
/** The smallest copy of all, a single pixel with the mean of the picture. */
const float MEAN = 7.0;
/** Darker than this, on average, there isn't detail enough to compare. */
const float DARK = 0.15;
/** Differences of light this small are what comes in and goes out of the picture. */
const float SAME_LIGHT = 1.2;
/** What each picture is multiplied by, so that one that fades in or out can be compared with the rest. */
float gain;
float otherGain;
/** The part of the picture that is looked for: always the same, so it is read only once. */
vec3 light;
vec3 details[9];

float brightness(sampler2D of) {
  return max(0.01, dot(textureLod(of, vec2(0.5), MEAN).rgb, vec3(0.333)));
}

void readPart() {
  float bright = brightness(picture);
  float otherBright = brightness(other);
  float wanted = max(DARK, max(bright, otherBright));
  gain = max(1.0, wanted / bright / SAME_LIGHT);
  otherGain = max(1.0, wanted / otherBright / SAME_LIGHT);
  light = textureLod(picture, vUv, level + 1.0).rgb * gain;
  for (int i = 0; i < 9; i++) details[i] = textureLod(picture, vUv + vec2(i % 3 - 1, i / 3 - 1) * pixel, level).rgb * gain - light;
}

float difference(vec2 way) {
  vec2 there = vUv + way;
  if (there != clamp(there, 0.0, 1.0)) return 9.0;
  vec3 otherLight = textureLod(other, there, level + 1.0).rgb * otherGain;
  float sum = 0.0;
  for (int i = 0; i < 9; i++) {
    vec3 otherDetail = textureLod(other, there + vec2(i % 3 - 1, i / 3 - 1) * pixel, level).rgb * otherGain - otherLight;
    sum += dot(abs(details[i] - otherDetail), vec3(0.333));
  }
  return sum / 9.0 + LIGHT * min(MOST_LIGHT, dot(abs(light - otherLight), vec3(0.333))) + EFFORT * length(way);
}
`;

/** Looks everywhere around, in the smallest copy. */
export const SEARCH_FRAGMENT = `${COMPARE}
/** How far, in pixels of this copy. */
uniform ivec2 around;
void main() {
  readPart();
  vec3 best = vec3(0.0, 0.0, difference(vec2(0.0)));
  for (int y = -around.y; y <= around.y; y++) {
    for (int x = -around.x; x <= around.x; x++) {
      vec2 way = vec2(x, y) * pixel;
      float found = difference(way);
      if (found < best.z) best = vec3(way, found);
    }
  }
  color = vec4(best, 1.0);
}`;

/**
 * What moves together goes the same way, so a way unlike those around it is a mistake. Out of the ways around, keeps the
 * one closest to all the others: unlike an average, it doesn't mix the way of a thing with that of what is behind it.
 */
export const AGREE_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D coarse;
uniform sampler2D picture;
uniform vec2 pixel;
uniform float level;
in vec2 vUv;
out vec4 color;
const int COUNT = 13;
const ivec2 AROUND[COUNT] = ivec2[](ivec2(0, 0), ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1), ivec2(1, 1), ivec2(-1, 1), ivec2(1, -1), ivec2(-1, -1), ivec2(2, 0), ivec2(-2, 0), ivec2(0, 2), ivec2(0, -2));
void main() {
  vec3 ways[COUNT];
  float weights[COUNT];
  vec3 center = textureLod(picture, vUv, level).rgb;
  for (int i = 0; i < COUNT; i++) {
    vec2 spot = vUv + vec2(AROUND[i]) * pixel;
    ways[i] = textureLod(coarse, spot, 0.0).xyz;
    vec3 difference = textureLod(picture, spot, level).rgb - center;
    weights[i] = exp(-dot(difference, difference) * 40.0 - ways[i].z * 20.0) + 0.001;
  }
  int best = 0;
  float least = 1e9;
  for (int i = 0; i < COUNT; i++) {
    float sum = 0.0;
    for (int j = 0; j < COUNT; j++) sum += weights[j] * distance(ways[i].xy, ways[j].xy);
    if (sum < least) {
      least = sum;
      best = i;
    }
  }
  color = vec4(ways[best], 1.0);
}`;

/** Tries the ways found around it in the smaller copy, and then goes a little farther with the best one. */
export const SHARPEN_FRAGMENT = `${COMPARE}
uniform sampler2D coarse;
const vec2 SIDES[4] = vec2[](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0));
void main() {
  readPart();
  vec3 best = vec3(0.0, 0.0, difference(vec2(0.0)));
  for (int i = -1; i < 4; i++) {
    vec2 spot = i < 0 ? vUv : vUv + SIDES[i] * pixel * 2.0;
    vec2 way = textureLod(coarse, spot, 0.0).xy;
    float found = difference(way);
    if (found < best.z) best = vec3(way, found);
  }
  vec2 start = best.xy;
  for (int i = 0; i < 4; i++) {
    vec2 way = start + SIDES[i] * pixel;
    float found = difference(way);
    if (found < best.z) best = vec3(way, found);
  }
  color = vec4(best, 1.0);
}`;
