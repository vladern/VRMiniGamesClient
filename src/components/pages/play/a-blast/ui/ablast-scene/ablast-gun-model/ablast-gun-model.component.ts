import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { GUNS, HAND_MODEL } from '../../scene/ablast-guns.constants';

/** The equipped gun and the hand that holds it. All of them stay loaded, so changing is instant. */
@Component({
  selector: 'a-entity[vrmgAblastGunModel]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-gun-model.component.html',
})
export class AblastGunModelComponent {
  readonly weapon = input.required<AblastWeaponId>();
  readonly side = input<'left' | 'right'>('right');
  protected readonly guns = GUNS;
  protected readonly hand = HAND_MODEL;
}
