import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import { betweenSpans } from '../../../domain/film/between-spans';
import type { StoredDepth } from '../depth-store.types';
import { FullscreenPass } from '../fullscreen-pass';
import { THREE } from '../three';
import type { KeyPictures } from './key-pictures';
import { MotionField } from './motion-field';
import { FAR } from './reach';
import type { SteadyMap } from './steady-maps.types';
import { STEADY_FRAGMENT } from './steady-shader';

const newTarget = (): WebGLRenderTarget =>
  new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

/** Averages each map with its neighbours of the same shot. Keeps the two around the picture on show and the one that comes next. */
export class SteadyMaps {
  /** From the first made to the last. */
  private readonly done: SteadyMap[] = Array.from({ length: 3 }, () => ({ of: null, target: newTarget() }));
  private readonly motions = [new MotionField(FAR), new MotionField(FAR)] as const;
  private readonly uniforms = {
    own: { value: null as Texture | null },
    earlier: { value: null as Texture | null },
    later: { value: null as Texture | null },
    toEarlier: { value: this.motions[0].texture },
    toLater: { value: this.motions[1].texture },
    present: { value: [0, 0] },
    earlierToOwn: { value: [1, 0] },
    laterToOwn: { value: [1, 0] },
  };
  private readonly pass = new FullscreenPass(STEADY_FRAGMENT, this.uniforms);

  constructor(private readonly keys: KeyPictures) {}

  get(renderer: WebGLRenderer, map: StoredDepth, maps: readonly StoredDepth[]): Texture {
    const known = this.done.find(({ of }) => of === map);
    if (known) return known.target.texture;
    const index = maps.indexOf(map);
    const earlier = map.shot ? undefined : maps[index - 1];
    const later = maps[index + 1]?.shot ? undefined : maps[index + 1];
    const target = this.makeRoom(map);
    const { uniforms } = this;
    uniforms.own.value = map.texture;
    uniforms.earlier.value = (earlier ?? map).texture;
    uniforms.later.value = (later ?? map).texture;
    uniforms.earlierToOwn.value = betweenSpans((earlier ?? map).span, map.span);
    uniforms.laterToOwn.value = betweenSpans((later ?? map).span, map.span);
    uniforms.present.value = [this.follow(renderer, map, earlier, 0), this.follow(renderer, map, later, 1)];
    this.pass.render(renderer, target);
    return target.texture;
  }

  clear(): void {
    for (const place of this.done) place.of = null;
  }

  dispose(): void {
    for (const { target } of this.done) target.dispose();
    for (const motion of this.motions) motion.dispose();
  }

  /** 1 if there is something to follow, 0 if not. */
  private follow(renderer: WebGLRenderer, map: StoredDepth, neighbour: StoredDepth | undefined, side: 0 | 1): number {
    if (!neighbour || neighbour.mark === null || map.mark === null) return 0;
    this.motions[side].follow(renderer, this.keys.get(renderer, map.mark), this.keys.get(renderer, neighbour.mark));
    return 1;
  }

  /** Takes the place of the oldest one. The size of the maps changes with the quality. */
  private makeRoom(map: StoredDepth): WebGLRenderTarget {
    const { width, height } = map.texture.image as { width: number; height: number };
    const place = this.done.shift()!;
    this.done.push(place);
    place.of = map;
    place.target.setSize(width, height);
    return place.target;
  }
}
