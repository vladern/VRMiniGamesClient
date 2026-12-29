import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three';
import { betweenSpans } from '../../domain/film/between-spans';
import { fullerMap } from '../../domain/film/fuller-map';
import { shotSpan } from '../../domain/film/shot-span';
import type { DepthMap } from '../../domain/ports/depth-estimator.port';
import type { ArrivedDepth } from '../../domain/together/together.types';
import type { Around } from '../../domain/around.types';
import type { ShownDepth, StoredDepth } from './depth-store.types';
import { FullscreenPass } from './fullscreen-pass';
import { KeyPictures } from './motion/key-pictures';
import { MotionField } from './motion/motion-field';
import { FAR, NEAR } from './motion/reach';
import { ShotChoice } from './motion/shot-choice';
import { SHRINK, smallPicture } from './motion/small-picture';
import { SteadyMaps } from './motion/steady-maps';
import { REFINE_FRAGMENT } from './refine-shader';
import { shotOf } from './shot-of';
import { sideOfCut } from './side-of-cut';
import { SoftDepth } from './soft-depth';
import { THREE } from './three';

/** Little, because it is softened afterwards: `SoftDepth` counts on this size. */
const REFINED_LONG_SIDE = 160;
/** Pictures farther apart than this are not one after another. */
const IN_A_ROW_SECONDS = 0.15;

/** Holds the latest depth maps and makes out of them the depth of the picture on show. */
export class DepthStore {
  readonly maps: StoredDepth[] = [];
  /** Goes up when the maps are thrown away. */
  clears = 0;
  private readonly uniforms = {
    depthMap: { value: null as Texture | null },
    nextMap: { value: null as Texture | null },
    motion: { value: null as Texture | null },
    nextMotion: { value: null as Texture | null },
    choice: { value: null as Texture | null },
    isFollowed: { value: false },
    previous: { value: null as Texture | null },
    previousMotion: { value: null as Texture | null },
    hasPrevious: { value: false },
    blend: { value: 0 },
    toShot: { value: [1, 0] },
    nextToShot: { value: [1, 0] },
  };
  private readonly keys: KeyPictures;
  private readonly steady: SteadyMaps;
  /** The one on show and the one before it, which swap places with every picture. */
  private shown: ShownDepth;
  private spare: ShownDepth;
  private readonly soft: SoftDepth;
  private readonly shrinkUniforms = { source: { value: null as Texture | null } };
  private readonly shrink = new FullscreenPass(SHRINK, this.shrinkUniforms);
  private readonly choice = new ShotChoice();
  private readonly motions = [new MotionField(FAR), new MotionField(FAR), new MotionField(NEAR)] as const;
  private readonly pass = new FullscreenPass(REFINE_FRAGMENT, this.uniforms);

  constructor(videoWidth: number, videoHeight: number, readonly capacity: number) {
    // One more than the maps, for the frame the AI is busy with.
    this.keys = new KeyPictures(capacity + 1);
    this.steady = new SteadyMaps(this.keys);
    const scale = REFINED_LONG_SIDE / Math.max(videoWidth, videoHeight);
    const width = Math.round(videoWidth * scale);
    const height = Math.round(videoHeight * scale);
    this.soft = new SoftDepth(width, height);
    const refined = (): WebGLRenderTarget =>
      new THREE.WebGLRenderTarget(width, height, {
        depthBuffer: false,
        format: THREE.RedFormat,
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });
    this.shown = { refined: refined(), small: smallPicture(), time: 0, shot: null };
    this.spare = { refined: refined(), small: smallPicture(), time: 0, shot: null };
  }

  /** Without it, the depth goes from one map to the next without looking at what moves. Only to measure what it costs. */
  follows = true;

  get texture(): Texture {
    return this.soft.texture;
  }

  add({ data, width, height, span }: Pick<DepthMap, 'data' | 'width' | 'height' | 'span'>, about: Omit<StoredDepth, 'texture' | 'span'>): void {
    const texture = new THREE.DataTexture(data, width, height, THREE.RedFormat, THREE.UnsignedByteType);
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    if (this.maps.length === this.capacity) this.maps.shift()?.texture.dispose();
    this.maps.push({ ...about, span, texture });
  }

  mark(renderer: WebGLRenderer, frame: VideoFrame): number {
    return this.keys.add(renderer, frame);
  }

