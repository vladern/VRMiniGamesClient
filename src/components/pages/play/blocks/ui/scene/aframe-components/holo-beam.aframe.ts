import type { MaterialComponent } from './tetris-aframe.types';

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float fade = pow(1.0 - clamp(vUv.y, 0.0, 1.0), 1.65);
    gl_FragColor = vec4(uColor, fade * uOpacity);
  }
`;

/** Light that fades upward: the horizon haze and the hologram cone. */
export const HOLO_BEAM: MaterialComponent<{ color: string; opacity: number }> = {
  name: 'vrmg-holo-beam',
  schema: {
    color: { type: 'color', default: '#00f5d4' },
    opacity: { type: 'number', default: 0.34 },
  },
  paint(mesh, data, three) {
    mesh.material = new three.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: three.DoubleSide,
      blending: three.AdditiveBlending,
      uniforms: {
        uColor: { value: new three.Color(data.color) },
        uOpacity: { value: data.opacity },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
    });
  },
};
