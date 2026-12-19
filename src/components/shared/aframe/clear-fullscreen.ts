/** A-Frame leaves this class on the page when its fullscreen view is closed in an unusual way. */
export function clearAframeFullscreen(): void {
  document.documentElement.classList.remove('a-fullscreen');
}
