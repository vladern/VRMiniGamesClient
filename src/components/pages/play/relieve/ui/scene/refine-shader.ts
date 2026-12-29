/**
 * The depth of the picture on show, out of the maps before and after it. Each part is followed to where it was in the
 * picture of each map, so what moves takes its depth along, and the map where it looks the same counts more.
 * At last it is averaged with that of the picture shown before, so nothing trembles. It runs for every picture of the film
 * on the graphics chip of a headset, so it reads as little as it can: `SoftDepth` takes care of the neighbours.
 */
export const REFINE_FRAGMENT = /* glsl */ `
precision highp float;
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

float depthAt(vec2 spot, float part) {
  if (!isFollowed) return mix(depthIn(depthMap, spot, toShot), depthIn(nextMap, spot, nextToShot), part);
  vec3 way = textureLod(motion, spot, 0.0).xyz;
  vec3 nextWay = textureLod(nextMotion, spot, 0.0).xyz;
  float trust = (1.0 - part) * (exp(-way.z * DOUBT) + LEAST);
  float nextTrust = part * (exp(-nextWay.z * DOUBT) + LEAST);
  return (depthIn(depthMap, spot + way.xy, toShot) * trust + depthIn(nextMap, spot + nextWay.xy, nextToShot) * nextTrust) / (trust + nextTrust);
}

void main() {
  // Between two shots there is nothing to blend: the map is that of the shot the picture belongs to.
  float part = blend < 0.0 ? texelFetch(choice, ivec2(0), 0).r : blend;
  float depth = depthAt(vUv, part);
  if (hasPrevious) {
    vec3 way = textureLod(previousMotion, vUv, 0.0).xyz;
    float before = texture(previous, vUv + way.xy).r;
    depth = mix(depth, before, KEEP * min(1.0, 1.3 * exp(-way.z * DOUBT)) * exp(-abs(before - depth) * OTHER_DEPTH));
  }
  color = vec4(depth, 0.0, 0.0, 1.0);
}`;
