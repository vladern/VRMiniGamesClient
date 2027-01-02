/** A dome of hexagons, brighter at the rim. `up`: 1 closed, 0 gone; on the way the cells go out one by one. */
export const ARMOR_VERTEX = `
  varying vec3 vAt;
  varying vec3 vNormalV;
  varying vec3 vToEye;
  void main() {
    vAt = normalize(position);
    vec4 at = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vToEye = normalize(-at.xyz);
    gl_Position = projectionMatrix * at;
  }
`;

export const ARMOR_FRAGMENT = `
  uniform vec3 tint;
  uniform float up;
  uniform float time;
  varying vec3 vAt;
  varying vec3 vNormalV;
  varying vec3 vToEye;

  void main() {
    // The front of the dome faces the player, so its cells are not stretched there.
    vec2 p = vAt.xy * 4.5;
    vec2 s = vec2(1.0, 1.732);
    vec4 cells = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
    vec4 h = vec4(p - cells.xy * s, p - (cells.zw + 0.5) * s);
    bool first = dot(h.xy, h.xy) < dot(h.zw, h.zw);
    vec2 inCell = first ? h.xy : h.zw;
    vec2 id = first ? cells.xy : cells.zw + 9.0;
    vec2 a = abs(inCell);
    float edge = smoothstep(0.40, 0.49, max(a.x, dot(a, s * 0.5)));
    float dice = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
    float lit = smoothstep(dice * 0.8, dice * 0.8 + 0.2, up);
    float rim = pow(1.0 - abs(dot(normalize(vNormalV), normalize(vToEye))), 2.0);
    float wave = 0.5 + 0.5 * sin(time * 2.2 - vAt.y * 5.0 + dice * 2.0);
    float light = (rim * 0.75 + edge * (0.22 + 0.3 * wave) + 0.05) * lit + (1.0 - up) * lit * 0.6;
    gl_FragColor = vec4(tint * light, 1.0);
  }
`;
