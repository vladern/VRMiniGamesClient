import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import { drawVisor } from './ablast-visor';
import type { VisorModel } from './ablast-visor.types';
import { VISOR_H, VISOR_ORDER, VISOR_W } from './ablast-visor.constants';
import { pinDepth } from './visor-depth';

const RADIUS = 2;
const ARC = (72 * Math.PI) / 180;
const MIN_REDRAW_S = 0.08;

/** Curved screen in front of the eyes that shows the visor drawing and trails head turns a little. */
export class AblastVisorScreen {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly texture: ThreeObject;
  private readonly mesh: ThreeObject;
  private readonly lagged: ThreeObject;
  private key = '';
  private sinceDraw = 1;

  constructor(T: Three, readonly camera: ThreeObject, private readonly lag: boolean) {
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
      map: this.texture, transparent: true, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
    });
    material.onBeforeCompile = (shader: { vertexShader: string }): void => {
      shader.vertexShader = pinDepth(shader.vertexShader);
    };
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.renderOrder = VISOR_ORDER;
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
