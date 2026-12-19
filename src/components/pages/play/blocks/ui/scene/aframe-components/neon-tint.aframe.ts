import type { MaterialComponent } from './tetris-aframe.types';

const VERTEX_SHADER = `
  varying float vLocalY;
  varying vec3 vViewNormal;
  varying vec3 vViewPos;
  void main() {
    vLocalY = position.y;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uMaxY;
  uniform float uIntensity;
  varying float vLocalY;
  varying vec3 vViewNormal;
  varying vec3 vViewPos;
  void main() {
    float depthRatio = abs(vLocalY) / uMaxY;
    float rimMask = smoothstep(0.76, 0.89, depthRatio);
    vec3 n = normalize(vViewNormal);
    vec3 v = normalize(vViewPos);
    float fresnel = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 1.6);
    float edgeGlow = clamp(max(rimMask, fresnel * 0.9), 0.0, 1.0);
    vec3 darkCore = uColor * 0.40;
    vec3 neonRim = uColor * (1.15 * uIntensity) + vec3(0.18);
    vec3 finalColor = mix(darkCore, neonRim, edgeGlow);
    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

/** Dark core and glowing rim for the piece models. */
export const NEON_TINT: MaterialComponent<{ color: string; intensity: number }> = {
  name: 'vrmg-neon-tint',
  schema: {
    color: { type: 'color', default: '#00f5d4' },
    intensity: { type: 'number', default: 1.0 },
  },
  paint(mesh, data, three) {
    if (!mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    const maxY = box ? Math.max(Math.abs(box.min.y), Math.abs(box.max.y), 0.1) : 0.35;
    mesh.material = new three.ShaderMaterial({
      uniforms: {
        uColor: { value: new three.Color(data.color) },
        uMaxY: { value: maxY },
        uIntensity: { value: data.intensity },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
    });
  },
};
