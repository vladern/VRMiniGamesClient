import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import { FullscreenPass } from './fullscreen-pass';
import { THREE } from './three';

const COLUMNS = 32;
const WIDTH = 16;
const HEIGHT = 9;

const COPY = /* glsl */ `
precision highp float;
uniform sampler2D source;
in vec2 vUv;
out vec4 color;
void main() { color = vec4(textureLod(source, vUv, 0.0).rgb, 1.0); }`;

/** 1 if the picture looks more like the second mark than the first. */
const CHOOSE = /* glsl */ `
precision highp float;
uniform sampler2D image;
uniform sampler2D marks;
uniform ivec2 first;
uniform ivec2 second;
in vec2 vUv;
out vec4 color;
void main() {
  float toFirst = 0.0;
  float toSecond = 0.0;
  for (int y = 0; y < ${HEIGHT}; y++) {
    for (int x = 0; x < ${WIDTH}; x++) {
      vec3 now = textureLod(image, (vec2(x, y) + 0.5) / vec2(${WIDTH}, ${HEIGHT}), 0.0).rgb;
      toFirst += distance(now, texelFetch(marks, first + ivec2(x, y), 0).rgb);
      toSecond += distance(now, texelFetch(marks, second + ivec2(x, y), 0).rgb);
    }
  }
  color = vec4(toSecond < toFirst ? 1.0 : 0.0, 0.0, 0.0, 1.0);
}`;

/** Tiny copies of the frames the AI saw, to tell on which side of a change of shot a picture is. Never leaves the GPU. */
export class PictureMarks {
  private readonly upload = new THREE.VideoFrameTexture();
  private readonly copy = new FullscreenPass(COPY, { source: { value: this.upload } });
  private readonly marks: WebGLRenderTarget;
  private readonly answer: WebGLRenderTarget;
  private readonly uniforms = { image: { value: null as Texture | null }, marks: { value: null as Texture | null }, first: { value: [0, 0] }, second: { value: [0, 0] } };
  private readonly choice = new FullscreenPass(CHOOSE, this.uniforms);
  private readonly slots: number;
  private next = 0;

  constructor(capacity: number) {
    const rows = Math.ceil(capacity / COLUMNS);
    this.slots = rows * COLUMNS;
    const options = { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.marks = new THREE.WebGLRenderTarget(COLUMNS * WIDTH, rows * HEIGHT, options);
    this.answer = new THREE.WebGLRenderTarget(1, 1, options);
    this.uniforms.marks.value = this.marks.texture;
  }

  take(renderer: WebGLRenderer, frame: VideoFrame): number {
    const slot = this.next;
    this.next = (this.next + 1) % this.slots;
    const [x, y] = this.corner(slot);
    this.marks.viewport.set(x, y, WIDTH, HEIGHT);
    this.upload.setFrame(frame);
    this.copy.render(renderer, this.marks);
    return slot;
  }

  /** A single pixel with 0 for the first mark or 1 for the second, whichever the picture looks like. */
  choose(renderer: WebGLRenderer, image: Texture, first: number, second: number): Texture {
    this.uniforms.image.value = image;
    this.uniforms.first.value = this.corner(first);
    this.uniforms.second.value = this.corner(second);
    this.choice.render(renderer, this.answer);
    return this.answer.texture;
  }

  dispose(): void {
    this.upload.dispose();
    this.marks.dispose();
    this.answer.dispose();
  }

  private corner(slot: number): [number, number] {
    return [(slot % COLUMNS) * WIDTH, Math.floor(slot / COLUMNS) * HEIGHT];
  }
}