  /** Adds a map that somebody else made. */
  addArrived(renderer: WebGLRenderer, { data, picture, width, height, span, time, shot }: ArrivedDepth): void {
    this.add({ data, width, height, span }, { time, shot, mark: this.keys.put(renderer, picture) });
  }

  /** The small copy of the frame of a map, for somebody else. */
  readPicture(renderer: WebGLRenderer, mark: number): Promise<Uint8Array<ArrayBuffer>> {
    return this.keys.read(renderer, mark);
  }

  /** `time` is that of the image. */
  refine(renderer: WebGLRenderer, image: Texture, time: number, { before, after, mix }: Around<StoredDepth>): void {
    const { uniforms } = this;
    const side = after !== before && after.shot ? sideOfCut(after.shot, time) : fullerMap(before.span, after.span, mix);
    [this.shown, this.spare] = [this.spare, this.shown];
    this.shown.time = time;
    // A picture that may be on either side of a cut has nothing to do with the one before.
    this.shown.shot = side === null ? null : shotOf(this.maps, side === 1 ? after : before);
    uniforms.depthMap.value = before.texture;
    uniforms.nextMap.value = after.texture;
    uniforms.blend.value = side ?? -1;
    uniforms.toShot.value = this.toShot(before, time);
    uniforms.nextToShot.value = this.toShot(after, time);
    uniforms.isFollowed.value = false;
    uniforms.hasPrevious.value = false;
    // Even unused, it can't be the one being drawn.
    uniforms.previous.value = this.spare.refined.texture;
    if (this.follows && before.mark !== null && after.mark !== null) {
      uniforms.isFollowed.value = true;
      uniforms.depthMap.value = this.steady.get(renderer, before, this.maps);
      uniforms.nextMap.value = this.steady.get(renderer, after, this.maps);
      this.follow(renderer, image, before.mark, after.mark, side === null);
    }
    this.pass.render(renderer, this.shown.refined);
    this.soft.soften(renderer, this.shown.refined.texture);
  }

  /** Gets the map that comes after `shown` ready, so that the picture that needs it doesn't have to wait. */
  prepare(renderer: WebGLRenderer, shown: StoredDepth): void {
    const index = this.maps.indexOf(shown) + 1;
    // It is averaged with the one after it, which has to be there.
    if (this.follows && index > 0 && index + 1 < this.maps.length && this.maps[index].mark !== null) this.steady.get(renderer, this.maps[index], this.maps);
  }

  clear(): void {
    for (const { texture } of this.maps) texture.dispose();
    this.maps.length = 0;
    this.clears++;
    this.steady.clear();
    this.shown.shot = null;
  }

  dispose(): void {
    this.clear();
    for (const { refined, small } of [this.shown, this.spare]) {
      refined.dispose();
      small.dispose();
    }
    this.soft.dispose();
    this.keys.dispose();
    this.steady.dispose();
    this.choice.dispose();
    for (const motion of this.motions) motion.dispose();
  }

  /** How to turn the values of a map into those of its whole shot. */
  private toShot(map: StoredDepth, time: number): [number, number] {
    return betweenSpans(map.span, shotSpan(this.maps, this.maps.indexOf(map), time));
  }

  /** Finds where each part of the picture is in those of both maps and in the one shown before. */
  private follow(renderer: WebGLRenderer, image: Texture, before: number, after: number, isUnclear: boolean): void {
    const { uniforms, shown, spare } = this;
    const [toBefore, toAfter, toPrevious] = this.motions;
    this.shrinkUniforms.source.value = image;
    this.shrink.render(renderer, shown.small);
    const picture = shown.small.texture;
    const first = this.keys.get(renderer, before);
    const second = this.keys.get(renderer, after);
    toBefore.follow(renderer, picture, first);
    toAfter.follow(renderer, picture, second);
    uniforms.motion.value = toBefore.texture;
    uniforms.nextMotion.value = toAfter.texture;
    if (isUnclear) uniforms.choice.value = this.choice.choose(renderer, picture, first, second);

    if (shown.shot === null || shown.shot !== spare.shot || Math.abs(shown.time - spare.time) > IN_A_ROW_SECONDS) return;
    toPrevious.follow(renderer, picture, spare.small.texture);
    uniforms.previousMotion.value = toPrevious.texture;
    uniforms.hasPrevious.value = true;
  }
}
