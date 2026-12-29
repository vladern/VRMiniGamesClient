import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import { FullscreenPass } from './fullscreen-pass';
import type { StoredFrame } from './frame-store.types';
import { THREE } from './three';

const COPY = /* glsl */ `
precision highp float;
uniform sampler2D source;
in vec2 vUv;
out vec4 color;
void main() { color = vec4(texture(source, vUv).rgb, 1.0); }`;

/** Keeps the latest video frames on the GPU so each one can wait for its depth map. */
export class FrameStore {
  readonly frames: StoredFrame[] = [];
  private readonly upload = new THREE.VideoFrameTexture();
  private readonly copy = new FullscreenPass(COPY, { source: { value: this.upload } });
  private readonly targets: WebGLRenderTarget[];
  private next = 0;

  constructor(width: number, height: number, readonly capacity: number) {
    this.targets = Array.from(
      { length: capacity },
      () => new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }),
    );
  }

  add(renderer: WebGLRenderer, frame: VideoFrame, time: number): Texture {
    const target = this.targets[this.next];
    this.next = (this.next + 1) % this.capacity;
    this.upload.setFrame(frame);
    this.copy.render(renderer, target);
    if (this.frames.length === this.capacity) this.frames.shift();
    this.frames.push({ time, texture: target.texture });
    return target.texture;
  }

  /** Seconds between the oldest frame that will still be here and the last one. */
  get span(): number {
    const { frames } = this;
    return frames.length > 2 ? frames[frames.length - 1].time - frames[1].time : 0;
  }

  clear(): void {
    this.frames.length = 0;
  }

  dispose(): void {
    this.upload.dispose();
    for (const target of this.targets) target.dispose();
  }
}
