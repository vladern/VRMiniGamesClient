import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandLogoComponent } from '../../components/shared/brand-logo/brand-logo.component';
import { DEFAULT_GAMES } from '../../shared/domain/game/game-catalog';
import { GAME_PAGE_PATHS } from '../../shared/domain/game/game-page-paths';
import { SITE_SECTIONS } from '../app-shell/site-sections.constants';

/** Links every page to every other public page, for players and for search engines. */
@Component({
  selector: 'vrmg-site-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BrandLogoComponent],
  templateUrl: './site-footer.component.html',
  styleUrl: './site-footer.component.scss',
})
export class SiteFooterComponent {
  protected readonly sections = SITE_SECTIONS;
  protected readonly games = Object.entries(GAME_PAGE_PATHS).map(([id, path]) => ({
    path,
    title: DEFAULT_GAMES.find((game) => game.id === id)?.title,
  }));
}
