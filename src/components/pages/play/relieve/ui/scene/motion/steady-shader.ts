/**
 * A map of depth averaged with the ones before and after it, following what moved between them, so that a thing doesn't
 * change its depth just because the AI had another opinion. Comes out upside down, like the maps.
 */
export const STEADY_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D own;
uniform sampler2D earlier;
uniform sampler2D later;
uniform sampler2D toEarlier;
uniform sampler2D toLater;
/** 1 for each neighbour there is. */
uniform vec2 present;
/** Each map has a span of its own. */
uniform vec2 earlierToOwn;
uniform vec2 laterToOwn;
in vec2 vUv;
out vec4 color;
/** How soon a part that looks different, or whose depth is another, stops counting. */
const float DOUBT = 30.0;
const float OTHER_DEPTH = 3.0;

/** Depth in a neighbour and how much it counts. */
vec2 look(sampler2D map, sampler2D motion, vec2 toOwn, float depth) {
  vec2 spot = vec2(vUv.x, 1.0 - vUv.y);
  vec3 way = textureLod(motion, spot, 0.0).xyz;
  float found = texture(map, vec2(spot.x + way.x, 1.0 - spot.y - way.y)).r * toOwn.x + toOwn.y;
  return vec2(found, exp(-way.z * DOUBT - abs(found - depth) * OTHER_DEPTH));
}

void main() {
  float depth = texture(own, vUv).r;
  vec2 before = look(earlier, toEarlier, earlierToOwn, depth);
  vec2 after = look(later, toLater, laterToOwn, depth);
  vec2 trust = vec2(before.y, after.y) * present;
  color = vec4((depth + before.x * trust.x + after.x * trust.y) / (1.0 + trust.x + trust.y), 0.0, 0.0, 1.0);
}`;
