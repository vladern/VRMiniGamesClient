import type { DepthReady } from '../../domain/ports/depth-estimator.port';

/** Of the local game server, under the only path that the dev server passes on. */
const URL = '/graphql/relieve-report';
const KEPT_AT = 'relieve-model-kept-at';

/**
 * Tells the computer of who develops this where the model came from, and what the device says about its storage.
 * When the browser throws everything away, the date of the last time it was kept usually stays, and gives it away.
 */
export async function sendModelTrace({ gpu, loadMs, origin, steps }: DepthReady, isPersistent: boolean): Promise<void> {
  const keptAt = localStorage.getItem(KEPT_AT);
  if (origin === 'network') localStorage.setItem(KEPT_AT, new Date().toISOString());
  const { quota, usage } = await navigator.storage.estimate();
  const now = new Date().toISOString();
  const trace = { id: now.slice(0, 19).replace(/:/g, '-'), kind: 'model', address: location.origin, browser: navigator.userAgent, gpu, loadMs, origin, steps, keptBefore: keptAt, isPersistent, quota, usage };
  await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(trace), keepalive: true });
}
