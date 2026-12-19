import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  type OnDestroy,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { AframeEntity, AframeScene } from '../../../../../shared/aframe/aframe.types';
import { controllerGamepad } from '../../../../../shared/aframe/controller-gamepad';
import { getThree } from '../../../../../shared/aframe/three-global';
import type { PocketAceEvent, PocketAceShip, PocketAceState, Vec3 } from '../../domain/pocket-ace.types';
import { PocketAceRenderer } from '../scene/pocket-ace-renderer';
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
  /** Score, shields and charges, written on the dome. */
  readonly hud = input.required<string>();
  /** Big text in the middle of the dome; empty hides it. */
  readonly banner = input.required<string>();
  readonly trigger = output<void>();
  readonly vrChange = output<void>();

  readonly inVr = signal(false);
  private readonly sceneRef = viewChild.required<ElementRef<AframeScene>>('scene');
  private readonly cameraRef = viewChild.required<ElementRef<AframeEntity>>('camera');
  private readonly rightRef = viewChild.required<ElementRef<AframeEntity>>('right');
  private renderer: PocketAceRenderer | null = null;
  /** Mouse position on the stage, from -1 to 1 on each axis. */
  private pointer = { x: 0.15, y: -0.3 };

  get scene(): AframeScene {
    return this.sceneRef().nativeElement;
  }

  ngOnDestroy(): void {
    this.renderer?.dispose();
  }

  draw(state: PocketAceState, nowS: number, dt: number): void {
    this.ensureRenderer()?.draw(state, nowS, dt);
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
    const gamepad = controllerGamepad(this.rightRef().nativeElement, 'meta-touch-controls');
    try {
      void gamepad?.hapticActuators?.[0]?.pulse?.(Math.min(1, intensity), durationMs);
    } catch {
      // Haptics are optional; some runtimes reject pulses while the page is not focused.
    }
  }

  protected onVrChange(inVr: boolean): void {
    this.inVr.set(inVr);
    this.vrChange.emit();
  }

  protected onPointerMove(event: PointerEvent): void {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.pointer = {
      x: ((event.clientX - box.left) / box.width) * 2 - 1,
      y: 1 - ((event.clientY - box.top) / box.height) * 2,
    };
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.button === 0 && !this.inVr()) this.trigger.emit();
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
    const world = (this.scene as AframeEntity).object3D;
    const webgl = this.scene.renderer;
    if (!this.renderer && three && world && webgl) this.renderer = new PocketAceRenderer(three, world, webgl);
    return this.renderer;
  }
}
