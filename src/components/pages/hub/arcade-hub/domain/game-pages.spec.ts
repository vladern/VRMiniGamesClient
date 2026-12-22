import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../../environments/environment';
import { DEFAULT_GAMES } from '../../../../../shared/domain/game/game-catalog';
import { GAME_PAGES } from './game-pages';
import { HUB_CATALOG } from './hub-catalog';

const readRootFile = (name: string) => readFileSync(new URL(`../../../../../../${name}`, import.meta.url), 'utf8');

describe('game pages', () => {
  it('gives every game its own address and complete text', () => {
    expect(new Set(HUB_CATALOG.map((game) => game.pagePath)).size).toBe(HUB_CATALOG.length);
    for (const game of HUB_CATALOG) {
      expect(game.pagePath).toMatch(/^\/games\/[a-z0-9-]+$/);
      expect(DEFAULT_GAMES.find((info) => info.id === game.id)?.coverImage, game.id).toBeTruthy();
      const copy = GAME_PAGES[game.id];
      expect(copy?.howToPlay.length, game.id).toBeGreaterThan(2);
      expect(copy.metaDescription.length, game.id).toBeLessThanOrEqual(160);
    }
  });

  it('writes different search results for each game', () => {
    const texts = Object.values(GAME_PAGES).flatMap((copy) => [copy.genre, copy.metaDescription]);
    expect(new Set(texts).size).toBe(texts.length);
  });
});

describe('hosting', () => {
  it('serves every game that the hub can open', () => {
    const { rewrites } = JSON.parse(readRootFile('vercel.json')) as { rewrites: { source: string }[] };
    const served = rewrites.map(({ source }) => new RegExp(`^${source}$`));
    for (const game of HUB_CATALOG) expect(served.some((path) => path.test(game.path)), game.path).toBe(true);
  });

  it('uses the same site address in index.html and in the environment', () => {
    const addresses = [...readRootFile('src/index.html').matchAll(/content="(https:\/\/[^"]+)"/g)].map((match) => match[1]);
    expect(addresses.length).toBeGreaterThan(0);
    for (const address of addresses) expect(address.startsWith(`${environment.siteUrl}/`), address).toBe(true);
  });
});
