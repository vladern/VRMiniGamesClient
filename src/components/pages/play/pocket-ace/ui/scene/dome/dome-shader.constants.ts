export const BAR_COUNT = 16;

export const DOME_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** Glass panels with their seams, the LED wall in front, the music bars all around and a wave when a boss falls. */
export const DOME_FRAGMENT = /* glsl */ `
uniform sampler2D leds;
uniform vec2 ledCount;
uniform vec3 tint;
uniform vec3 hudInk;
uniform vec3 titleInk;
uniform float bars[${BAR_COUNT}];
uniform float wave;
uniform float timeS;
varying vec3 vDir;

const float WALL_HALF = 0.70;
const float WALL_LOW = 0.32;
const float WALL_HIGH = 0.74;

float dotShape(vec2 cell, float size) {
  vec2 p = fract(cell) - 0.5;
  float soft = max(fwidth(cell.x), 0.02);
  return 1.0 - smoothstep(size - soft, size + soft, length(p));
}

void main() {
  vec3 dir = normalize(vDir);
  float turn = atan(dir.x, -dir.z);
  float rise = asin(clamp(dir.y, -1.0, 1.0));
  vec3 color = vec3(0.0);

  // Seams of the panels.
  vec2 panel = vec2(turn * 5.0929582, rise * 5.0929582);
  panel.x += step(1.0, mod(floor(panel.y), 2.0)) * 0.5;
  vec2 edge = abs(fract(panel) - 0.5);
  vec2 wide = fwidth(panel) * vec2(0.7);
  float seam = max(smoothstep(0.492 - wide.y, 0.5, edge.y), smoothstep(0.492 - min(wide.x, 0.2), 0.5, edge.x));
  float spread = acos(clamp(-dir.z, -1.0, 1.0)) / 3.1415927;
  float ripple = wave * (1.0 - smoothstep(0.0, 0.14, abs(spread - (1.0 - wave) * 1.1)));
  color += tint * seam * (0.16 + ripple * 2.5) + tint * ripple * 0.35;

  // Music bars, mirrored at both sides of the front.
  float lane = abs(turn) / 3.1415927 * ${BAR_COUNT * 4}.0;
  int bar = int(mod(floor(lane), ${BAR_COUNT}.0));
  float level = 0.0;
  for (int i = 0; i < ${BAR_COUNT}; i++) if (i == bar) level = bars[i];
  float row = (rise + 0.10) / 0.022;
  if (row > 0.0 && row < 10.0) {
    float isOn = step(floor(row) + 0.5, level * 10.0);
    vec2 led = vec2(lane, row);
    vec2 inCell = abs(fract(led) - 0.5);
    float block = step(inCell.x, 0.36) * step(inCell.y, 0.34);
    color += mix(tint, titleInk, floor(row) / 10.0) * block * (0.05 + isOn * 0.5);
  }

  // Text wall.
  vec2 wall = vec2((turn + WALL_HALF) / (2.0 * WALL_HALF), (rise - WALL_LOW) / (WALL_HIGH - WALL_LOW));
  if (wall.x > 0.0 && wall.x < 1.0 && wall.y > 0.0 && wall.y < 1.0) {
    vec2 cell = wall * ledCount;
    float ink = texture2D(leds, (floor(cell) + 0.5) / ledCount).r;
    vec3 lit = ink > 0.75 ? titleInk : hudInk;
    color += (tint * 0.035 + lit * step(0.25, ink)) * dotShape(cell, 0.42);
  }

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

export const FLOOR_VERTEX = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** Dark metal plates with a grid that lights up from the middle with the bass. */
export const FLOOR_FRAGMENT = /* glsl */ `
uniform vec3 tint;
uniform float bass;
uniform float timeS;
varying vec2 vAt;
void main() {
  float far = length(vAt);
  vec2 plate = vAt / 0.3;
  vec2 edge = abs(fract(plate) - 0.5);
  vec2 wide = fwidth(plate);
  vec2 line = smoothstep(0.485 - wide, vec2(0.5), edge);
  float grid = max(line.x, line.y) / (1.0 + max(wide.x, wide.y) * 12.0);
  float ring = 1.0 - smoothstep(0.0, 0.35, abs(far - fract(timeS * 0.5) * 2.0));
  vec2 id = floor(plate);
  float worn = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5);
  vec3 metal = vec3(0.012, 0.015, 0.032) * (0.7 + worn * 0.6);
  vec3 color = metal + tint * grid * (0.12 + bass * 0.5 + ring * bass * 0.6);
  color += tint * (1.0 - smoothstep(0.0, 0.03, abs(far - 0.65))) * (0.2 + bass * 0.5);
  color *= 1.0 - smoothstep(1.0, 1.75, far) * 0.8;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;
