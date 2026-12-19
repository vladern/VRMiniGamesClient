import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { IconName } from '../../../shared/utils/icon-name';

@Component({
  selector: 'vrmg-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './icon.component.html',
  styleUrl: './icon.component.scss',
})
export class IconComponent {
  readonly name = input.required<IconName>();
}
