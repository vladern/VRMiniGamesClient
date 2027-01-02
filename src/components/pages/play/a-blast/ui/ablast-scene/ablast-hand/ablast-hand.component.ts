import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { readXrThumbstick } from '../../../../../../../shared/utils/vr-controller.helper';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { controllerGamepad } from '../../../../../../shared/aframe/controller-gamepad';
import { getThree } from '../../../../../../shared/aframe/three-global';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import type { AimRay } from '../../input/aim.types';
import { muzzleShiftAttr } from '../../scene/ablast-guns';
import { BARREL_AXIS } from '../../scene/ablast-guns.constants';
import type { BlasterPose } from '../../scene/ablast-weapon-anim.types';
import type { GunStock } from '../../scene/guns/gun-stock';
import { AblastGunModelComponent } from '../ablast-gun-model/ablast-gun-model.component';
import { AblastMuzzleFlashComponent } from '../ablast-muzzle-flash/ablast-muzzle-flash.component';

const DEG = Math.PI / 180;

/** A headset controller holding a gun with its laser sight. */
@Component({
  selector: 'a-entity[vrmgAblastHand]',
  imports: [AblastGunModelComponent, AblastMuzzleFlashComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-hand.component.html',
})
export class AblastHandComponent {
  readonly weapon = input.required<AblastWeaponId>();
  readonly side = input.required<'left' | 'right'>();
  readonly sightColor = input.required<string>();

  protected readonly muzzleShift = computed(() => muzzleShiftAttr(this.weapon()));
  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);
  private readonly gun = viewChild.required<ElementRef<AframeEntity>>('gun');
  private readonly muzzle = viewChild.required<ElementRef<AframeEntity>>('muzzle');
  private readonly aim = viewChild.required<ElementRef<AframeEntity>>('aim');
  private readonly model = viewChild.required(AblastGunModelComponent);
  private readonly flash = viewChild.required(AblastMuzzleFlashComponent);

  glue(secondsLeft: number, nowS: number): void {
    this.model().glue(secondsLeft, nowS);
  }

  apply(pose: BlasterPose, stock: GunStock): void {
    const gun = this.gun().nativeElement.object3D;
    // The recoil goes back along the barrel.
    gun?.position.set(
      pose.offsetX,
      pose.offsetY - pose.offsetZ * BARREL_AXIS.y,
      -pose.offsetZ * BARREL_AXIS.z
    );
    gun?.rotation.set(pose.pitchDeg * DEG, 0, pose.rollDeg * DEG);
    this.model().apply(pose.gun, stock);
    this.flash().apply(pose);
  }

  /** Line of fire from the tip of the barrel, in world space. */
  ray(): AimRay | null {
    const three = getThree();
    const hand = this.element.nativeElement.object3D;
    const muzzle = this.muzzle().nativeElement.object3D;
    const aim = this.aim().nativeElement.object3D;
    if (!three || !hand || !muzzle || !aim) return null;
    // The trigger event comes before the scene is drawn, so the matrices are from the last frame.
    hand.updateWorldMatrix(true, true);
    const { x, y, z } = muzzle.getWorldPosition(new three.Vector3());
    const target = aim.getWorldPosition(new three.Vector3());
    return { origin: { x, y, z }, dir: { x: target.x - x, y: target.y - y, z: target.z - z } };
  }

  /** How far the real trigger is down, so that the finger of the model follows the one of the player. */
  trigger(): number {
    return controllerGamepad(this.element.nativeElement, 'tracked-controls')?.buttons?.[0]?.value ?? 0;
  }

  stick(): { x: number; y: number } {
    return readXrThumbstick(controllerGamepad(this.element.nativeElement, 'tracked-controls')?.axes);
  }

  pulse(intensity: number, durationMs: number): void {
    const gamepad = controllerGamepad(this.element.nativeElement, 'meta-touch-controls');
    try {
      void gamepad?.hapticActuators?.[0]?.pulse?.(Math.min(1, intensity), durationMs);
    } catch {
      // Haptics are a nice-to-have; some runtimes reject pulses while the page is not focused.
    }
  }
}
