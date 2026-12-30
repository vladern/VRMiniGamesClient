import type { WebGLRenderer } from 'three';
import type { ScreenShape } from '../../domain/room/screen-shape.types';
import type { ExternalFramebuffers, TextureSize } from './film-layer.types';
import { BOTH_EYES_FRAGMENT } from './film-shader';
import { FilmUniforms } from './film-uniforms';
import type { FilmView } from './film-view.types';
import { FullscreenPass } from './fullscreen-pass';
import { THREE } from './three';

/** About what the panels of a Quest 3 show of the screen from the seat, so the headset hardly has to resize it. */
const EYE_SIDE = 1600;

/** Where the axis of the cylinder is. */
const axis = ({ centerY, radius, z }: ScreenShape): XRRigidTransform => new XRRigidTransform({ x: 0, y: centerY, z: z + radius });

/**
 * The film in a layer of its own. The headset itself keeps it in place at the full refresh rate, even
 * when the AI makes the room miss a frame, and it is only drawn again when the picture changes.
 */
export class FilmLayer {
  private readonly uniforms = new FilmUniforms();
  private readonly pass = new FullscreenPass(BOTH_EYES_FRAGMENT, { ...this.uniforms });
  private readonly target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  private readonly gl: WebGL2RenderingContext;
  private readonly framebuffer: WebGLFramebuffer;
  /** What the headset gave to draw on, for the report. */
  size = '';

  private constructor(
    private readonly renderer: WebGLRenderer,
    private readonly session: XRSession,
    private readonly binding: XRWebGLBinding,
    private readonly layer: XRCylinderLayer,
  ) {
    this.gl = renderer.getContext() as WebGL2RenderingContext;
    this.framebuffer = this.gl.createFramebuffer();
    (renderer as WebGLRenderer & ExternalFramebuffers).setRenderTargetFramebuffer(this.target, this.framebuffer);
  }

  /**
   * Null when the headset has no layers; then the film has to be drawn as part of the room. `aspect` is that of the
   * tallest picture it will have to show, as the number of pixels can't change later.
   */
  static open(renderer: WebGLRenderer, session: XRSession, space: XRReferenceSpace, aspect: number, shape: ScreenShape): FilmLayer | null {
    const { xr } = renderer;
    const room = xr.getBaseLayer();
    if (!session.renderState.layers?.length || !room) return null;
    try {
      const binding = xr.getBinding();
      const layer = binding.createCylinderLayer({
        space,
        layout: 'stereo-left-right',
        viewPixelWidth: Math.round(EYE_SIDE * Math.min(1, aspect)),
        viewPixelHeight: Math.round(EYE_SIDE / Math.max(1, aspect)),
        transform: axis(shape),
        radius: shape.radius,
        centralAngle: shape.width / shape.radius,
        aspectRatio: shape.width / shape.height,
      });
      // The film goes behind, and is seen through a `ScreenHole` of the room.
      void session.updateRenderState({ layers: [layer, room] });
      return new FilmLayer(renderer, session, binding, layer);
    } catch (error) {
      console.warn('The film goes without a layer of its own', error);
      return null;
    }
  }

  /** New layers join the session on the next frame, and before that they can't be drawn. */
  get ready(): boolean {
    return this.session.renderState.layers?.includes(this.layer) ?? false;
  }

  /** Whether the headset lost the picture and needs it again. */
  get needsRedraw(): boolean {
    return this.layer.needsRedraw;
  }

  setSpace(space: XRReferenceSpace): void {
    this.layer.space = space;
  }

  setShape(shape: ScreenShape): void {
    this.layer.transform = axis(shape);
    this.layer.radius = shape.radius;
    this.layer.centralAngle = shape.width / shape.radius;
    this.layer.aspectRatio = shape.width / shape.height;
  }

  /**
   * Draws both views at once over the whole picture. Asking for each eye apart left the right one empty on a
   * Quest 3, and this way it doesn't matter whether both answers are the same texture.
   */
  draw(frame: XRFrame, view: FilmView): void {
    const { gl, target } = this;
    this.uniforms.set(view);
    const { colorTexture, colorTextureWidth, colorTextureHeight, viewport }: XRWebGLSubImage & TextureSize = this.binding.getSubImage(this.layer, frame, 'left');
    const width = colorTextureWidth || viewport.width * 2;
    const height = colorTextureHeight || viewport.height;
    this.size = `${width}x${height}, left ${viewport.x} ${viewport.y} ${viewport.width} ${viewport.height}`;
    this.renderer.state.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTexture, 0);
    target.viewport.set(0, 0, width, height);
    this.pass.render(this.renderer, target);
  }

  dispose(): void {
    this.gl.deleteFramebuffer(this.framebuffer);
    this.target.dispose();
  }
}
