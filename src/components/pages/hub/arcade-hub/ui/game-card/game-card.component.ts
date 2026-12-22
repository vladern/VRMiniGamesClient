import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { GameSignComponent } from '../game-sign/game-sign.component';
import { DeviceTagsComponent } from '../device-tags/device-tags.component';
import type { HubGameMeta } from '../../domain/hub-catalog.types';
import type { GameInfo } from '../../../../../../shared/domain/game/game.types';

@Component({
  selector: 'vrmg-game-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, GameSignComponent, DeviceTagsComponent],
  templateUrl: './game-card.component.html',
  styleUrl: './game-card.component.scss',
})
export class GameCardComponent {
  readonly game = input.required<GameInfo>();
  readonly meta = input.required<HubGameMeta>();
  readonly play = output<void>();
}
