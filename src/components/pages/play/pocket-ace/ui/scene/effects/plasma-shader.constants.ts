/** How far the light around a ball reaches, in radii of the bullet. */
export const HALO_REACH = 1.8;

/** A square that always faces the eye: the fragment shader draws a whole ball on it. */
export const PLASMA_VERTEX = /* glsl */ `
attribute float seed;
uniform float timeS;
varying vec2 vAt;
varying float vSeed;
void main() {
  float radius = length(instanceMatrix[0].xyz) * (1.0 + 0.05 * sin(timeS * 17.0 + seed * 40.0));
  vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 toEye = normalize(-center.xyz);
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), toEye));
  vec3 top = cross(toEye, side);
  vAt = position.xy * ${HALO_REACH.toFixed(2)};
  vSeed = seed;
  center.xyz += (side * vAt.x + top * vAt.y) * radius;
  gl_Position = projectionMatrix * center;
}`;

/** Boiling plasma: a white-hot heart, electric veins that crawl over the surface, and light that licks out around it. */
export const PLASMA_FRAGMENT = /* glsl */ `
uniform sampler2D noise;
uniform vec3 tint;
uniform vec3 deep;
uniform float timeS;
varying vec2 vAt;
varying float vSeed;

const float CORE = 0.86;

void main() {
  float far = length(vAt);
  if (far > ${HALO_REACH.toFixed(2)}) discard;
  vec2 jump = vec2(vSeed * 7.31, vSeed * 3.17);

  // The ball: its curve bends the noise, so the veins seem to go around it.
  float d = min(far / CORE, 1.0);
  float depth = sqrt(1.0 - d * d);
  vec2 skin = vAt / CORE * (0.16 + 0.12 * (1.0 - depth));
  float slow = texture2D(noise, skin + jump + vec2(timeS * 0.07, -timeS * 0.05)).r;
  float fast = texture2D(noise, skin * 1.9 - jump + vec2(-timeS * 0.13, timeS * 0.09) + slow * 0.22).g;
  float vein = 1.0 - smoothstep(0.0, 0.16, abs(fast - 0.5));
  float cloud = smoothstep(0.25, 0.8, slow * 0.6 + fast * 0.4);
  float rim = pow(1.0 - depth, 2.0);
  // Heat picks the color: deep violet, then the tint, and white only where it burns the most.
  float heat = cloud * 0.42 + vein * (0.62 - 0.25 * d) + smoothstep(0.45, 1.0, depth) * 0.72 + rim * 0.35;
  vec3 ball = mix(deep, tint * 1.15, smoothstep(0.05, 0.55, heat));
  ball = mix(ball, vec3(1.0, 0.88, 0.96), smoothstep(0.62, 1.15, heat));
  float solid = 1.0 - smoothstep(CORE - 0.05, CORE + 0.03, far);

  // The light around it, torn into tongues that move outwards.
  float out01 = clamp((far - CORE) / (${HALO_REACH.toFixed(2)} - CORE), 0.0, 1.0);
  float tongue = texture2D(noise, vAt / max(far, 0.01) * 0.21 + jump - vAt * 0.05 + timeS * 0.11).b;
  float glow = pow(1.0 - out01, 3.0) * (0.25 + 0.75 * smoothstep(0.3, 0.7, tongue));

  // Premultiplied: the ball hides what is behind it and its light only adds.
  gl_FragColor = vec4(ball * solid + tint * glow * 0.6 * (1.0 - solid), solid);
  #include <colorspace_fragment>
}`;
