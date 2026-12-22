import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../components/shared/icon/icon.component';
import { SITE_SECTIONS } from '../app-shell/site-sections.constants';
import type { SitePlace } from '../app-shell/site-place.types';

/** Main menu on phones, where the top bar has no room for it. */
@Component({
  selector: 'vrmg-tab-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  templateUrl: './tab-bar.component.html',
  styleUrl: './tab-bar.component.scss',
})
export class TabBarComponent {
  readonly place = input.required<SitePlace>();
  protected readonly tabs = [{ place: 'home', path: '/', shortLabel: 'Home', icon: 'home' } as const, ...SITE_SECTIONS];
}
