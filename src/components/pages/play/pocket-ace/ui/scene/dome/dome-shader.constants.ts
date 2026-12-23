export const BAR_COUNT = 16;

export const DOME_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** Size of one LED, in radians seen from the middle of the dome, and LEDs on each side of a panel. */
const LED_RAD = 0.00875;
const PANEL_LEDS = 24;

/** Helpers of every LED surface: the round dot of a light, and a number that looks random for each cell. */
const LED_LIB = /* glsl */ `
float dotShape(vec2 cell, float size) {
  vec2 p = fract(cell) - 0.5;
  vec2 grain = fwidth(cell);
  float soft = max(grain.x, 0.02);
  float lit = 1.0 - smoothstep(size - soft, size + soft, length(p));
  // Seen from afar or at a low angle the dots melt into their mean light instead of shimmering.
  return mix(lit, 0.55, smoothstep(0.35, 0.8, max(grain.x, grain.y)));
}
float dice(vec2 id) {
  return fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
}`;

/** One big LED screen: panels with lit frames, slow waves and sparks, the text in front, the music bars, and a ripple when a boss falls. */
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

const float PI = 3.14159265;
const float WALL_HALF = 0.70;
const float WALL_LOW = 0.32;
const float WALL_HIGH = 0.74;
const float PANEL_RAD = ${(LED_RAD * PANEL_LEDS).toFixed(3)};
const float PANEL_LEDS = ${PANEL_LEDS}.0;
${LED_LIB}

