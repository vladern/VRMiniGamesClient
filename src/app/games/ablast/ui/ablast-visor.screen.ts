import { VISOR_H, VISOR_W, type VisorModel, drawVisor } from '../domain/ablast-visor';

/** THREE comes from the A-Frame global, without types. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Three = any;

const RADIUS = 2;
const ARC = (72 * Math.PI) / 180;
const MIN_REDRAW_S = 0.08;

/** Curved screen in front of the eyes that shows the visor drawing and trails head turns a little. */
export class AblastVisorScreen {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly texture: Three;
  private readonly mesh: Three;
  private readonly lagged: Three;
  private key = '';
  private sinceDraw = 1;

  constructor(T: Three, readonly camera: Three, private readonly lag: boolean) {
    this.canvas.width = VISOR_W;
    this.canvas.height = VISOR_H;
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = T.LinearFilter;
    // Seen from inside the cylinder, so flip it horizontally.
    this.texture.wrapS = T.RepeatWrapping;
    this.texture.repeat.x = -1;
    this.texture.offset.x = 1;
    const height = (RADIUS * ARC * VISOR_H) / VISOR_W;
    const geometry = new T.CylinderGeometry(RADIUS, RADIUS, height, 32, 1, true, Math.PI - ARC / 2, ARC);
    const material = new T.MeshBasicMaterial({
      map: this.texture, transparent: true, side: T.BackSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
    });
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.renderOrder = 900;
    this.mesh.frustumCulled = false;
    this.lagged = new T.Quaternion();
    camera.add(this.mesh);
  }

  /** `zoom` enlarges it on flat screens, whose wide camera makes it look small. */
  update(model: VisorModel, dt: number, zoom: number): void {
    this.mesh.scale.set(zoom, zoom, 1);
    this.sinceDraw += dt;
    if (this.sinceDraw >= MIN_REDRAW_S) {
      const key = JSON.stringify(model);
      if (key !== this.key) {
        this.key = key;
        this.sinceDraw = 0;
        drawVisor(this.ctx, model);
        this.texture.needsUpdate = true;
      }
    }
    if (!this.lag) return;
    // The rig never rotates, so the camera quaternion is the head orientation.
    const head = this.camera.quaternion;
    this.lagged.slerp(head, 1 - Math.exp(-dt * 22));
    this.mesh.quaternion.copy(head).invert().multiply(this.lagged);
  }

  dispose(): void {
    this.camera.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
