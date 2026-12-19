const CONTENT = 'width=device-width, initial-scale=1';

/** A-Frame rewrites the viewport meta tag when it enters fullscreen; this puts the responsive one back. */
export function ensureResponsiveViewportMeta(): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta && meta.getAttribute('content') !== CONTENT) meta.setAttribute('content', CONTENT);
}
