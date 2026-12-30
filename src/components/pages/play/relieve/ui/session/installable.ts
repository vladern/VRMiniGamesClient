import { isDevMode } from '@angular/core';

const MANIFEST = '/relieve/manifest.webmanifest';
/** The page, and the worker of the AI: a worker belongs to whoever looks after its own address, not that of its page. */
const SCOPES = ['/play/volt-cinema', '/worker-'];

/** Lets the browser offer to install Volt Cinema, only while it is on screen: the rest of the site isn't an app. Returns how to undo it. */
export function makeInstallable(document: Document): () => void {
  const link = document.createElement('link');
  Object.assign(link, { rel: 'manifest', href: MANIFEST });
  document.head.append(link);
  // It is also the name of the window once installed.
  const { title } = document;
  document.title = 'Volt Cinema · Your videos in 3D';
  // While developing, a file kept from before would hide the changes.
  if (!isDevMode()) {
    for (const scope of SCOPES) {
      void navigator.serviceWorker?.register('/relieve-sw.js', { scope }).catch((error: unknown) => console.warn('It will need a connection', error));
    }
  }
  return () => {
    link.remove();
    document.title = title;
  };
}
