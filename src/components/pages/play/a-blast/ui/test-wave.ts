import { isDevMode } from '@angular/core';
import { ABLAST_WAVES } from '../domain/ablast-waves';

/** `?wave=9` starts there, to try a boss without playing up to it. Only on the development server. */
export function testWave(): number {
  if (!isDevMode()) return 1;
  const wave = Number(new URLSearchParams(location.search).get('wave'));
  return Number.isInteger(wave) && wave >= 1 && wave <= ABLAST_WAVES.length ? wave : 1;
}
