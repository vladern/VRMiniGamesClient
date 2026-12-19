import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { AblastWeaponId } from '../../../domain/ablast-weapons.types';
import { GUNS } from '../../scene/ablast-guns.constants';

/** The model of the equipped gun. All of them stay loaded, so changing is instant. */
@Component({
  selector: 'a-entity[vrmgAblastGunModel]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-gun-model.component.html',
})
export class AblastGunModelComponent {
  readonly weapon = input.required<AblastWeaponId>();
  protected readonly guns = GUNS;
}
