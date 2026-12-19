import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../../../../shared/icon/icon.component';
import type { IconName } from '../../../../../shared/utils/icon-name';
import type { GameInfo } from '../../../../../shared/domain/game/game';
import type { DeviceTag, HubGameMeta } from '../domain/hub-catalog';

@Component({
  selector: 'vrmg-device-tags',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @for (device of devices(); track device) {
      <span class="vm-tag"><vrmg-icon [name]="tags[device].icon" /> {{ tags[device].label }}</span>
    }
  `,
  styles: `:host { display: contents; }`,
})
export class DeviceTagsComponent {
  readonly devices = input.required<DeviceTag[]>();
  protected readonly tags: Record<DeviceTag, { icon: IconName; label: string }> = {
    vr: { icon: 'vr', label: 'VR' },
    pc: { icon: 'screen', label: 'PC' },
    mobile: { icon: 'phone', label: 'Mobile' },
  };
}

@Component({
  selector: 'vrmg-game-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, DeviceTagsComponent],
  template: `
    <article class="vm-game" [style.--accent]="meta().accent">
      <div class="vm-game__cover">
        @if (game().coverImage; as cover) {
          <img [src]="cover" [alt]="game().coverAlt ?? game().title" width="1280" height="720" decoding="async" />
        }
        <div class="vm-game__tags"><vrmg-device-tags [devices]="meta().devices" /></div>
      </div>
      <div class="vm-game__body">
        <h3 class="vm-game__title">{{ game().title }}</h3>
        <p class="vm-game__tagline">{{ game().tagline ?? game().description }}</p>
        <div class="vm-game__meta">
          <span class="vm-game__players">
            <vrmg-icon name="users" />
            <span>{{ game().players }}</span>
          </span>
          <button type="button" class="vm-btn vm-btn--primary vm-btn--sm" [style.--accent]="meta().accent" [attr.aria-label]="'Play ' + game().title" (click)="play.emit()">
            <vrmg-icon name="play" />
            Play
          </button>
        </div>
      </div>
    </article>
  `,
  styles: `
    :host { display: block; }
    .vm-game { height: 100%; }
    .vm-game__body { flex: 1; }
    .vm-game__meta { margin-top: auto; }
    .vm-btn--sm { min-height: 44px; }

    @media (max-width: 680px) {
      .vm-game { flex-direction: row; align-items: center; gap: 12px; padding: 8px; border-radius: var(--radius-md); }
      .vm-game__cover { width: 104px; flex: none; border-radius: var(--radius-sm); overflow: hidden; }
      .vm-game__cover::after, .vm-game__tags, .vm-game__tagline { display: none; }
      .vm-game__body { display: grid; align-items: center; gap: 0 12px; padding: 0; min-width: 0; grid-template-columns: 1fr auto; }
      .vm-game__title { font-size: 17px; line-height: 22px; }
      .vm-game__meta { display: contents; }
      .vm-game__players { grid-row: 2; }
      .vm-game__players vrmg-icon { display: none; }
      .vm-btn { grid-column: 2; grid-row: 1 / span 2; width: 44px; padding: 0; font-size: 0; gap: 0; }
    }
  `,
})
export class GameCardComponent {
  readonly game = input.required<GameInfo>();
  readonly meta = input.required<HubGameMeta>();
  readonly play = output<void>();
}
