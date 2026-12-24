/** Painted by scripts/blender/build_bow_backdrop.py. The view is the front, sharp; the sky is the whole ball around it, soft. */
export const BACKDROP = { view: '/models/volt-bow/ruins-view.webp', sky: '/models/volt-bow/ruins-sky.webp' } as const;

/** What the view covers, in degrees: to each side of the front, and from the horizon. */
export const VIEW_DEG = { side: 112, down: -14, up: 42 } as const;

export const VIEW_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 at = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
    gl_Position = at.xyww;
  }
`;

/** The edges of the view melt into the sky. */
export const VIEW_FRAGMENT = `
  uniform sampler2D map;
  uniform float melt;
  uniform float night;
  varying vec2 vUv;
  void main() {
    vec2 edge = smoothstep(vec2(0.0), vec2(0.05, 0.12), min(vUv, 1.0 - vUv));
    vec3 seen = texture2D(map, vUv).rgb * mix(vec3(1.0), vec3(0.07, 0.075, 0.2), night);
    gl_FragColor = vec4(seen, mix(1.0, edge.x * edge.y, melt));
    #include <colorspace_fragment>
  }
`;
