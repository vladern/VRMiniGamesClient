import type { Ray, Vector3 } from 'three';
import { THREE } from '../three';
import { paintPanel } from './paint-panel';
import { PANEL_WIDTH, panelLayout } from './panel-layout';
import type { PanelAction, PanelControl, PanelLayout, PanelState } from './panel.types';

/** Pixels of the picture per pixel of the design. */
const SHARPNESS = 2;
const METRES = 0.94;
/** Painting it and handing it to the graphics chip takes a while, and doing so every second was a jerk of the film every second. */
const CLOCK_STEP_SECONDS = 5;
/** From the eyes. It stays under the picture, whose bottom edge never moves. */
const DISTANCE = 0.85;
const TOP_ANGLE = 0.29;
const TILT = 0.42;

/** The panel with the controls of the film, in front of the knees. */
export class ControlPanel {
  readonly group = new THREE.Group();
  private readonly canvas = Object.assign(document.createElement('canvas'), { width: PANEL_WIDTH * SHARPNESS, height: PANEL_WIDTH * SHARPNESS });
  private readonly context = this.canvas.getContext('2d')!;
  private readonly texture = new THREE.CanvasTexture(this.canvas);
  private readonly plane = new THREE.Plane();
  private layout: PanelLayout = { height: 0, controls: [], texts: [] };
  private shown = '';
  private hovered = -1;
  private held: PanelControl | null = null;

  constructor() {
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false });
    const geometry = new THREE.PlaneGeometry(METRES, METRES);
    // It hangs from its top edge, so a taller view grows towards the floor.
    geometry.translate(0, -METRES / 2, 0);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 10;
    mesh.position.set(0, -DISTANCE * Math.sin(TOP_ANGLE), -DISTANCE * Math.cos(TOP_ANGLE));
    mesh.rotation.x = -TILT;
    this.group.add(mesh);
  }

  /** The group goes where the eyes are, looking at the screen. */
  setEyes(x: number, y: number, z: number, turn: number): void {
    this.group.position.set(x, y, z);
    this.group.rotation.y = turn;
    this.group.updateMatrixWorld(true);
  }

  /** Draws it again only if something changed. */
  show(now: PanelState): void {
    const step = now.wantsPlay ? CLOCK_STEP_SECONDS : 1;
    const state = { ...now, position: Math.floor(now.position / step) * step };
    const shown = JSON.stringify({ ...state, hovered: this.hovered });
    if (shown === this.shown) return;
    this.shown = shown;
    this.layout = panelLayout(state);
    this.context.setTransform(SHARPNESS, 0, 0, SHARPNESS, 0, 0);
    paintPanel(this.context, this.layout, this.hovered);
    this.texture.needsUpdate = true;
  }

  /** Where a ray touches the panel, in its pixels, or null. */
  touch(ray: Ray, target: Vector3): { x: number; y: number } | null {
    const [mesh] = this.group.children;
    this.plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld), new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld));
    if (!ray.intersectPlane(this.plane, target)) return null;
    const local = mesh.worldToLocal(target.clone());
    const x = (local.x / METRES + 0.5) * PANEL_WIDTH;
    const y = (-local.y / METRES) * PANEL_WIDTH;
    return x >= 0 && x <= PANEL_WIDTH && y >= 0 && y <= this.layout.height ? { x, y } : null;
  }

  hover(point: { x: number; y: number } | null): void {
    this.hovered = point ? this.layout.controls.findIndex((control) => isInside(control, point)) : -1;
  }

  /** What was pressed, if anything. Sliders act at once and while they are dragged; the rest, when they are let go. */
  press(point: { x: number; y: number }): PanelAction | null {
    this.held = this.layout.controls.find((control) => isInside(control, point)) ?? null;
    return this.drag(point);
  }

  drag({ x }: { x: number }): PanelAction | null {
    return this.held?.kind === 'slider' ? this.held.act(Math.min(1, Math.max(0, (x - this.held.x) / this.held.width))) : null;
  }

  release(point: { x: number; y: number } | null): PanelAction | null {
    const { held } = this;
    this.held = null;
    return held && held.kind !== 'slider' && point && isInside(held, point) ? held.act(0) : null;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

const isInside = ({ x, y, width, height }: PanelControl, point: { x: number; y: number }): boolean =>
  point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height;
