import { InjectionToken } from '@angular/core';

/** Public address of the site, without a trailing slash. Search engines need absolute URLs. */
export const SITE_URL = new InjectionToken<string>('SITE_URL');
