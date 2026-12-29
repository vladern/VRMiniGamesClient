/**
 * Looks for the pixel this eye should see, from the nearest depth to the farthest, so near things
 * cover what is behind them and the gaps they leave are filled with the background next to them.
 * Both views are at most a few pixels apart, so few steps are enough.
 * `shift` is the separation of this eye: positive for the left one, negative for the right one.
 */
export const FILM_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D image;
uniform sampler2D depthMap;
uniform float shift;
uniform float screenPlane;
in vec2 vUv;
out vec4 color;
const int STEPS = 5;

float sourceX(float depth) { return vUv.x - shift * (depth - screenPlane); }

void main() {
  float x = vUv.x;
  if (shift != 0.0) {
    float layer = 1.0;
    float gap = textureLod(depthMap, vec2(sourceX(1.0), vUv.y), 0.0).r - 1.0;
    for (int i = 1; i <= STEPS && gap < 0.0; i++) {
      float nextLayer = 1.0 - float(i) / float(STEPS);
      float nextGap = textureLod(depthMap, vec2(sourceX(nextLayer), vUv.y), 0.0).r - nextLayer;
      if (nextGap >= 0.0) {
        layer = mix(layer, nextLayer, gap / (gap - nextGap));
        gap = 0.0;
      } else {
        layer = nextLayer;
        gap = nextGap;
      }
    }
    x = sourceX(layer);
  }
  // The film has more pixels than the headset shows, so four samples per pixel keep its edges from looking jagged.
  vec2 across = dFdx(vUv) * 0.35;
  vec2 down = dFdy(vUv) * 0.35;
  vec2 spot = vec2(x, vUv.y);
  vec3 sum = texture(image, spot + across + down * 0.5).rgb + texture(image, spot - across - down * 0.5).rgb;
  sum += texture(image, spot + across * 0.5 - down).rgb + texture(image, spot - across * 0.5 + down).rgb;
  color = vec4(sum / 4.0, 1.0);
}`;
