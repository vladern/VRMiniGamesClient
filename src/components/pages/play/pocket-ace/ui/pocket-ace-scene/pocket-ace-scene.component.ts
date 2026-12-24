import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  type OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { AframeEntity, AframeScene } from '../../../../../shared/aframe/aframe.types';
import { controllerGamepad } from '../../../../../shared/aframe/controller-gamepad';
import { fullscreenStage } from '../../../../../shared/aframe/fullscreen-stage';
import { getThree } from '../../../../../shared/aframe/three-global';
import type { ThreeObject } from '../../../../../shared/aframe/three.types';
import { isXrPresenting } from '../../../../../shared/aframe/xr-presenting';
import type { PocketAceEvent, PocketAceShip, Vec3 } from '../../domain/pocket-ace.types';
import { MenuPanel } from '../menu/menu-panel';
import type { Menu } from '../menu/menu.types';
import { PocketAceRenderer } from '../scene/pocket-ace-renderer';
import type { PocketAceFrame } from '../scene/pocket-ace-renderer.types';
import { DESKTOP_REACH_M, HAND_POINTING, HAND_UP, SHIP_REACH_M } from '../scene/ship-hold.constants';

/** The dome around the player, the ship in the right hand and everything that flies. */
@Component({
  selector: 'vrmg-pocket-ace-scene',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pocket-ace-scene.component.html',
  styleUrl: './pocket-ace-scene.component.scss',
  host: {
    '(pointermove)': 'onPointerMove($event)',
    '(pointerdown)': 'onPointerDown($event)',
  },
})
export class PocketAceSceneComponent implements OnDestroy {
  readonly trigger = output<void>();
  readonly pause = output<void>();
  readonly vrChange = output<void>();

  /** Only while a headset is presenting. */
  readonly inVr = signal(false);
  /** In the headset, or with the game filling a flat screen. */
  readonly isImmersed = signal(false);
  private readonly sceneRef = viewChild.required<ElementRef<AframeScene>>('scene');
  private readonly cameraRef = viewChild.required<ElementRef<AframeEntity>>('camera');
  private readonly rightRef = viewChild.required<ElementRef<AframeEntity>>('right');
  private readonly leftRef = viewChild.required<ElementRef<AframeEntity>>('left');
  private renderer: PocketAceRenderer | null = null;
  private panel: MenuPanel | null = null;
  /** Mouse position on the stage, from -1 to 1 on each axis. */
  private pointer = { x: 0.15, y: -0.3 };

  get scene(): AframeScene {
    return this.sceneRef().nativeElement;
  }

  ngOnDestroy(): void {
    this.renderer?.dispose();
    this.panel?.dispose();
  }

  /** `menu` is only drawn in the headset; the flat page has its own. */
  draw(frame: Omit<PocketAceFrame, 'gaze'>, menu: Menu | null): void {
    this.ensureRenderer()?.draw({ ...frame, gaze: this.gaze() });
    if (!this.panel) return;
    const { ship, head, status } = frame.state;
    const isInVr = this.inVr();
    this.panel.group.visible = isInVr;
    this.panel.draw(isInVr ? menu : null, ship, head, isInVr && status === 'playing' ? this.handPosition() : null);
  }

  /** Option of the headset menu the ship points at, or -1. */
  hoveredOption(): number {
    return this.panel?.hoveredOption() ?? -1;
  }

  leaveVr(): void {
    void (this.scene as AframeEntity & { exitVR?: () => unknown }).exitVR?.();
  }

  react(events: PocketAceEvent[]): void {
    this.renderer?.react(events);
  }

  /** Where the ship should be: ahead of the right controller in VR, under the mouse on a flat screen. */
  shipTarget(): PocketAceShip | null {
    return this.inVr() ? this.handShip() : this.pointerShip();
  }

  /** Real position of the headset; null on a flat screen. */
  headPosition(): Vec3 | null {
    const three = getThree();
    const camera = this.cameraRef().nativeElement.object3D;
    if (!this.inVr() || !three || !camera) return null;
    const { x, y, z } = camera.getWorldPosition(new three.Vector3());
    return { x, y, z };
  }

