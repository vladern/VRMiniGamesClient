import type { Three, ThreeObject } from '../../../../../shared/aframe/three.types';
import type { PocketAceShip, Vec3 } from '../../domain/pocket-ace.types';
import { PALETTE } from '../scene/pocket-ace-palette.constants';
import { TextPlate } from '../../../../../shared/aframe/text-plate';
import type { Menu } from './menu.types';

const WIDTH_M = 0.5;
const PIXELS_PER_M = 1400;
const HEAD_M = 0.11;
const ROW_M = 0.062;
const POINTER_M = 2;
/** Size of the panel when it sits on the wrist. */
const WRIST_SCALE = 0.62;

/** The menu in the headset: point at an option with the nose of the ship and pull the trigger. */
export class MenuPanel {
  readonly group: ThreeObject;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: ThreeObject;
  private readonly plate: ThreeObject;
  private readonly pointer: ThreeObject;
  private readonly tag: TextPlate;
  private readonly ray: ThreeObject;
  private readonly up: ThreeObject;
  private painted = '';
  private heightM = 0;
  /** Option under the pointer, or -1. */
  private hovered = -1;

  constructor(private readonly T: Three) {
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    const ink = new T.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.plate = new T.Mesh(new T.PlaneGeometry(1, 1), ink);
    const light = new T.MeshBasicMaterial({ color: PALETTE.shipGlow, transparent: true, opacity: 0.6, depthTest: false });
    this.pointer = new T.Mesh(new T.CylinderGeometry(0.0015, 0.0015, 1, 6), light);
    this.tag = new TextPlate(T, 0.09, 0.0225, 256, 64);
    this.group = new T.Group();
    this.group.add(this.plate, this.pointer, this.tag.mesh);
    this.plate.renderOrder = 20;
    this.pointer.renderOrder = 21;
    this.ray = new T.Raycaster();
    this.up = new T.Vector3(0, 1, 0);
  }

  hoveredOption(): number {
    return this.hovered;
  }

  /** `wrist` is the left hand, where the pause menu and its reminder sit; without it the menu floats in front. */
  draw(menu: Menu | null, ship: PocketAceShip, head: Vec3, wrist: Vec3 | null): void {
    this.plate.visible = menu !== null;
    this.pointer.visible = menu !== null;
    this.tag.mesh.visible = menu === null && wrist !== null;
    if (!menu) {
      this.hovered = -1;
      if (wrist) this.drawTag(wrist, head);
      return;
    }
    this.heightM = HEAD_M + menu.options.length * ROW_M + 0.02;
    this.plate.scale.set(WIDTH_M, this.heightM, 1).multiplyScalar(wrist ? WRIST_SCALE : 1);
    if (wrist) this.plate.position.set(wrist.x, wrist.y + (this.heightM * WRIST_SCALE) / 2 + 0.06, wrist.z);
    else this.plate.position.set(0, head.y - 0.12, -1.05);
    this.plate.lookAt(head.x, head.y, head.z);
    this.plate.updateMatrixWorld(true);
    this.point(ship, menu);
    this.paint(menu);
  }

  dispose(): void {
    this.texture.dispose();
    this.tag.dispose();
  }

  private drawTag(wrist: Vec3, head: Vec3): void {
    this.tag.write(['X: PAUSE'], PALETTE.shield);
    this.tag.mesh.position.set(wrist.x, wrist.y + 0.06, wrist.z);
    this.tag.mesh.lookAt(head.x, head.y, head.z);
  }

  private point({ pos, dir }: PocketAceShip, menu: Menu): void {
    const from = new this.T.Vector3(pos.x, pos.y, pos.z);
    const along = new this.T.Vector3(dir.x, dir.y, dir.z);
    this.ray.set(from, along);
    const [hit] = this.ray.intersectObject(this.plate, false);
    const row = hit ? Math.floor(((1 - hit.uv.y) * this.heightM - HEAD_M) / ROW_M) : -1;
    this.hovered = row >= 0 && row < menu.options.length ? row : -1;
    const length = hit ? hit.distance : POINTER_M;
    this.pointer.scale.set(1, length, 1);
    this.pointer.position.copy(from).addScaledVector(along, length / 2);
    this.pointer.quaternion.setFromUnitVectors(this.up, along);
  }

  private paint({ title, note, options }: Menu): void {
    const key = [title, note, this.hovered, ...options.map(({ label }) => label)].join('|');
    if (key === this.painted) return;
    this.painted = key;
    const width = WIDTH_M * PIXELS_PER_M;
    const height = Math.round(this.heightM * PIXELS_PER_M);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      // The texture can't change its size once it is on the GPU.
      this.texture.dispose();
    }
    const ink = this.canvas.getContext('2d');
    if (!ink) return;
    const row = ROW_M * PIXELS_PER_M;
    ink.clearRect(0, 0, width, height);
    ink.fillStyle = 'rgba(7, 11, 31, 0.9)';
    ink.fillRect(0, 0, width, height);
    ink.strokeStyle = PALETTE.shipGlow;
    ink.lineWidth = 4;
    ink.strokeRect(2, 2, width - 4, height - 4);
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    this.line(ink, title, width / 2, 58, 60, PALETTE.shipGlow);
    this.line(ink, note, width / 2, 116, 30, PALETTE.ship);
    options.forEach(({ label }, i) => {
      const top = HEAD_M * PIXELS_PER_M + i * row;
      const isOn = i === this.hovered;
      ink.fillStyle = isOn ? PALETTE.shipGlow : 'rgba(95, 243, 255, 0.12)';
      ink.fillRect(30, top + 5, width - 60, row - 10);
      this.line(ink, label, width / 2, top + row / 2, 40, isOn ? PALETTE.night : PALETTE.ship);
    });
    this.texture.needsUpdate = true;
  }

  private line(ink: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string): void {
    ink.font = `700 ${size}px "Segoe UI", Roboto, sans-serif`;
    ink.fillStyle = color;
    ink.fillText(text, x, y, this.canvas.width - 70);
  }
}
