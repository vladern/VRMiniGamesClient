/**
 * `film` looks for the pixel an eye should see, from the nearest depth to the farthest, so near things
 * cover what is behind them and the gaps they leave are filled with the background next to them.
 * Each eye sees things up to 40 pixels away from their place, and a dozen steps are enough to find them.
 * What comes out of the screen is cut by its edge as if the edge came out too, or it would look torn there.
 * `side` is 1 for the left eye and -1 for the right one.
 * `across` and `down` are the size of a pixel on the picture.
 * The subtitles go on top, after the conversion, so it can't bend them, a hair in front of the nearest thing.
 */
const FILM = /* glsl */ `
precision highp float;
uniform sampler2D image;
uniform sampler2D depthMap;
uniform float screenPlane;
uniform float shift;
uniform vec4 leftPart;
uniform vec4 rightPart;
uniform sampler2D captions;
uniform vec4 captionBox;
uniform float light;
in vec2 vUv;
out vec4 color;
const int STEPS = 12;
const float CAPTION_SHIFT = 0.0008;

float depthAt(vec2 uv, float shift, float depth) {
  // Only a file with one view has a map, which covers the whole frame, bars included.
  return textureLod(depthMap, vec2(uv.x - shift * (depth - screenPlane), uv.y) * leftPart.xy + leftPart.zw, 0.0).r - depth;
}

vec3 film(vec2 uv, float side, vec2 across, vec2 down) {
  vec2 spot = uv;
  float shown = 1.0;
  float ownShift = shift * side;
  if (ownShift != 0.0) {
    float layer = 1.0;
    float gap = depthAt(uv, ownShift, 1.0);
    for (int i = 1; i <= STEPS && gap < 0.0; i++) {
      float nextLayer = 1.0 - float(i) / float(STEPS);
      float nextGap = depthAt(uv, ownShift, nextLayer);
      if (nextGap >= 0.0) {
        layer = mix(layer, nextLayer, gap / (gap - nextGap));
        gap = 0.0;
      } else {
        layer = nextLayer;
        gap = nextGap;
      }
    }
    spot.x -= ownShift * (layer - screenPlane);
    if (layer > screenPlane && spot.x != clamp(spot.x, 0.0, 1.0)) shown = 0.0;
  }
  // In a file with both views, a pixel of the other one must not show at the edge.
  vec4 part = side > 0.0 ? leftPart : rightPart;
  spot = clamp(spot, 0.001, 0.999) * part.xy + part.zw;
  across *= part.xy * 0.35;
  down *= part.xy * 0.35;
  // The film has more pixels than the headset shows, so four samples per pixel keep its edges from looking jagged.
  vec3 sum = texture(image, spot + across + down * 0.5).rgb + texture(image, spot - across - down * 0.5).rgb;
  sum += texture(image, spot + across * 0.5 - down).rgb + texture(image, spot - across * 0.5 + down).rgb;
  sum *= shown / 4.0;
  if (captionBox.z > captionBox.x) {
    vec2 place = (vec2(uv.x - ownShift * (1.0 - screenPlane) - side * CAPTION_SHIFT, uv.y) - captionBox.xy) / (captionBox.zw - captionBox.xy);
    if (place == clamp(place, 0.0, 1.0)) {
      vec4 caption = textureLod(captions, place, 0.0);
      sum = mix(sum, caption.rgb, caption.a);
    }
  }
  return sum * light;
}
`;

/** The view of one eye, for a screen in the room. */
export const EYE_FRAGMENT = /* glsl */ `${FILM}
uniform float side;
void main() { color = vec4(film(vUv, side, dFdx(vUv), dFdy(vUv)), 1.0); }`;

/** Both views in one go, side by side. */
export const BOTH_EYES_FRAGMENT = /* glsl */ `${FILM}
void main() {
  vec2 place = vec2(vUv.x * 2.0, vUv.y);
  color = vec4(film(fract(place), place.x < 1.0 ? 1.0 : -1.0, dFdx(place), dFdy(place)), 1.0);
}`;

/** A normal screen: 0 is 2D, 1 red and cyan, 2 red and green, 3 side by side. `fit` is the share of the canvas the picture fills. */
export const FLAT_FRAGMENT = /* glsl */ `${FILM}
uniform int mode;
uniform bool isGrey;
uniform vec2 fit;
void main() {
  vec2 place = mode == 3 ? vec2(vUv.x * 2.0, vUv.y) : vUv;
  vec2 across = dFdx(place) / fit;
  vec2 down = dFdy(place) / fit;
  vec2 uv = ((mode == 3 ? vec2(fract(place.x), place.y) : place) - 0.5) / fit + 0.5;
  color = vec4(0.0, 0.0, 0.0, 1.0);
  if (uv != clamp(uv, 0.0, 1.0)) return;
  vec3 left = film(uv, mode == 3 && place.x >= 1.0 ? -1.0 : 1.0, across, down);
  if (mode == 0 || mode == 3) {
    color.rgb = left;
    return;
  }
  vec3 right = film(uv, -1.0, across, down);
  if (isGrey) {
    const vec3 GREY = vec3(0.299, 0.587, 0.114);
    left = vec3(dot(left, GREY));
    right = vec3(dot(right, GREY));
  }
  color.rgb = vec3(left.r, right.g, mode == 1 ? right.b : 0.0);
}`;
