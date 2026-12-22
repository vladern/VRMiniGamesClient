import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { SITE_URL } from '../../../shared/di/site-url.token';
import type { PageMetaTags } from './page-meta.types';

/** Writes what search engines and link previews read about the current page. */
@Injectable({ providedIn: 'root' })
export class PageMeta {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly siteUrl = inject(SITE_URL);

  set({ title, description, path, image, indexable = true }: PageMetaTags): void {
    const url = this.siteUrl + path;
    const imageUrl = this.siteUrl + image;
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ property: 'og:image', content: imageUrl });
    this.meta.updateTag({ name: 'twitter:image', content: imageUrl });
    if (indexable) {
      this.meta.removeTag('name="robots"');
      this.setCanonical(url);
    } else {
      this.meta.updateTag({ name: 'robots', content: 'noindex' });
      this.canonical()?.remove();
    }
  }

  private setCanonical(url: string): void {
    let link = this.canonical();
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private canonical(): HTMLLinkElement | null {
    return this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  }
}
