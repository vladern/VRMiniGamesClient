/** True when the viewport uses the handheld (GameBoy) layout. */
export function prefersHandheldLayout(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 680px)').matches
  );
}
