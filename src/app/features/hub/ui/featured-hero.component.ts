import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { GameInfo } from '../../../core/domain/models';
import { IconComponent } from '../../../shared/ui/icon.component';
import type { HubGameMeta } from '../domain/hub-catalog';
import { DeviceTagsComponent } from './game-card.component';

@Component({
  selector: 'vrmg-featured-hero',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, DeviceTagsComponent],
  template: `
    <section class="hero" aria-label="Featured game" [style.--accent]="meta().accent">
      <img class="art" [src]="game().coverImage" [alt]="game().coverAlt ?? game().title" width="1280" height="720" />
      <div class="scrim" aria-hidden="true"></div>
      <div class="copy">
        <span class="vm-label eyebrow">{{ meta().eyebrow }}</span>
        <h1>{{ game().title }}</h1>
        <p>{{ meta().heroBlurb }}</p>
        <div class="tags">
          <vrmg-device-tags [devices]="meta().devices" />
          <span class="vm-tag"><vrmg-icon name="users" /> {{ game().players }}</span>
        </div>
        <div class="actions">
          <button type="button" class="vm-btn vm-btn--primary vm-btn--lg" [style.--accent]="meta().accent" (click)="play.emit()">
            <vrmg-icon name="play" /> Play now
          </button>
          @if (meta().supportsRooms) {
            <button type="button" class="vm-btn vm-btn--secondary vm-btn--lg" [disabled]="busy()" (click)="challenge.emit()">
              <vrmg-icon name="users" /> {{ busy() ? 'Creating room…' : 'Challenge a friend' }}
            </button>
          }
        </div>
      </div>
      <div class="thumbs" role="group" aria-label="Featured games">
        @for (item of games(); track item.id) {
          <button
            type="button"
            class="thumb"
            [attr.aria-label]="'Show ' + item.title"
            [attr.aria-pressed]="item.id === game().id"
            (click)="pick.emit(item.id)"
          >
            <img [src]="item.coverImage" alt="" />
          </button>
        }
      </div>
    </section>
  `,
  styles: [`
    .hero { position: relative; display: flex; align-items: flex-end; min-height: 500px; overflow: hidden; border-radius: var(--radius-lg); border: 1px solid var(--border-subtle); background: var(--bg-surface); }
    .art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .scrim { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(9, 10, 16, .96) 0%, rgba(9, 10, 16, .88) 42%, rgba(9, 10, 16, 0) 78%), linear-gradient(0deg, rgba(9, 10, 16, .8) 0%, rgba(9, 10, 16, 0) 40%); }
    .copy { position: relative; display: flex; flex-direction: column; gap: 16px; max-width: 560px; padding: 48px; }
    .eyebrow { color: var(--accent); }
    h1 { margin: 0; font: 700 64px/1 var(--font-display); letter-spacing: -.5px; }
    p { margin: 0; font-size: 18px; line-height: 28px; color: #d2d6e4; }
    .tags { display: flex; gap: 8px; flex-wrap: wrap; }
    .actions { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 8px; }
    .thumbs { position: absolute; right: 24px; bottom: 24px; display: flex; gap: 8px; }
    .thumb { width: 96px; height: 54px; padding: 0; overflow: hidden; border-radius: var(--radius-sm); border: 2px solid rgba(255, 255, 255, .18); background: var(--bg-sunken); opacity: .7; }
    .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .thumb:hover { opacity: 1; }
    .thumb[aria-pressed='true'] { border-color: var(--accent); opacity: 1; }
    .thumb:focus-visible { outline: 2px solid var(--neon-cyan); outline-offset: 3px; opacity: 1; }
    @media (max-width: 1000px) {
      .hero { flex-direction: column; align-items: flex-start; justify-content: flex-end; }
      .copy { padding-bottom: 24px; }
      .thumbs { position: relative; right: auto; bottom: auto; padding: 0 48px 32px; }
    }
    @media (max-width: 680px) {
      .hero { min-height: 0; align-items: stretch; }
      .art { position: static; height: auto; aspect-ratio: 16 / 9; }
      .scrim, .thumbs, .tags { display: none; }
      .copy { padding: 16px; gap: 12px; max-width: none; }
      h1 { font-size: 34px; line-height: 38px; }
      p { font-size: 15px; line-height: 22px; }
      .actions { flex-direction: column; margin-top: 0; }
    }
  `],
})
export class FeaturedHeroComponent {
  readonly games = input.required<GameInfo[]>();
  readonly game = input.required<GameInfo>();
  readonly meta = input.required<HubGameMeta>();
  readonly busy = input(false);

  readonly play = output<void>();
  readonly challenge = output<void>();
  readonly pick = output<string>();
}
