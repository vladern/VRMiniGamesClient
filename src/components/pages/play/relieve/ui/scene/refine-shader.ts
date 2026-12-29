/**
 * The depth of the picture on show, out of the maps before and after it. Each part is followed to where it was in the
 * picture of each map, so what moves takes its depth along, and the map where it looks the same counts more.
 * Then depth is averaged only with neighbours of a similar colour, so its edges are those of the picture, and at last with
 * that of the picture shown before, so nothing trembles.
 */
export const REFINE_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D image;
uniform sampler2D depthMap;
uniform sampler2D nextMap;
uniform sampler2D motion;
uniform sampler2D nextMotion;
uniform sampler2D choice;
uniform sampler2D previous;
uniform sampler2D previousMotion;
uniform bool hasPrevious;
uniform float blend;
uniform vec2 toShot;
uniform vec2 nextToShot;
uniform bool isFollowed;
uniform vec2 texel;
in vec2 vUv;
out vec4 color;
/** How soon a part that looks different stops counting. */
const float DOUBT = 30.0;
/** Something is always left, for what neither of the maps saw. */
const float LEAST = 0.0005;
/** The most the picture before counts, and how soon it stops doing so where its depth is another. */
const float KEEP = 0.93;
const float OTHER_DEPTH = 1.0;

float depthIn(sampler2D map, vec2 spot, vec2 scale) {
  return clamp(texture(map, vec2(spot.x, 1.0 - spot.y)).r * scale.x + scale.y, 0.0, 1.0);
}

/** Depth and how much to trust it. */
vec2 depthAt(vec2 spot, float part) {
  if (!isFollowed) return vec2(mix(depthIn(depthMap, spot, toShot), depthIn(nextMap, spot, nextToShot), part), 1.0);
  vec3 way = textureLod(motion, spot, 0.0).xyz;
  vec3 nextWay = textureLod(nextMotion, spot, 0.0).xyz;
  float trust = (1.0 - part) * (exp(-way.z * DOUBT) + LEAST);
  float nextTrust = part * (exp(-nextWay.z * DOUBT) + LEAST);
  float sum = trust + nextTrust;
  return vec2((depthIn(depthMap, spot + way.xy, toShot) * trust + depthIn(nextMap, spot + nextWay.xy, nextToShot) * nextTrust) / sum, sum);
}

void main() {
  // Between two shots there is nothing to blend: the map is that of the shot the picture belongs to.
  float part = blend < 0.0 ? texelFetch(choice, ivec2(0), 0).r : blend;
  vec3 center = texture(image, vUv).rgb;
  float sum = 0.0;
  float total = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 spot = vUv + vec2(x, y) * texel;
      vec3 difference = texture(image, spot).rgb - center;
      vec2 found = depthAt(spot, part);
      float weight = found.y * exp(-dot(difference, difference) * 60.0 - float(x * x + y * y) * 0.35);
      sum += found.x * weight;
      total += weight;
    }
  }
  float depth = sum / total;
  if (hasPrevious) {
    vec3 way = textureLod(previousMotion, vUv, 0.0).xyz;
    float before = texture(previous, vUv + way.xy).r;
    depth = mix(depth, before, KEEP * min(1.0, 1.3 * exp(-way.z * DOUBT)) * exp(-abs(before - depth) * OTHER_DEPTH));
  }
  color = vec4(depth, 0.0, 0.0, 1.0);
}`;
