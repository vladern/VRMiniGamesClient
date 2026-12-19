import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import type { GameInfo } from '../../../../../../shared/domain/game/game';
import type { HubGameMeta } from '../../domain/hub-catalog';
import { DeviceTagsComponent } from '../device-tags/device-tags.component';

@Component({
  selector: 'vrmg-game-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, DeviceTagsComponent],
  templateUrl: './game-card.component.html',
  styleUrl: './game-card.component.scss',
})
export class GameCardComponent {
  readonly game = input.required<GameInfo>();
  readonly meta = input.required<HubGameMeta>();
  readonly play = output<void>();
}
