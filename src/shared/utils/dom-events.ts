/** Drops focus from the clicked button, so the space bar plays instead of pressing it again. */
export function releaseFocus(event?: Event): void {
  (event?.currentTarget as HTMLElement | null | undefined)?.blur();
}

/** True while the player types in a form field, when game keys must not react. */
export function isTyping(event: Event): boolean {
  const target = event.target as HTMLElement | null;
  return !!target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** Makes A-Frame and the canvases measure their container again. */
export function notifyResize(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('resize'));
}
