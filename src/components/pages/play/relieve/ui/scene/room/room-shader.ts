/** `SEATS` is defined for the armchairs: they are instances, and their light comes in a row of a texture. */
export const ROOM_VERTEX = /* glsl */ `
precision highp float;
precision highp int;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float positionSteps;
uniform float uvSteps;
in vec4 position;
in vec4 normal;
in vec2 uv;
#ifdef SEATS
uniform sampler2D seatLight;
in vec4 place;
in float seat;
#else
in vec2 lightUv;
#endif
out vec3 vPosition;
out vec3 vNormal;
out vec2 vUv;
out vec3 vLight;
flat out int vMaterial;
void main() {
  vec3 spot = position.xyz / positionSteps;
  vec3 facing = normal.xyz;
#ifdef SEATS
  float s = sin(place.w);
  float c = cos(place.w);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  spot = turn * spot + place.xyz;
  facing = turn * facing;
  vLight = texelFetch(seatLight, ivec2(gl_VertexID, int(seat)), 0).rgb;
#else
  vLight = vec3(lightUv, 0.0);
#endif
  vPosition = spot;
  vNormal = facing;
  vUv = uv / uvSteps;
  vMaterial = int(normal.w);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(spot, 1.0);
}`;

/**
 * The lamps come baked, and only the film is live: its light on everything takes the colour of the area of the picture
 * that is nearest, and shiny things mirror it, blurrier the rougher and the farther they are.
 */
export const ROOM_FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform vec3 cameraPosition;
uniform sampler2DArray surfaces;
#ifndef SEATS
uniform sampler2D lightMap;
#endif
uniform sampler2D screenLight;
uniform vec3 lightMost;
uniform vec3 levels;
uniform vec3 screenCenter;
uniform vec2 screenSize;
uniform float fade;
uniform vec4 tints[MATERIALS];
uniform vec4 looks[MATERIALS];
uniform float layers[MATERIALS];
in vec3 vPosition;
in vec3 vNormal;
in vec2 vUv;
in vec3 vLight;
flat in int vMaterial;
out vec4 color;
const vec3 WARM = vec3(1.0, 0.6, 0.3);
const vec3 AMBER = vec3(1.0, 0.5, 0.18);
/** Less than in a real cinema: in a headset nothing else is lit, and the walls would draw the eye. */
const float FILM_GAIN = 0.7;
const int LAMP = 8;
const int STEP = 9;

vec3 lean(vec3 normal, vec2 slope) {
  vec3 px = dFdx(vPosition);
  vec3 py = dFdy(vPosition);
  vec2 ux = dFdx(vUv);
  vec2 uy = dFdy(vUv);
  float side = ux.x * uy.y - ux.y * uy.x;
  vec3 along = (px * uy.y - py * ux.y) * sign(side);
  vec3 across = (py * ux.x - px * uy.x) * sign(side);
  float size = max(dot(along, along), dot(across, across));
  if (size == 0.0) return normal;
  return normalize(normal + (along * slope.x + across * slope.y) * inversesqrt(size));
}

float relief(vec3 bumpy, vec3 smoothed, vec3 light) {
  return clamp((max(dot(bumpy, light), 0.0) + 0.3) / (max(dot(smoothed, light), 0.0) + 0.3), 0.35, 1.9);
}

void main() {
  vec4 tint = tints[vMaterial];
  vec4 look = looks[vMaterial];
  vec4 surface = texture(surfaces, vec3(vUv * look.xy, layers[vMaterial]));
  vec3 smoothed = normalize(gl_FrontFacing ? vNormal : -vNormal);
  vec3 normal = lean(smoothed, (surface.yz - 0.5) * 2.0 * look.z);
  float roughness = clamp(look.w * surface.w * 2.0, 0.08, 1.0);
#ifdef SEATS
  vec3 baked = vLight;
#else
  vec3 baked = texture(lightMap, vLight.xy).rgb;
#endif
  baked *= baked * lightMost * levels;

  vec2 facing = clamp((vPosition.xy - screenCenter.xy) / screenSize + 0.5, 0.12, 0.88);
  vec3 film = textureLod(screenLight, facing, 0.0).rgb;
  vec3 toFilm = normalize(vec3(clamp(vPosition.x, -4.0, 4.0), screenCenter.yz) - vPosition);
  vec3 toLamps = normalize(vec3(-sign(vPosition.x) * 0.5, 0.8, 0.1));
  vec3 lamps = baked.r * WARM * relief(normal, smoothed, toLamps) + baked.g * AMBER;
  vec3 glow = baked.b * FILM_GAIN * film * relief(normal, smoothed, toFilm);
  vec3 base = tint.rgb * surface.x * 2.0;

  vec3 view = normalize(cameraPosition - vPosition);
  vec3 mirror = reflect(-view, normal);
  float facingView = clamp(dot(normal, view), 0.0, 1.0);
  vec3 f0 = mix(vec3(0.04), base, tint.w);
  vec3 fresnel = f0 + (max(vec3(1.0 - roughness), f0) - f0) * pow(1.0 - facingView, 5.0);
  vec3 shine = vec3(0.0);
  if (mirror.z < -0.02) {
    float far = (screenCenter.z - vPosition.z) / mirror.z;
    vec2 hit = vPosition.xy + mirror.xy * far - screenCenter.xy;
    float blur = 0.08 + far * roughness * roughness * 1.4;
    vec2 inside = smoothstep(-blur, blur, screenSize * 0.5 - abs(hit));
    float spread = screenSize.x * screenSize.y / (screenSize.x * screenSize.y + blur * blur * 6.0);
    shine = textureLod(screenLight, clamp(hit / screenSize + 0.5, 0.05, 0.95), 0.0).rgb * inside.x * inside.y * spread * levels.b * 0.5;
    // What the film doesn't light can't mirror it either.
    shine *= smoothstep(0.0, 0.012, baked.b);
  }
  // The lamps have no place of their own in the light map, so their glint only follows the way things face.
  float glint = pow(clamp(dot(mirror, toLamps) * 0.5 + 0.5, 0.0, 1.0), mix(40.0, 3.0, roughness));
  shine += lamps * glint * mix(2.6, 1.2, tint.w);

  vec3 light = base * (1.0 - tint.w) * (lamps + glow) + fresnel * (shine + (lamps + glow) * tint.w * 0.5);
  if (vMaterial == LAMP) light = WARM * pow(levels.r, 1.4) * 3.0;
  if (vMaterial == STEP) light = AMBER * levels.g * 1.2;
  light = 1.0 - exp(-light * EXPOSURE);
  // Dark walls show bands without a little noise.
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = vec4(pow(light, vec3(1.0 / 2.2)) * fade + (grain - 0.5) / 255.0, 1.0);
}`;
