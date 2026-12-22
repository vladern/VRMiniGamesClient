import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageMeta } from '../../../../../shared/page-meta/page-meta';

@Component({
  selector: 'vrmg-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.scss',
})
export class NotFoundComponent {
  constructor() {
    inject(PageMeta).set({
      title: 'Page not found · VR MiniGames',
      description: 'This page does not exist. Find every game in the arcade.',
      path: '/404',
      image: '/og-image.jpg',
      indexable: false,
    });
  }
}
