// Lets Volt Cinema open without a connection once it has been used. It only looks after its own page:
// the films, and everything that goes to a Jellyfin server, never pass through its caches.
const PAGE = '/play/volt-cinema';
const CACHES = { page: 'relieve-page-v2', build: 'relieve-build-v1', files: 'relieve-files-v1' };
/** Files with their version in the address: they never change. */
const PINNED = ['https://aframe.io/releases/', 'https://cdn.jsdelivr.net/npm/onnxruntime-web@'];
const isBuilt = ({ origin, pathname }) => origin === location.origin && /-[\w-]{8}\.(js|css)$/.test(pathname);
const isFile = ({ origin, pathname }) => origin === location.origin && /^\/(fonts|relieve)\/|^\/(favicon|apple-touch-icon)/.test(pathname);

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => event.waitUntil(clean()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') {
    if (url.pathname === PAGE) event.respondWith(openPage(request));
  } else if (PINNED.some((address) => url.href.startsWith(address))) {
    // Asked for with CORS, an error can't pass for the file and stay for good.
    event.respondWith(fromCache(new Request(url, { mode: 'cors', credentials: 'omit' }), CACHES.files));
  } else if (isBuilt(url)) {
    event.respondWith(fromCache(request, CACHES.build));
  } else if (isFile(url)) {
    event.respondWith(fresh(request));
  }
});

/** The newest page, or the last one known. */
async function openPage(request) {
  const cache = await caches.open(CACHES.page);
  const known = await cache.match(PAGE);
  try {
    const response = await fetch(request);
    if (!response.ok) return response;
    const [page, before] = await Promise.all([response.clone().text(), known?.text()]);
    // A new version of the site brings files of its own, and the old ones are of no use.
    if (before !== undefined && page !== before) await caches.delete(CACHES.build);
    await cache.put(PAGE, response.clone());
    return response;
  } catch (error) {
    if (known) return cache.match(PAGE);
    throw error;
  }
}

async function fromCache(request, name) {
  const cache = await caches.open(name);
  // Range requests can't be kept, and nothing here should make one.
  return (await cache.match(request)) ?? keep(cache, request, await fetch(request));
}

async function fresh(request) {
  const cache = await caches.open(CACHES.files);
  try {
    return keep(cache, request, await fetch(request));
  } catch (error) {
    const known = await cache.match(request);
    if (known) return known;
    throw error;
  }
}

function keep(cache, request, response) {
  // An opaque answer may be an error in disguise. A full disk only means that it won't be there without a connection.
  if (response.status === 200) cache.put(request, response.clone()).catch(() => undefined);
  return response;
}

/** Only the caches of this file: the model of the AI has its own, and the rest of the site too. */
async function clean() {
  const names = await caches.keys();
  const mine = Object.values(CACHES);
  await Promise.all(names.filter((name) => /^relieve-(page|build|files)-/.test(name) && !mine.includes(name)).map((name) => caches.delete(name)));
  await self.clients.claim();
}
