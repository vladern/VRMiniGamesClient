import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { DeviceTagsComponent } from '../device-tags/device-tags.component';
import type { HubGameMeta } from '../../domain/hub-catalog.types';
import type { GameInfo } from '../../../../../../shared/domain/game/game.types';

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
