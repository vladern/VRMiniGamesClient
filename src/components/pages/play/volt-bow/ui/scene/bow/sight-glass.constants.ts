/** The ring of the bow, from its grip. It matches `sight` in scripts/blender/bow_parts.py. */
export const SIGHT = { y: 0.128, z: -0.128, r: 0.034 } as const;

export const GLASS_VERTEX = `
  varying vec3 vAt;
  void main() {
    vec4 at = modelMatrix * vec4(position, 1.0);
    vAt = at.xyz;
    gl_Position = projectionMatrix * viewMatrix * at;
  }
`;

/**
 * A real reflex sight: each eye sees the dot on the line that goes from it to the place where the arrow will land.
 * When that line misses the glass, the side of the ring that is closest to it lights up.
 */
export const GLASS_FRAGMENT = `
  uniform vec3 middle;
  uniform vec3 across;
  uniform vec3 over;
  uniform vec3 aim;
  uniform vec3 color;
  uniform float radius;
  uniform float power;
  varying vec3 vAt;

  void main() {
    vec3 normal = cross(across, over);
    vec3 way = normalize(aim - cameraPosition);
    float far = dot(middle - cameraPosition, normal) / dot(way, normal);
    vec3 off = cameraPosition + way * far - middle;
    vec2 dotAt = vec2(dot(off, across), dot(off, over));
    vec2 here = vec2(dot(vAt - middle, across), dot(vAt - middle, over));
    float edge = length(here) / radius;
    // The marks keep their size for the eye, as if they were as far as the target.
    float away = distance(here, dotAt) / far;
    float spot = smoothstep(0.0052, 0.0036, away);
    float halo = 0.30 * exp(-away * 130.0);
    float circle = 0.75 * smoothstep(0.0013, 0.0004, abs(away - 0.0165));
    float isOut = smoothstep(0.96, 1.06, length(dotAt) / radius);
    float side = smoothstep(0.80, 0.97, dot(normalize(here), normalize(dotAt))) * smoothstep(0.74, 0.96, edge);
    float light = mix(spot + halo + circle, side, isOut) * power;
    vec3 seen = color * light + vec3(spot * 0.75 * power * (1.0 - isOut));
    gl_FragColor = vec4(seen + color * 0.035 * edge * edge, 1.0);
    #include <colorspace_fragment>
  }
`;