void main() {
  vec3 dir = normalize(vDir);
  float turn = atan(dir.x, -dir.z);
  float rise = asin(clamp(dir.y, -1.0, 1.0));
  vec3 color = vec3(0.0);

  // Each ring of panels has fewer of them the higher it is, so the LEDs keep their size up to the top.
  float ring = floor((rise - WALL_LOW) / PANEL_RAD);
  float ringRise = WALL_LOW + (ring + 0.5) * PANEL_RAD;
  float panels = max(3.0, floor(2.0 * PI * cos(ringRise) / PANEL_RAD + 0.5));
  vec2 cell = vec2((turn / (2.0 * PI) + 0.5) * panels, (rise - WALL_LOW) / PANEL_RAD) * PANEL_LEDS;
  vec2 wall = vec2((turn + WALL_HALF) / (2.0 * WALL_HALF), (rise - WALL_LOW) / (WALL_HIGH - WALL_LOW));
  bool isWall = wall.x > 0.0 && wall.x < 1.0 && wall.y > 0.0 && wall.y < 1.0;
  float row = (rise + 0.10) / 0.022;
  bool isBars = row > 0.0 && row < 10.0;

  if (isWall) {
    cell = wall * ledCount;
    float ink = texture2D(leds, (floor(cell) + 0.5) / ledCount).r;
    vec3 lit = ink > 0.75 ? titleInk : hudInk;
    color += (tint * 0.014 + lit * step(0.25, ink)) * dotShape(cell, 0.42);
  } else if (!isBars) {
    vec2 id = floor(cell);
    vec2 inPanel = mod(id, PANEL_LEDS);
    float edge = step(min(inPanel.x, inPanel.y), 0.5);
    // Read at the middle of the LED, so every dot has one even light.
    float at = (id.x + 0.5) / (panels * PANEL_LEDS) * 2.0 * PI;
    float high = (id.y + 0.5) * ${LED_RAD};
    float tide = sin(at * 3.0 + timeS * 0.35 + sin(high * 7.0 - timeS * 0.5)) * sin(high * 9.0 - timeS * 0.7 + at * 2.0);
    float light = 0.012 + 0.06 * smoothstep(0.2, 0.95, tide) + 0.15 * edge;
    float star = dice(id + ring * 17.0);
    light += step(0.994, star) * 0.4 * (0.5 + 0.5 * sin(timeS * (1.0 + star * 900.0 - 894.0) + star * 6000.0));
    color += tint * light * dotShape(cell, 0.42);
  } else {
    // Music bars, mirrored at both sides of the front.
    float lane = abs(turn) / PI * ${BAR_COUNT * 4}.0;
    int bar = int(mod(floor(lane), ${BAR_COUNT}.0));
    float level = 0.0;
    for (int i = 0; i < ${BAR_COUNT}; i++) if (i == bar) level = bars[i];
    float isOn = step(floor(row) + 0.5, level * 10.0);
    vec2 inCell = abs(fract(vec2(lane, row)) - 0.5);
    float block = step(inCell.x, 0.36) * step(inCell.y, 0.34);
    color += mix(tint, titleInk, floor(row) / 10.0) * block * (0.05 + isOn * 0.5);
  }

  if (wave > 0.0) {
    float spread = acos(clamp(-dir.z, -1.0, 1.0)) / PI;
    float ripple = wave * (1.0 - smoothstep(0.0, 0.14, abs(spread - (1.0 - wave) * 1.1)));
    color += tint * ripple * 1.4 * dotShape(cell, 0.46);
  }

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

export const FLOOR_VERTEX = /* glsl */ `
varying vec2 vAt;
varying vec3 vWorld;
void main() {
  vAt = position.xy;
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** The same LEDs underfoot: tiles that light up with the bass, and rings that leave from the middle. Polished: it reflects the bars and the text of the wall. */
export const FLOOR_FRAGMENT = /* glsl */ `
uniform vec3 tint;
uniform vec3 hudInk;
uniform vec3 titleInk;
uniform float bars[${BAR_COUNT}];
uniform sampler2D leds;
uniform vec2 ledCount;
uniform float bass;
uniform float timeS;
uniform vec3 middle;
uniform float wallR;
varying vec2 vAt;
varying vec3 vWorld;

const float PI = 3.14159265;
const float TILE_M = 0.3;
const float TILE_LEDS = 12.0;
${LED_LIB}

/** Light that comes from the wall in this direction, seen from the middle of the dome. Softer than the wall itself. */
vec3 wallLight(vec3 dir) {
  float turn = atan(dir.x, -dir.z);
  float rise = asin(clamp(dir.y, -1.0, 1.0));
  float row = (rise + 0.10) / 0.022;
  float lane = abs(turn) / PI * ${BAR_COUNT * 4}.0;
  int bar = int(mod(floor(lane), ${BAR_COUNT}.0));
  float level = 0.0;
  for (int i = 0; i < ${BAR_COUNT}; i++) if (i == bar) level = bars[i];
  float isBar = smoothstep(-0.6, 0.6, row) * (1.0 - smoothstep(level * 10.0 - 1.0, level * 10.0 + 1.0, row));
  float gap = smoothstep(0.5, 0.3, abs(fract(lane) - 0.5));
  vec3 light = mix(tint, titleInk, clamp(row / 10.0, 0.0, 1.0)) * isBar * gap * 0.62;
  vec2 wall = vec2((turn + 0.70) / 1.40, (rise - 0.32) / 0.42);
  if (wall.x > 0.0 && wall.x < 1.0 && wall.y > 0.0 && wall.y < 1.0) {
    float ink = texture2D(leds, (floor(wall * ledCount) + 0.5) / ledCount).r;
    light += (ink > 0.75 ? titleInk : hudInk) * step(0.25, ink) * 0.45;
  }
  return light + tint * 0.02;
}

void main() {
  vec2 cell = vAt / TILE_M * TILE_LEDS;
  vec2 id = floor(cell);
  vec2 tile = floor(id / TILE_LEDS);
  vec2 inTile = mod(id, TILE_LEDS);
  // Read at the middle of the LED, so rings are drawn in whole dots.
  float far = length((id + 0.5) / TILE_LEDS * TILE_M);
  float edge = step(min(inTile.x, inTile.y), 0.5);
  float beat = floor(timeS * 2.0);
  float chosen = step(0.82, dice(tile + beat * 3.1)) * (1.0 - fract(timeS * 2.0));
  float ring = 1.0 - smoothstep(0.0, 0.22, abs(far - fract(timeS * 0.5) * 2.0));
  float light = 0.035 + edge * (0.13 + bass * 0.3) + chosen * (0.05 + bass * 0.22) + ring * (0.06 + bass * 0.3);
  light += (1.0 - step(0.5 * TILE_M / TILE_LEDS, abs(far - 0.65))) * (0.3 + bass * 0.5);
  light *= 1.0 - smoothstep(1.2, 1.75, far) * 0.6;
  vec3 color = vec3(0.003, 0.003, 0.009) + tint * light * dotShape(cell, 0.42);
  vec3 look = normalize(vWorld - cameraPosition);
  // Each tile is a little off level, so the reflection breaks at the joints.
  vec3 up = normalize(vec3((dice(tile) - 0.5) * 0.012, 1.0, (dice(tile + 7.0) - 0.5) * 0.012));
  vec3 away = reflect(look, up);
  vec3 from = vWorld - middle;
  float along = dot(from, away);
  float reach = -along + sqrt(max(0.0, along * along - dot(from, from) + wallR * wallR));
  float shine = 0.3 + 0.9 * pow(1.0 - clamp(-look.y, 0.0, 1.0), 2.5);
  color += wallLight(normalize(from + away * reach)) * shine * (1.0 - edge * 0.6);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;
