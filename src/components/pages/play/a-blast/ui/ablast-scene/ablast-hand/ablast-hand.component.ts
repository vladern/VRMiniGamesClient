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
import { DEFLECTOR_GRIP, EMITTER } from '../../scene/ablast-deflector.constants';
import { BARREL_AXIS, BARREL_PITCH_RAD } from '../../scene/ablast-guns.constants';
import type { BlasterPose } from '../../scene/ablast-weapon-anim.types';
import type { GunStock } from '../../scene/guns/gun-stock';
import { shieldOpen } from '../../scene/guns/shield-open';
import { AblastDeflectorComponent } from '../ablast-deflector/ablast-deflector.component';
import { AblastGunModelComponent } from '../ablast-gun-model/ablast-gun-model.component';
import { AblastMuzzleFlashComponent } from '../ablast-muzzle-flash/ablast-muzzle-flash.component';

const DEG = Math.PI / 180;

/** A headset controller holding a gun with its laser sight. */
@Component({
  selector: 'a-entity[vrmgAblastHand]',
  imports: [AblastDeflectorComponent, AblastGunModelComponent, AblastMuzzleFlashComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-hand.component.html',
})
export class AblastHandComponent {
  readonly weapon = input.required<AblastWeaponId>();
  readonly side = input.required<'left' | 'right'>();
  readonly sightColor = input.required<string>();
  /** This hand holds the raised deflector. */
  readonly deflecting = input(false);
  readonly deflectorEnergy = input(1);
  readonly deflectFlash = input(false);

  protected readonly deflectorRadius = DEFLECTOR_GRIP.hand.radius;
  protected readonly emitterPosition = `${EMITTER.x} ${EMITTER.y} ${EMITTER.z}`;
  protected readonly deflectorPosition = `0 ${BARREL_AXIS.y * DEFLECTOR_GRIP.hand.ahead} ${BARREL_AXIS.z * DEFLECTOR_GRIP.hand.ahead}`;
  protected readonly deflectorRotation = `${BARREL_PITCH_RAD / DEG} 0 0`;

  protected readonly muzzleShift = computed(() => muzzleShiftAttr(this.weapon()));
  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);
  private readonly gun = viewChild.required<ElementRef<AframeEntity>>('gun');
  private readonly muzzle = viewChild.required<ElementRef<AframeEntity>>('muzzle');
  private readonly aim = viewChild.required<ElementRef<AframeEntity>>('aim');
  private readonly emitter = viewChild.required<ElementRef<AframeEntity>>('emitter');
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
    // The disc grows out of the emitter, never out of the gun.
    const size = Math.max(0.001, shieldOpen(pose.gun.shield));
    this.emitter().nativeElement.object3D?.scale.set(size, size, size);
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

  /** The same direction, from the emitter of the deflector. */
  deflectorRay(): AimRay | null {
    const three = getThree();
    const ray = this.ray();
    const emitter = this.emitter().nativeElement.object3D;
    if (!three || !ray || !emitter) return null;
    const { x, y, z } = emitter.getWorldPosition(new three.Vector3());
    return { origin: { x, y, z }, dir: ray.dir };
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
