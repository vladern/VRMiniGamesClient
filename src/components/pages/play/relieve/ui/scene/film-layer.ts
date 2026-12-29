import type { Texture, WebGLRenderer } from 'three';
import type { ExternalFramebuffers, FilmLayout, TextureSize } from './film-layer.types';
import { BOTH_EYES_FRAGMENT } from './film-shader';
import { FullscreenPass } from './fullscreen-pass';
import { SCREEN } from './screen-shape';
import { THREE } from './three';

/** About what the panels of a Quest 3 show of the screen from the seat, so the headset hardly has to resize it. */
const EYE_WIDTH = 1600;

/**
 * The film in a layer of its own. The headset itself keeps it in place at the full refresh rate, even
 * when the AI makes the room miss a frame, and it is only drawn again when the picture changes.
 */
export class FilmLayer {
  private readonly uniforms = {
    image: { value: null as Texture | null },
    depthMap: { value: null as Texture | null },
    screenPlane: { value: 0 },
    shift: { value: 0 },
    views: { value: [1, 1] },
  };
  private readonly pass = new FullscreenPass(BOTH_EYES_FRAGMENT, this.uniforms);
  private readonly target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  private readonly gl: WebGL2RenderingContext;
  private readonly framebuffer: WebGLFramebuffer;
  /** What the headset gave to draw on, for the report. */
  size = '';

  private constructor(
    private readonly renderer: WebGLRenderer,
    private readonly session: XRSession,
    private readonly binding: XRWebGLBinding,
    private readonly layer: XRCompositionLayer,
    private readonly layout: FilmLayout,
  ) {
    this.uniforms.views.value = layout === 'stereo-left-right' ? [2, 1] : [1, 2];
    this.gl = renderer.getContext() as WebGL2RenderingContext;
    this.framebuffer = this.gl.createFramebuffer();
    (renderer as WebGLRenderer & ExternalFramebuffers).setRenderTargetFramebuffer(this.target, this.framebuffer);
  }

  /** Null when the headset has no layers; then the film has to be drawn as part of the room. */
  static open(renderer: WebGLRenderer, session: XRSession, aspect: number, videoWidth: number, layout: FilmLayout): FilmLayer | null {
    const { xr } = renderer;
    const room = xr.getBaseLayer();
    const space = xr.getReferenceSpace();
    if (!session.renderState.layers?.length || !room || !space) return null;
    const { width, radius, distance, centerY } = SCREEN;
    const eyeWidth = Math.min(EYE_WIDTH, videoWidth);
    try {
      const binding = xr.getBinding();
      const layer = binding.createCylinderLayer({
        space,
        layout,
        viewPixelWidth: eyeWidth,
        viewPixelHeight: Math.round(eyeWidth / aspect),
        transform: new XRRigidTransform({ x: 0, y: centerY, z: radius - distance }),
        radius,
        centralAngle: width / radius,
        aspectRatio: aspect,
      });
      void session.updateRenderState({ layers: [room, layer] });
      return new FilmLayer(renderer, session, binding, layer, layout);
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

  /**
   * Draws both views at once over the whole picture. Asking for each eye apart left the right one empty on a
   * Quest 3, and this way it doesn't matter whether both answers are the same texture.
   */
  draw(frame: XRFrame, image: Texture, depthMap: Texture | null, relief: number, screenPlane: number): void {
    const { gl, uniforms, target } = this;
    uniforms.image.value = image;
    uniforms.depthMap.value = depthMap;
    uniforms.screenPlane.value = screenPlane;
    uniforms.shift.value = depthMap ? relief / 2 : 0;

    const { colorTexture, colorTextureWidth, colorTextureHeight, viewport }: XRWebGLSubImage & TextureSize = this.binding.getSubImage(this.layer, frame, 'left');
    const [columns, rows] = uniforms.views.value;
    const width = colorTextureWidth || viewport.width * columns;
    const height = colorTextureHeight || viewport.height * rows;
    this.size = `${this.layout} ${width}x${height}, left ${viewport.x} ${viewport.y} ${viewport.width} ${viewport.height}`;
    this.renderer.state.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTexture, 0);
    target.viewport.set(0, 0, width, height);
    this.pass.render(this.renderer, target);
  }

  dispose(): void {
    this.gl.deleteFramebuffer(this.framebuffer);
  }
}
