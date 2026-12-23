/** `look`: white flash from 0 to 1, seed, ice (1 for the loose crystals) and fade. */
export const CUBE_VERTEX = `
  attribute vec4 look;
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec3 vTint;
  varying vec3 vNormal;
  varying vec3 vSideU;
  varying vec3 vSideV;
  varying vec3 vAt;
  void main() {
    vUv = uv * 2.0 - 1.0;
    vLook = look;
    vTint = instanceColor;
    mat3 turn = mat3(modelViewMatrix) * mat3(instanceMatrix);
    vec3 side = abs(normal.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(-normal.z, 0.0, normal.x) * -1.0;
    vNormal = normalize(turn * normal);
    vSideU = normalize(turn * side);
    vSideV = cross(vNormal, vSideU);
    vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vAt = at.xyz;
    gl_Position = projectionMatrix * at;
  }
`;

/** Glass cube with a neon frame: beveled edges that catch the light, a lit pane inside and a reflection that moves with the head. */
export const CUBE_FRAGMENT = `
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec3 vTint;
  varying vec3 vNormal;
  varying vec3 vSideU;
  varying vec3 vSideV;
  varying vec3 vAt;

  void main() {
    vec2 a = abs(vUv);
    float edge = max(a.x, a.y);
    float soft = fwidth(edge) * 1.2;
    float bevel = smoothstep(0.90 - soft, 0.90 + soft, edge);
    float frame = smoothstep(0.66 - soft, 0.66 + soft, edge) * (1.0 - bevel);
    float groove = smoothstep(0.58 - soft, 0.58 + soft, edge) * (1.0 - frame) * (1.0 - bevel);
    float pane = 1.0 - max(max(frame, groove), bevel);

    // The bevel leans outwards on the nearest side.
    vec2 lean = (a.x > a.y ? vec2(sign(vUv.x), 0.0) : vec2(0.0, sign(vUv.y))) * bevel * 0.9 - vUv * pane * 0.22;
    vec3 n = normalize(vNormal + vSideU * lean.x + vSideV * lean.y);
    vec3 eye = normalize(-vAt);
    vec3 away = reflect(-eye, n);
    float rim = pow(1.0 - max(0.0, dot(n, eye)), 3.0);
    float lamp = pow(max(0.0, dot(away, normalize(vec3(-0.35, 0.8, 0.5)))), 24.0);
    float streak = smoothstep(0.02, 0.0, abs(fract(away.x * 0.9 + away.y * 0.7 + 0.1) - 0.5) - 0.07) * pane;

    float glow = 1.0 - edge * 0.75;
    vec3 ice = mix(vTint, vec3(0.80, 0.96, 1.0), 0.6);
    vec3 tint = mix(vTint, ice, vLook.z);
    vec3 color = tint * 0.10;
    color += tint * pane * (0.05 + 0.34 * glow * glow);
    color += mix(tint, vec3(1.0), 0.07) * frame;
    color += tint * bevel * (0.22 + 0.4 * max(0.0, n.y));
    color += vec3(1.0) * (lamp * (0.12 + 0.6 * (1.0 - pane)) + rim * 0.05) + tint * rim * 0.3 + vec3(0.85, 0.95, 1.0) * streak * 0.05;
    float crack = vLook.z * smoothstep(0.03, 0.0, abs(vUv.x * 0.6 + vUv.y - 0.25 + 0.5 * sin(vUv.x * 5.0 + vLook.y)));
    color += crack * 0.6 * pane;
    color = mix(color, vec3(1.0), clamp(vLook.x, 0.0, 1.0) * (0.80 + 0.20 * max(frame, glow)));
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;
