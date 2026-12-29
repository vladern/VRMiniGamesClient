/**
 * `film` looks for the pixel an eye should see, from the nearest depth to the farthest, so near things
 * cover what is behind them and the gaps they leave are filled with the background next to them.
 * Both views are at most a few pixels apart, so few steps are enough.
 * `shift` is the separation of the eye: positive for the left one, negative for the right one.
 * `across` and `down` are the size of a pixel on the picture.
 */
const FILM = /* glsl */ `
precision highp float;
uniform sampler2D image;
uniform sampler2D depthMap;
uniform float screenPlane;
uniform float shift;
in vec2 vUv;
out vec4 color;
const int STEPS = 5;

float depthAt(vec2 uv, float shift, float depth) {
  return textureLod(depthMap, vec2(uv.x - shift * (depth - screenPlane), uv.y), 0.0).r - depth;
}

vec4 film(vec2 uv, float shift, vec2 across, vec2 down) {
  vec2 spot = uv;
  if (shift != 0.0) {
    float layer = 1.0;
    float gap = depthAt(uv, shift, 1.0);
    for (int i = 1; i <= STEPS && gap < 0.0; i++) {
      float nextLayer = 1.0 - float(i) / float(STEPS);
      float nextGap = depthAt(uv, shift, nextLayer);
      if (nextGap >= 0.0) {
        layer = mix(layer, nextLayer, gap / (gap - nextGap));
        gap = 0.0;
      } else {
        layer = nextLayer;
        gap = nextGap;
      }
    }
    spot.x -= shift * (layer - screenPlane);
  }
  // The film has more pixels than the headset shows, so four samples per pixel keep its edges from looking jagged.
  across *= 0.35;
  down *= 0.35;
  vec3 sum = texture(image, spot + across + down * 0.5).rgb + texture(image, spot - across - down * 0.5).rgb;
  sum += texture(image, spot + across * 0.5 - down).rgb + texture(image, spot - across * 0.5 + down).rgb;
  return vec4(sum / 4.0, 1.0);
}
`;

/** The view of one eye. `shift` is already its own. */
export const EYE_FRAGMENT = /* glsl */ `${FILM}
void main() { color = film(vUv, shift, dFdx(vUv), dFdy(vUv)); }`;

/** Both views in one go, side by side or one over the other (left on top). `shift` is that of the left eye. */
export const BOTH_EYES_FRAGMENT = /* glsl */ `${FILM}
uniform vec2 views;
void main() {
  vec2 place = vUv * views;
  bool isLeft = views.x > 1.0 ? place.x < 1.0 : place.y >= 1.0;
  color = film(fract(place), isLeft ? shift : -shift, dFdx(place), dFdy(place));
}`;
