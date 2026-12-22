export interface PageMetaTags {
  title: string;
  description: string;
  /** Path of the page, with a leading slash. */
  path: string;
  /** Path of the picture shown when the page is shared. */
  image: string;
  /** False keeps the page out of search engines and leaves it without a canonical URL. */
  indexable?: boolean;
}
