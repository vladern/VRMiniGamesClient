/**
 * Lit like the rest of the hall: by the lamps from above, and by the colours of the film from the front. `MANY` is
 * defined for what is drawn many times at once.
 */
export const SNACK_VERTEX = /* glsl */ `
precision highp float;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
in vec3 position;
in vec3 normal;
in vec3 color;
#ifdef MANY
in mat4 instanceMatrix;
#endif
out vec3 vPosition;
out vec3 vNormal;
out vec3 vColor;
void main() {
  mat4 model = modelMatrix;
#ifdef MANY
  model = model * instanceMatrix;
#endif
  vec4 spot = model * vec4(position, 1.0);
  vPosition = spot.xyz;
  vNormal = mat3(model) * normal;
  vColor = color;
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
in vec3 vColor;
out vec4 color;
void main() {
  vec3 normal = normalize(gl_FrontFacing ? vNormal : -vNormal);
  vec3 film = (textureLod(screenLight, vec2(0.3, 0.5), 0.0).rgb + textureLod(screenLight, vec2(0.7, 0.5), 0.0).rgb) * 0.5;
  vec3 toFilm = normalize(vec3(0.0, 0.25, -1.0));
  vec3 toLamps = normalize(vec3(-sign(vPosition.x) * 0.4, 1.0, 0.25));
  vec3 light = vec3(1.0, 0.66, 0.4) * lamps * (0.05 + 0.2 * max(dot(normal, toLamps), 0.0));
  light += film * (0.035 + 0.11 * max(dot(normal, toFilm), 0.0));
  // Never quite in the dark, or nobody would find them.
  light += vec3(0.004, 0.0036, 0.0045);
  vec3 toEye = normalize(cameraPosition - vPosition);
  float shine = pow(max(dot(normal, normalize(toEye + toFilm)), 0.0), 40.0);
  vec3 lit = vColor * light * (1.0 + glow) + film * shine * 0.03 + glow * vColor * 0.012;
  lit = 1.0 - exp(-lit * 6.0);
  color = vec4(pow(lit, vec3(1.0 / 2.2)) * fade, 1.0);
}`;
