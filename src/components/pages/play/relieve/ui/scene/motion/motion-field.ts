import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import { FullscreenPass } from '../fullscreen-pass';
import { THREE } from '../three';
import { AGREE_FRAGMENT, SEARCH_FRAGMENT, SHARPEN_FRAGMENT } from './motion-shader';
import { SMALL } from './small-picture';

/** From the smallest copy to the largest: each one starts from what the one before found. */
const LEVELS = [2, 1, 0];

/** Follows each part of a picture to where it is in another one. */
export class MotionField {
  private readonly targets = LEVELS.map((level) => ({ found: this.target(level), agreed: this.target(level) }));
  private readonly uniforms = {
    picture: { value: null as Texture | null },
    other: { value: null as Texture | null },
    coarse: { value: null as Texture | null },
    pixel: { value: [0, 0] },
    level: { value: 0 },
    around: { value: [0, 0] },
  };
  private readonly search = new FullscreenPass(SEARCH_FRAGMENT, this.uniforms);
  private readonly sharpen = new FullscreenPass(SHARPEN_FRAGMENT, this.uniforms);

  private readonly agree = new FullscreenPass(AGREE_FRAGMENT, this.uniforms);

  /** How far to look, in 40ths of the width and 22nds of the height of the picture. */
  constructor(around: readonly [number, number]) {
    this.uniforms.around.value = [...around];
  }

  /** The way to each part of `other` and how different it is there. */
  get texture(): Texture {
    return this.targets[LEVELS.length - 1].agreed.texture;
  }

  follow(renderer: WebGLRenderer, picture: Texture, other: Texture): void {
    const { uniforms, targets } = this;
    uniforms.picture.value = picture;
    uniforms.other.value = other;
    for (const [index, level] of LEVELS.entries()) {
      const { found, agreed } = targets[index];
      uniforms.level.value = level;
      uniforms.pixel.value = [1 / found.width, 1 / found.height];
      uniforms.coarse.value = index > 0 ? targets[index - 1].agreed.texture : null;
      (index > 0 ? this.sharpen : this.search).render(renderer, found);
      uniforms.coarse.value = found.texture;
      this.agree.render(renderer, agreed);
    }
  }

  dispose(): void {
    for (const { found, agreed } of this.targets) {
      found.dispose();
      agreed.dispose();
    }
  }

  private target(level: number): WebGLRenderTarget {
    return new THREE.WebGLRenderTarget(Math.round(SMALL.width / 2 ** level), Math.round(SMALL.height / 2 ** level), {
      depthBuffer: false,
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
  }
}
