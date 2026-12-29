import type { WebGLRenderer } from 'three';
import { fitPicture } from '../../domain/film/fit-picture';
import { FLAT_FRAGMENT } from './film-shader';
import { FilmUniforms } from './film-uniforms';
import type { FilmView, FlatSettings } from './film-view.types';
import { FullscreenPass } from './fullscreen-pass';
import { THREE } from './three';

const MODES = { flat: 0, 'red-cyan': 1, 'red-green': 2, 'side-by-side': 3 } as const;
/** Beyond this nobody sees the difference, and a phone would get hot. */
const MAX_PIXEL_RATIO = 2;

/** The film on a normal screen, for coloured glasses, a 3D screen or none. */
export class FlatScreen {
  private readonly film = new FilmUniforms();
  private readonly uniforms = { ...this.film, mode: { value: 0 }, isGrey: { value: false }, fit: { value: new THREE.Vector2(1, 1) } };
  private readonly pass = new FullscreenPass(FLAT_FRAGMENT, this.uniforms);

  draw(renderer: WebGLRenderer, view: FilmView, aspect: number, { mode, isGrey, isSqueezed }: FlatSettings): void {
    const canvas = renderer.domElement;
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    const ratio = Math.min(MAX_PIXEL_RATIO, devicePixelRatio);
    const width = Math.round(clientWidth * ratio);
    const height = Math.round(clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
    this.film.set(view);
    this.uniforms.mode.value = MODES[mode];
    this.uniforms.isGrey.value = isGrey;
    // A 3D TV stretches each half to the whole screen; in a cardboard viewer they stay as they are.
    const isHalf = mode === 'side-by-side' && !isSqueezed;
    this.uniforms.fit.value.set(...fitPicture(width / height / (isHalf ? 2 : 1), aspect));
    this.pass.render(renderer, null);
  }
}
