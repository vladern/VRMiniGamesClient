import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import type { DeviceTag } from '../../domain/hub-catalog.types';
import type { IconName } from '../../../../../../shared/utils/icon-name.types';

@Component({
  selector: 'vrmg-device-tags',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  templateUrl: './device-tags.component.html',
  styleUrl: './device-tags.component.scss',
})
export class DeviceTagsComponent {
  readonly devices = input.required<DeviceTag[]>();
  protected readonly tags: Record<DeviceTag, { icon: IconName; label: string }> = {
    vr: { icon: 'vr', label: 'VR' },
    pc: { icon: 'screen', label: 'PC' },
    mobile: { icon: 'phone', label: 'Mobile' },
  };
}
