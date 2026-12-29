import type { NearbySearch, NearbyServer } from '../../domain/library/connection.types';
import { JELLYFIN_PORT, homeNetworks, isHomeHost } from '../../domain/library/home-network';
import type { JellyfinInfo } from './jellyfin.types';
import { localNetworkPermission } from './local-network-permission';

/** Fewer than the connections a browser opens at once, so the rest of the page goes on. */
const AT_ONCE = 128;
/** Nobody answers at most addresses, and at home the ones that do take much less. */
const PATIENCE_MS = 1500;
/** Once a server answers, what a second one gets to do the same. */
const GRACE_MS = 500;
/** The viewer may still be reading the question of the browser when there is nowhere left to look. */
const ANSWER_MS = 20_000;
const GLANCE_MS = 300;

/** Knocks on the doors of the home network, as a page can't hear the servers that announce themselves. */
export async function findServers(hints: string[], stop: AbortSignal): Promise<NearbySearch> {
  const before = await localNetworkPermission();
  // A page that comes from the same network doesn't need the permission, whatever the browser says about it.
  if (before !== 'prompt' || isHomeHost(location.hostname) || location.hostname === 'localhost') return look(hints, before === 'denied', stop);
  // The browser only asks when a device answers, and by then the page has stopped waiting for that one.
  const answered = new AbortController();
  const [early, answer] = await Promise.all([
    look(hints, false, AbortSignal.any([stop, answered.signal])).then((search) => {
      if (search.servers.length) answered.abort();
      return search;
    }),
    permissionAnswer(AbortSignal.any([stop, answered.signal])).then((state) => {
      answered.abort();
      return state;
    }),
  ]);
  return early.servers.length || answer === 'prompt' ? early : look(hints, answer === 'denied', stop);
}

/** Looks at the permission until the viewer answers, `stop`, or a while after every network has been visited. */
async function permissionAnswer(stop: AbortSignal): Promise<PermissionState | null> {
  const last = performance.now() + homeNetworks([]).length * 2 * PATIENCE_MS + ANSWER_MS;
  let state = await localNetworkPermission();
  while (state === 'prompt' && !stop.aborted && performance.now() < last) {
    await new Promise((resolve) => setTimeout(resolve, GLANCE_MS));
    state = await localNetworkPermission();
  }
  return state;
}

async function look(hints: string[], isDenied: boolean, stop: AbortSignal): Promise<NearbySearch> {
  const [first, ...others] = homeNetworks(hints);
  const networks = isDenied ? [] : [[`http://jellyfin.local:${JELLYFIN_PORT}`, ...first], ...others];
  // The development server passes this path on to the Jellyfin of its computer, for browsers that block http.
  for (const network of [...networks, [`${location.origin}/jellyfin`]]) {
    const servers = await knock(network, stop);
    if (servers.length || stop.aborted) return { servers, isDenied: false };
  }
  return { servers: [], isDenied };
}

async function knock(addresses: string[], stop: AbortSignal): Promise<NearbyServer[]> {
  const left = [...addresses];
  const found = new Map<string, NearbyServer>();
  const enough = new AbortController();
  const end = AbortSignal.any([stop, enough.signal]);
  const visit = async (): Promise<void> => {
    for (let address = left.shift(); address && !end.aborted; address = left.shift()) {
      const info = await ask(address, PATIENCE_MS, end);
      if (!info?.Id || !info.Version || found.has(info.Id)) continue;
      found.set(info.Id, { name: info.ServerName || 'Jellyfin', address });
      setTimeout(() => enough.abort(), GRACE_MS);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, visit));
  return [...found.values()];
}

async function ask(address: string, patience: number, stop: AbortSignal): Promise<JellyfinInfo | null> {
  try {
    const response = await fetch(`${address}/System/Info/Public`, { signal: AbortSignal.any([stop, AbortSignal.timeout(patience)]) });
    return (await response.json()) as JellyfinInfo | null;
  } catch {
    return null;
  }
}