  pulse(intensity: number, durationMs: number): void {
    if (!this.inVr()) return;
    // A-Frame keeps the connected controller in this component, not in meta-touch-controls.
    const gamepad = controllerGamepad(this.rightRef().nativeElement, 'tracked-controls');
    try {
      void gamepad?.hapticActuators?.[0]?.pulse?.(Math.min(1, intensity), durationMs);
    } catch {
      // Haptics are optional; some runtimes reject pulses while the page is not focused.
    }
  }

  /** Without a headset, the same button of A-Frame fills the screen: the mouse still flies the ship. */
  protected onVrChange(isImmersed: boolean): void {
    this.isImmersed.set(isImmersed);
    this.inVr.set(isImmersed && isXrPresenting(this.scene));
    this.vrChange.emit();
  }

  protected onPointerMove(event: PointerEvent): void {
    // The canvas and not the element: on the full screen they don't have the same size.
    const box = (this.scene.canvas ?? (event.currentTarget as HTMLElement)).getBoundingClientRect();
    this.pointer = {
      x: ((event.clientX - box.left) / box.width) * 2 - 1,
      y: 1 - ((event.clientY - box.top) / box.height) * 2,
    };
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.button === 0 && !this.inVr()) this.trigger.emit();
  }

  /** Where the left controller is, or null when it is not on. */
  private handPosition(): Vec3 | null {
    const three = getThree();
    const hand = this.leftRef().nativeElement.object3D;
    if (!three || !hand?.visible) return null;
    const { x, y, z } = hand.getWorldPosition(new three.Vector3());
    return { x, y, z };
  }

  private gaze(): Vec3 {
    const three = getThree();
    const camera: ThreeObject = this.cameraRef().nativeElement.object3D;
    if (!three || !camera) return { x: 0, y: 0, z: -1 };
    const { x, y, z } = camera.getWorldDirection(new three.Vector3());
    // A-Frame turns the camera's holder, which looks the other way.
    return { x: -x, y: -y, z: -z };
  }

  private handShip(): PocketAceShip | null {
    const three = getThree();
    const hand = this.rightRef().nativeElement.object3D;
    if (!three || !hand) return null;
    hand.updateWorldMatrix(true, false);
    const at = hand.getWorldPosition(new three.Vector3());
    const turn = hand.getWorldQuaternion(new three.Quaternion());
    const dir = new three.Vector3(HAND_POINTING.x, HAND_POINTING.y, HAND_POINTING.z).normalize().applyQuaternion(turn);
    const up = new three.Vector3(HAND_UP.x, HAND_UP.y, HAND_UP.z).normalize().applyQuaternion(turn);
    const pos = at.clone().addScaledVector(dir, SHIP_REACH_M);
    return {
      pos: { x: pos.x, y: pos.y, z: pos.z },
      dir: { x: dir.x, y: dir.y, z: dir.z },
      up: { x: up.x, y: up.y, z: up.z },
    };
  }

  private pointerShip(): PocketAceShip | null {
    const three = getThree();
    const camera = this.cameraRef().nativeElement.getObject3D?.('camera');
    if (!three || !camera) return null;
    const raycaster = new three.Raycaster();
    raycaster.setFromCamera(this.pointer, camera);
    const { origin, direction } = raycaster.ray;
    const pos = origin.clone().addScaledVector(direction, DESKTOP_REACH_M);
    return { pos: { x: pos.x, y: pos.y, z: pos.z }, dir: { x: direction.x, y: direction.y, z: direction.z } };
  }

  private ensureRenderer(): PocketAceRenderer | null {
    const three = getThree();
    const world: ThreeObject = (this.scene as AframeEntity).object3D;
    const webgl = this.scene.renderer;
    if (!this.renderer && three && world && webgl) {
      this.renderer = new PocketAceRenderer(three, world, webgl);
      this.panel = new MenuPanel(three);
      fullscreenStage(this.scene, this.scene.closest<HTMLElement>('.stage-card'));
      world.add(this.panel.group);
    }
    return this.renderer;
  }
}
