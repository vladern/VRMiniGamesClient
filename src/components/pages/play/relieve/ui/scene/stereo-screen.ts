import type { Texture } from 'three';
import { screenGeometry } from './screen-shape';
import { THREE } from './three';

const VERTEX = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/**
 * Looks for the pixel this eye should see, from the nearest depth to the farthest, so near things
 * cover what is behind them and the gaps they leave are filled with the background next to them.
 * `shift` is the separation of this eye: positive for the left one, negative for the right one.
 */
const FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D image;
uniform sampler2D depthMap;
uniform float shift;
uniform float screenPlane;
uniform float hole;
in vec2 vUv;
out vec4 color;
const int STEPS = 10;

float sourceX(float depth) { return vUv.x - shift * (depth - screenPlane); }

void main() {
  if (hole > 0.5) { color = vec4(0.0); return; }
  float x = vUv.x;
  if (shift != 0.0) {
    float layer = 1.0;
    float gap = textureLod(depthMap, vec2(sourceX(1.0), vUv.y), 0.0).r - 1.0;
    for (int i = 1; i <= STEPS && gap < 0.0; i++) {
      float nextLayer = 1.0 - float(i) / float(STEPS);
      float nextGap = textureLod(depthMap, vec2(sourceX(nextLayer), vUv.y), 0.0).r - nextLayer;
      if (nextGap >= 0.0) {
        layer = mix(layer, nextLayer, gap / (gap - nextGap));
        gap = 0.0;
      } else {
        layer = nextLayer;
        gap = nextGap;
      }
    }
    x = sourceX(layer);
  }
  color = vec4(texture(image, vec2(x, vUv.y)).rgb, 1.0);
}`;

/** The cinema screen: one mesh per eye, on the layers three.js gives to each eye. */
export class StereoScreen {
  readonly group = new THREE.Group();
  private readonly shared = {
    image: { value: null as Texture | null },
    depthMap: { value: null as Texture | null },
    screenPlane: { value: 0.85 },
    hole: { value: 0 },
  };
  private readonly eyes = [1, -1].map((side) => ({ side, shift: { value: 0 } }));

  constructor(aspect: number) {
    const geometry = screenGeometry(aspect);
    this.eyes.forEach(({ shift }, index) => {
      const material = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { ...this.shared, shift },
        blending: THREE.NoBlending,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.layers.set(index + 1);
      this.group.add(mesh);
    });
  }

  show(image: Texture, depthMap: Texture | null): void {
    this.shared.image.value = image;
    this.shared.depthMap.value = depthMap;
  }

  /** `scale` is the separation between both views as a fraction of the image width; 0 shows plain 2D. */
  setRelief(scale: number, screenPlane: number): void {
    this.shared.screenPlane.value = screenPlane;
    for (const { side, shift } of this.eyes) shift.value = this.shared.depthMap.value ? (side * scale) / 2 : 0;
  }

  /** Cuts a hole in the room, for a video layer that the headset draws behind it. */
  setHole(open: boolean): void {
    this.shared.hole.value = open ? 1 : 0;
  }
}
