// Runs after `ng build` (npm "postbuild"). From the prerendered pages it writes sitemap.xml and robots.txt,
// and publishes the "not found" page as 404.html, the file Vercel serves with a real 404 status.
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/vr-mini-games-client/', import.meta.url));
const site = join(dist, 'browser');

const { routes } = JSON.parse(readFileSync(join(dist, 'prerendered-routes.json'), 'utf8'));
const pages = Object.keys(routes).sort();

const canonicals = pages
  .filter((route) => route !== '/404')
  .map((route) => {
    const html = readFileSync(join(site, route, 'index.html'), 'utf8');
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (!canonical) throw new Error(`${route} was prerendered without a canonical URL.`);
    if (new URL(canonical).pathname !== route) throw new Error(`${route} has the canonical URL of another page: ${canonical}`);
    return canonical;
  });
if (!pages.includes('/')) throw new Error('The home page was not prerendered.');

const urls = canonicals.map((url) => `  <url><loc>${url}</loc></url>`).join('\n');
writeFileSync(
  join(site, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
);
writeFileSync(join(site, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', canonicals[0])}\n`);

const notFound = join(site, '404', 'index.html');
if (!existsSync(notFound)) throw new Error('The 404 page was not prerendered.');
renameSync(notFound, join(site, '404.html'));
rmSync(join(site, '404'), { recursive: true });

console.log(`sitemap.xml: ${canonicals.length} pages\n${canonicals.join('\n')}`);
