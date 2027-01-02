/**
 * Lit like the rest of the hall: by the lamps from above, and by the colours of the film from the front. `MANY` is
 * defined for what is drawn many times at once, `PICTURE` for what has its colours in one, `MOVES` for the mouths,
 * which open and close, and `BONES` for the hands.
 */
export const SNACK_VERTEX = /* glsl */ `
precision highp float;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
in vec3 position;
in vec3 normal;
#ifdef PICTURE
in vec2 uv;
out vec2 vUv;
#else
in vec3 color;
out vec3 vColor;
#endif
#ifdef MANY
in mat4 instanceMatrix;
#endif
#ifdef MOVES
/** How far each point goes. */
in vec3 moved;
uniform float moves;
#endif
#ifdef BONES
in vec4 skinIndex;
in vec4 skinWeight;
/** three.js fills these in for anything with a skeleton. */
uniform mat4 bindMatrix;
uniform mat4 bindMatrixInverse;
uniform highp sampler2D boneTexture;
mat4 boneAt(float index) {
  int width = textureSize(boneTexture, 0).x;
  int first = int(index) * 4;
  ivec2 spot = ivec2(first % width, first / width);
  return mat4(texelFetch(boneTexture, spot, 0), texelFetch(boneTexture, spot + ivec2(1, 0), 0), texelFetch(boneTexture, spot + ivec2(2, 0), 0), texelFetch(boneTexture, spot + ivec2(3, 0), 0));
}
#endif
out vec3 vPosition;
out vec3 vNormal;
void main() {
  mat4 model = modelMatrix;
#ifdef MANY
  model = model * instanceMatrix;
#endif
  vec3 place = position;
#ifdef MOVES
  place += moved * moves;
#endif
  vec3 way = normal;
#ifdef BONES
  mat4 skin = boneAt(skinIndex.x) * skinWeight.x + boneAt(skinIndex.y) * skinWeight.y + boneAt(skinIndex.z) * skinWeight.z + boneAt(skinIndex.w) * skinWeight.w;
  skin = bindMatrixInverse * skin * bindMatrix;
  place = (skin * vec4(place, 1.0)).xyz;
  way = mat3(skin) * way;
#endif
  vec4 spot = model * vec4(place, 1.0);
  vPosition = spot.xyz;
  vNormal = mat3(model) * way;
#ifdef PICTURE
  vUv = uv;
#else
  vColor = color;
#endif
  gl_Position = projectionMatrix * viewMatrix * spot;
}`;

export const SNACK_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 cameraPosition;
uniform sampler2D screenLight;
uniform float lamps;
uniform float fade;
/** Up when a hand could take it. */
uniform float glow;
in vec3 vPosition;
in vec3 vNormal;
#ifdef PICTURE
in vec2 vUv;
uniform sampler2D picture;
uniform float shining;
#else
in vec3 vColor;
#endif
out vec4 color;
void main() {
#ifdef PICTURE
  vec3 paint = texture(picture, vUv).rgb;
#ifdef MOVES
  // Past the picture there is the inside of the mouth, darker the deeper, and then the tongue.
  if (vUv.x > 3.0) paint = vec3(0.5, 0.09, 0.1);
  else if (vUv.x > 1.5) paint = vec3(0.16, 0.014, 0.018) * (0.25 + 0.75 * clamp(vUv.y, 0.0, 1.0));
#endif
#else
  vec3 paint = vColor;
#endif
  vec3 normal = normalize(gl_FrontFacing ? vNormal : -vNormal);
  vec3 film = (textureLod(screenLight, vec2(0.3, 0.5), 0.0).rgb + textureLod(screenLight, vec2(0.7, 0.5), 0.0).rgb) * 0.5;
  vec3 toFilm = normalize(vec3(0.0, 0.25, -1.0));
  vec3 toLamps = normalize(vec3(-sign(vPosition.x) * 0.4, 1.0, 0.25));
  vec3 light = vec3(1.0, 0.66, 0.4) * lamps * (0.05 + 0.2 * max(dot(normal, toLamps), 0.0));
  light += film * (0.018 + 0.055 * max(dot(normal, toFilm), 0.0));
  // Never quite in the dark, or nobody would find them.
  light += vec3(0.004, 0.0036, 0.0045);
  vec3 toEye = normalize(cameraPosition - vPosition);
  float shine = pow(max(dot(normal, normalize(toEye + toFilm)), 0.0), 40.0);
  vec3 lit = paint * light * (1.0 + glow) + film * shine * 0.03 + glow * paint * 0.012;
#ifdef PICTURE
  // Yellow eyes have a light of their own.
  lit += paint * shining * smoothstep(0.25, 0.45, min(paint.r, paint.g) - paint.b);
#endif
  lit = 1.0 - exp(-lit * 6.0);
  color = vec4(pow(lit, vec3(1.0 / 2.2)) * fade, 1.0);
}`;
