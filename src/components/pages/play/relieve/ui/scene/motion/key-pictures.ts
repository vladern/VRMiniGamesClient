import type { Texture, WebGLRenderer } from 'three';
import { FullscreenPass } from '../fullscreen-pass';
import { THREE } from '../three';
import { SHRINK, SMALL, smallPicture } from './small-picture';

const TAKE = /* glsl */ `
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray source;
uniform float slot;
in vec2 vUv;
out vec4 color;
void main() { color = vec4(textureLod(source, vec3(vUv, slot), 0.0).rgb, 1.0); }`;

/** The maps on show, the next one and their neighbours. */
const AT_HAND = 5;

/** Small copies of the frames the AI saw, to follow what moved between them and the one on show. Never leaves the GPU. */
export class KeyPictures {
  private readonly upload = new THREE.VideoFrameTexture();
  private readonly shrink = new FullscreenPass(SHRINK, { source: { value: this.upload } });
  private readonly slots;
  private readonly takeUniforms;
  private readonly takeOut;
  /** The ones taken out, from the longest unused to the last used. */
  private readonly shown = Array.from({ length: AT_HAND }, () => ({ target: smallPicture(), slot: -1 }));
  private next = 0;

  constructor(private readonly capacity: number) {
    this.slots = new THREE.WebGLArrayRenderTarget(SMALL.width, SMALL.height, capacity, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.takeUniforms = { source: { value: this.slots.texture }, slot: { value: 0 } };
    this.takeOut = new FullscreenPass(TAKE, this.takeUniforms);
  }

  /** Remembers a frame and gives back where. */
  add(renderer: WebGLRenderer, frame: VideoFrame): number {
    const slot = this.next;
    this.next = (this.next + 1) % this.capacity;
    this.upload.setFrame(frame);
    this.shrink.render(renderer, this.slots, slot);
    // A copy already taken out of this place is of an older frame.
    for (const shown of this.shown) if (shown.slot === slot) shown.slot = -1;
    return slot;
  }

  /** The picture in a slot. The last five asked for can be used at once. */
  get(renderer: WebGLRenderer, slot: number): Texture {
    const index = Math.max(0, this.shown.findIndex((shown) => shown.slot === slot));
    const [shown] = this.shown.splice(index, 1);
    this.shown.push(shown);
    if (shown.slot !== slot) {
      shown.slot = slot;
      this.takeUniforms.slot.value = slot;
      this.takeOut.render(renderer, shown.target);
    }
    return shown.target.texture;
  }

  dispose(): void {
    this.upload.dispose();
    this.slots.dispose();
    for (const { target } of this.shown) target.dispose();
  }
}
